import { Copy, ListPlus, Loader2, Send, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented, Switch } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import { providerById } from '@/core/aiProviders';
import { IS_DEMO } from '@/demo/config';
import { demoAiReply } from '@/demo/aiSamples';
import { todayIso } from '@/core/date';
import { canEdit } from '@/core/permissions';
import { roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { useAiStore } from '@/store/aiStore';
import type { AiModuleKey } from '@/store/aiStore';
import {
  applyAnnouncementDraft,
  applyTaskDrafts,
  applyTodoDrafts,
  applyWorkflowDrafts,
} from './ai/apply';
import { buildModuleContext } from './ai/context';
import {
  extractAnnouncement,
  extractTasks,
  extractTodos,
  extractWorkflowNodes,
} from './ai/drafts';
import { ModelSettings } from './ai/ModelSettings';
import { composeSystemPrompt, defaultPrompt } from './ai/prompts';

const MODULES: { key: AiModuleKey; label: string }[] = [
  { key: 'todos', label: '待办' },
  { key: 'tasks', label: '任务' },
  { key: 'announcements', label: '公告' },
  { key: 'rollcall', label: '点名' },
  { key: 'grades', label: '成绩' },
  { key: 'dorm', label: '宿舍' },
  { key: 'tickets', label: '评价' },
  { key: 'care', label: '关怀' },
  { key: 'workflow', label: '工作流' },
  { key: 'insights', label: '洞察' },
];

export function AiPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const token = useSessionStore((s) => s.token);
  const toast = useToastStore((s) => s.push);

  const enabled = useAiStore((s) => s.enabled);
  const provider = useAiStore((s) => s.provider);
  const thinking = useAiStore((s) => s.thinking);
  const configs = useAiStore((s) => s.configs);
  const rolePrompts = useAiStore((s) => s.rolePrompts);
  const setEnabled = useAiStore((s) => s.setEnabled);
  const setPrompt = useAiStore((s) => s.setPrompt);
  const clearPrompt = useAiStore((s) => s.clearPrompt);

  const [tab, setTab] = useState<'generate' | 'settings'>('generate');
  const [module, setModule] = useState<AiModuleKey>('todos');
  /** 当前角色 + 模块的临时编辑稿；key 不匹配时回退到已保存的提示词 */
  const [promptEdit, setPromptEdit] = useState<{ key: string; text: string } | null>(null);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState<'test' | 'run' | null>(null);

  const def = providerById(provider);
  const config = configs[provider] ?? { baseUrl: def.baseUrl, model: def.models[0] ?? '', apiKey: '' };
  const promptKey = `${currentRole}:${module}`;
  const customPrompt = rolePrompts[currentRole]?.[module] ?? '';
  const promptValue = promptEdit && promptEdit.key === promptKey ? promptEdit.text : customPrompt;
  const systemPrompt = useMemo(
    () => composeSystemPrompt(module, promptValue),
    [module, promptValue],
  );
  const todoDrafts = module === 'todos' ? extractTodos(result) : null;
  const taskDrafts = module === 'tasks' ? extractTasks(result, todayIso()) : null;
  const announcementDraft = module === 'announcements' ? extractAnnouncement(result) : null;
  const workflowDrafts = module === 'workflow' ? extractWorkflowNodes(result, currentRole, todayIso()) : null;
  const canApplyTask = canEdit('tasks', currentRole);
  const canApplyAnnouncement = canEdit('announcements', currentRole);
  const canApplyWorkflow = canEdit('workflow', currentRole);

  const call = async (system: string, user: string) => {
    // 演示站点没有服务端：直接返回与真实模型同结构的样例输出
    if (IS_DEMO) {
      await new Promise((resolve) => {
        window.setTimeout(resolve, 700);
      });
      return { text: demoAiReply(module) };
    }
    if (!token) throw new Error('请先登录');
    return serverApi.aiChat(token, {
      provider,
      baseUrl: config.baseUrl.trim() || def.baseUrl,
      model: config.model.trim(),
      apiKey: config.apiKey.trim(),
      thinking,
      system,
      messages: [{ role: 'user', content: user }],
    });
  };

  const run = async () => {
    setBusy('run');
    setResult('');
    try {
      const response = await call(systemPrompt, `班级现状：${buildModuleContext(module)}`);
      setResult(response.text);
    } catch (error) {
      toast('生成失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : (error as Error).message,
      });
    } finally {
      setBusy(null);
    }
  };

  const applyTodos = () => {
    if (!todoDrafts) return;
    const count = applyTodoDrafts(todoDrafts, currentRole);
    toast(`已写入 ${count} 条待办`, { tone: 'ok' });
  };

  const applyTasks = () => {
    if (!taskDrafts) return;
    const count = applyTaskDrafts(taskDrafts, currentRole);
    toast(`已派发 ${count} 条任务`, { tone: 'ok', desc: '可在任务中心调整负责人与验收人' });
  };

  const applyAnnouncement = () => {
    if (!announcementDraft) return;
    applyAnnouncementDraft(announcementDraft, currentRole);
    toast('公告草稿已保存', { tone: 'ok', desc: '可在公告页继续编辑后发布' });
  };

  const applyWorkflow = () => {
    if (!workflowDrafts) return;
    const status = applyWorkflowDrafts(workflowDrafts, currentRole);
    toast(status === 'running' ? '流程已创建并启动' : '已创建，等待班长审核', {
      tone: status === 'running' ? 'ok' : 'warn',
      desc: '可在工作流页继续拖拽调整节点',
    });
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(result);
      toast('已复制', { tone: 'ok' });
    } catch {
      toast('复制失败，请手动选择', { tone: 'warn' });
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="AI"
        title="AI 管理助手"
        actions={
          <div className="flex items-center gap-2">
            <span className="text-footnote text-muted">{enabled ? '已开启' : '已关闭'}</span>
            <Switch checked={enabled} onChange={setEnabled} label="AI 助手开关" />
          </div>
        }
      />

      {!enabled ? (
        <Card className="mx-auto max-w-[560px] text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accentSoft text-accent">
            <Sparkles size={22} />
          </span>
          <h2 className="mt-3 text-title2 text-ink">让 AI 帮你处理班级事务</h2>
          <p className="mt-2 text-footnote leading-relaxed text-muted">
            接入你自己的模型接口，AI 会读取当前模块的聚合数据，生成待办、草稿与处理建议。密钥只保存在本机。
          </p>
          <Button className="mt-5" onClick={() => setEnabled(true)}>
            <Sparkles size={15} /> 开启 AI 助手
          </Button>
        </Card>
      ) : (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Segmented<'generate' | 'settings'>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'generate', label: '按模块生成' },
                { value: 'settings', label: '模型设置' },
              ]}
            />
            <span className="text-tiny text-faint">
              当前模型：{def.name} · {config.model || '未选择'}
            </span>
          </div>

          {tab === 'settings' ? (
            <ModelSettings />
          ) : (
            <div className="grid gap-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wand2 size={16} className="text-accent" />
                <h2 className="text-headline text-ink">按模块生成</h2>
              </div>
              <Chip tone="muted">当前岗位：{roleName(currentRole)}</Chip>
            </div>
            {IS_DEMO && (
              <p className="mt-2 rounded-field bg-accentSoft px-3 py-2 text-tiny leading-relaxed text-accent">
                演示环境使用内置样例输出，点「生成」即可体验完整的写入链路。
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {MODULES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setModule(item.key);
                    setResult('');
                  }}
                  className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
                    module === item.key
                      ? 'border-transparent bg-accentSoft text-accent'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <label className="mt-4 block">
              <span className="mb-1 flex items-center justify-between text-footnote text-muted">
                运行风格（可留空）
                <button
                  type="button"
                  onClick={() => {
                    clearPrompt(currentRole, module);
                    setPromptEdit(null);
                  }}
                  className="flex items-center gap-1 text-tiny text-faint hover:text-ink"
                >
                  <Trash2 size={11} /> 恢复默认
                </button>
              </span>
              <textarea
                rows={3}
                value={promptValue}
                onChange={(event) => setPromptEdit({ key: promptKey, text: event.target.value })}
                placeholder={defaultPrompt(module).split('\n')[1]}
                className="w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-footnote leading-relaxed text-ink outline-none focus:border-accent focus:bg-surface"
              />
            </label>

            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setPrompt(currentRole, module, promptValue.trim());
                  setPromptEdit(null);
                  toast('风格已保存', { tone: 'ok' });
                }}
                disabled={!promptValue.trim()}
              >
                保存风格
              </Button>
              <Button size="sm" onClick={run} disabled={busy !== null || (!IS_DEMO && (!config.apiKey || !config.model))}>
                {busy === 'run' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                {busy === 'run' ? '生成中…' : '生成'}
              </Button>
            </div>

            {result && (
              <div className="mt-4 rounded-panel border border-line bg-surface2 p-3.5">
                <pre className="max-h-[320px] overflow-y-auto whitespace-pre-wrap text-footnote leading-relaxed text-ink">
                  {result}
                </pre>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="sm" variant="ghost" onClick={copyResult}>
                    <Copy size={13} /> 复制
                  </Button>
                  {module === 'todos' && todoDrafts && (
                    <Button size="sm" onClick={applyTodos}>
                      <ListPlus size={13} /> 写入 {todoDrafts.length} 条待办
                    </Button>
                  )}
                  {module === 'tasks' && taskDrafts && canApplyTask && (
                    <Button size="sm" onClick={applyTasks}>
                      <ListPlus size={13} /> 派发 {taskDrafts.length} 条任务
                    </Button>
                  )}
                  {module === 'announcements' && announcementDraft && canApplyAnnouncement && (
                    <Button size="sm" onClick={applyAnnouncement}>
                      <ListPlus size={13} /> 存为公告草稿
                    </Button>
                  )}
                  {module === 'workflow' && workflowDrafts && canApplyWorkflow && (
                    <Button size="sm" onClick={applyWorkflow}>
                      <ListPlus size={13} /> 生成 {workflowDrafts.length} 节点流程
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
