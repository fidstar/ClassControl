import { Copy, ListPlus, Loader2, Send, Settings2, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Button, Chip } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import { providerById } from '@/core/aiProviders';
import { todayIso } from '@/core/date';
import { canEdit, canView } from '@/core/permissions';
import { roleName } from '@/core/roles';
import { IS_DEMO } from '@/demo/config';
import { demoAiReply } from '@/demo/aiSamples';
import { useAiStore } from '@/store/aiStore';
import type { AiModuleKey } from '@/store/aiStore';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import {
  applyAnnouncementDraft,
  applyTaskDrafts,
  applyTodoDrafts,
  applyWorkflowDrafts,
} from './apply';
import { buildModuleContext } from './context';
import {
  extractAnnouncement,
  extractTasks,
  extractTodos,
  extractWorkflowNodes,
  suggestionsToDrafts,
} from './drafts';
import { composeSystemPrompt } from './prompts';

const MODULE_LABEL: Record<AiModuleKey, string> = {
  todos: '待办',
  tasks: '任务',
  announcements: '公告',
  rollcall: '点名',
  grades: '成绩',
  dorm: '宿舍',
  tickets: '评价',
  care: '关怀',
  workflow: '工作流',
  insights: '洞察',
};

/** 各模块在业务页里的入口文案，让按钮直接说明它能干什么 */
const MODULE_ACTION: Record<AiModuleKey, string> = {
  todos: 'AI 排今日待办',
  tasks: 'AI 查逾期派任务',
  announcements: 'AI 起草公告',
  rollcall: 'AI 催到建议',
  grades: 'AI 分析成绩',
  dorm: 'AI 卫生整改建议',
  tickets: 'AI 归纳评价',
  care: 'AI 关怀跟进',
  workflow: 'AI 补全流程节点',
  insights: 'AI 生成洞察',
};

/** 页头入口按钮：点开右侧抽屉，就地读取本模块数据生成建议 */
export function AiAssistButton({ module, label }: { module: AiModuleKey; label?: string }) {
  const currentRole = useAppStore((s) => s.currentRole);
  const [open, setOpen] = useState(false);
  // 普通同学没有 AI 助手权限，入口直接不渲染
  if (!canView('ai', currentRole)) return null;
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <Sparkles size={14} /> {label ?? MODULE_ACTION[module]}
      </Button>
      {open && <AiDrawer module={module} onClose={() => setOpen(false)} />}
    </>
  );
}

function AiDrawer({ module, onClose }: { module: AiModuleKey; onClose: () => void }) {
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const enabled = useAiStore((s) => s.enabled);
  const provider = useAiStore((s) => s.provider);
  const thinking = useAiStore((s) => s.thinking);
  const configs = useAiStore((s) => s.configs);
  const rolePrompts = useAiStore((s) => s.rolePrompts);
  const setEnabled = useAiStore((s) => s.setEnabled);
  const token = useSessionStore((s) => s.token);
  const toast = useToastStore((s) => s.push);

  const [result, setResult] = useState('');
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(false);

  const def = providerById(provider);
  const config = configs[provider] ?? { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
  const ready = IS_DEMO || Boolean(config.apiKey && config.model);
  const systemPrompt = useMemo(
    () => composeSystemPrompt(module, rolePrompts[currentRole]?.[module]),
    [module, rolePrompts, currentRole],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const run = async () => {
    setBusy(true);
    setResult('');
    const ask = `班级现状：${buildModuleContext(module)}${extra.trim() ? `\n我的补充要求：${extra.trim()}` : ''}`;
    try {
      if (IS_DEMO) {
        await new Promise((resolve) => {
          window.setTimeout(resolve, 600);
        });
        setResult(demoAiReply(module));
      } else {
        if (!token) throw new Error('请先登录');
        const response = await serverApi.aiChat(token, {
          provider,
          baseUrl: config.baseUrl.trim() || def.baseUrl,
          model: config.model.trim(),
          apiKey: config.apiKey.trim(),
          thinking,
          system: systemPrompt,
          messages: [{ role: 'user', content: ask }],
        });
        setResult(response.text);
      }
    } catch (error) {
      toast('生成失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : (error as Error).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      toast('已复制', { tone: 'ok' });
    } catch {
      toast('复制失败，请手动选择', { tone: 'warn' });
    }
  };

  const todoDrafts = module === 'todos' ? extractTodos(result) : null;
  const taskDrafts = module === 'tasks' ? extractTasks(result, todayIso()) : null;
  const announcementDraft = module === 'announcements' ? extractAnnouncement(result) : null;
  const workflowDrafts = module === 'workflow' ? extractWorkflowNodes(result, currentRole, todayIso()) : null;
  const fallbackDrafts = result ? suggestionsToDrafts(result) : [];

  const avoidDuplicate = (count: number) => {
    if (count > 0) return true;
    toast('没有识别到可写入的条目', { tone: 'warn', desc: '先生成建议，或复制后手动整理' });
    return false;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex justify-end bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="presentation"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`AI 助手 · ${MODULE_LABEL[module]}`}
        className="animate-sheet flex h-full w-full max-w-[440px] flex-col bg-surface shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-accentSoft text-accent">
                <Sparkles size={16} />
              </span>
              <h2 className="text-headline text-ink">AI 助手 · {MODULE_LABEL[module]}</h2>
            </div>
            <p className="mt-1.5 text-tiny text-muted">
              {def.name} · {config.model || '未选择模型'} · {roleName(currentRole)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="icon-btn h-9 w-9 shrink-0 border-transparent bg-[rgba(120,120,128,0.12)]"
          >
            <X size={15} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!enabled ? (
            <div className="rounded-panel border border-line bg-surface2 p-4">
              <p className="text-subhead text-ink">AI 助手还没开启</p>
              <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                开启后，AI 会读取当前模块的聚合数据，给出可直接落地的建议。密钥只保存在本机。
              </p>
              <Button size="sm" className="mt-3" onClick={() => setEnabled(true)}>
                <Sparkles size={14} /> 立即开启
              </Button>
            </div>
          ) : !ready ? (
            <div className="rounded-panel border border-line bg-surface2 p-4">
              <p className="text-subhead text-ink">还缺模型配置</p>
              <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                先到「AI 助手 → 模型设置」选择厂商并填写 API Key，再回来就能就地生成。
              </p>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => {
                  onClose();
                  navigate('/ai');
                }}
              >
                <Settings2 size={14} /> 去配置模型
              </Button>
            </div>
          ) : (
            <div className="grid gap-3">
              <label className="block">
                <span className="mb-1.5 block text-footnote text-muted">补充要求（可留空）</span>
                <textarea
                  rows={2}
                  value={extra}
                  onChange={(event) => setExtra(event.target.value)}
                  placeholder="例如：只关注本周、语气正式一点"
                  className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-footnote leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={run} disabled={busy}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  {busy ? '生成中…' : result ? '重新生成' : '生成建议'}
                </Button>
                {IS_DEMO && <Chip tone="muted">演示环境 · 样例输出</Chip>}
              </div>

              {result && (
                <div className="rounded-panel border border-line bg-surface2 p-3">
                  <pre className="max-h-[46vh] overflow-y-auto whitespace-pre-wrap break-words text-footnote leading-relaxed text-ink">
                    {result}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {enabled && ready && result && (
          <footer className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3.5">
            <Button size="sm" variant="ghost" onClick={copy}>
              <Copy size={13} /> 复制
            </Button>

            {module === 'todos' && (
              <Button
                size="sm"
                onClick={() => {
                  const drafts = todoDrafts ?? fallbackDrafts;
                  if (!avoidDuplicate(drafts.length)) return;
                  const count = applyTodoDrafts(drafts, currentRole);
                  toast(`已写入 ${count} 条待办`, { tone: 'ok' });
                }}
              >
                <ListPlus size={13} /> 写入待办
              </Button>
            )}

            {module === 'tasks' && canEdit('tasks', currentRole) && (
              <Button
                size="sm"
                disabled={!taskDrafts}
                onClick={() => {
                  if (!taskDrafts) return;
                  const count = applyTaskDrafts(taskDrafts, currentRole);
                  toast(`已派发 ${count} 条任务`, { tone: 'ok', desc: '可在任务中心调整负责人与验收人' });
                }}
              >
                <ListPlus size={13} /> 派发任务
              </Button>
            )}

            {module === 'announcements' && canEdit('announcements', currentRole) && (
              <Button
                size="sm"
                disabled={!announcementDraft}
                onClick={() => {
                  if (!announcementDraft) return;
                  applyAnnouncementDraft(announcementDraft, currentRole);
                  toast('公告草稿已保存', { tone: 'ok', desc: '可在公告页继续编辑后发布' });
                }}
              >
                <ListPlus size={13} /> 存为公告草稿
              </Button>
            )}

            {module === 'workflow' && canEdit('workflow', currentRole) && (
              <Button
                size="sm"
                disabled={!workflowDrafts}
                onClick={() => {
                  if (!workflowDrafts) return;
                  const status = applyWorkflowDrafts(workflowDrafts, currentRole);
                  toast(status === 'running' ? '流程已创建并启动' : '已创建，等待班长审核', {
                    tone: status === 'running' ? 'ok' : 'warn',
                  });
                }}
              >
                <ListPlus size={13} /> 生成流程
              </Button>
            )}

            {/* 只出建议的模块也能落到清单：按行拆成待办，避免生成完只能复制 */}
            {!['todos', 'tasks', 'announcements', 'workflow'].includes(module) && (
              <Button
                size="sm"
                disabled={fallbackDrafts.length === 0}
                onClick={() => {
                  if (!avoidDuplicate(fallbackDrafts.length)) return;
                  const count = applyTodoDrafts(fallbackDrafts, currentRole);
                  toast(`已把 ${count} 条建议存为待办`, { tone: 'ok' });
                }}
              >
                <ListPlus size={13} /> 建议存为待办
              </Button>
            )}
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}
