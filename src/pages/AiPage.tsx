import { Check, Copy, KeyRound, ListPlus, Loader2, Send, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Chip, PageHeader, Segmented, Switch } from '@/components/ui/primitives';
import { serverApi, ServerError } from '@/api/server';
import { AI_PROVIDERS, providerById } from '@/core/aiProviders';
import { todayIso } from '@/core/date';
import { IS_DEMO } from '@/demo/config';
import { demoAiReply } from '@/demo/aiSamples';
import { canEdit } from '@/core/permissions';
import { roleName, ROLES } from '@/core/roles';
import { rosterName } from '@/core/roster';
import { useAnnouncementStore } from '@/pages/announcements/store';
import type { AnnouncementScope } from '@/pages/announcements/types';
import { useTaskStore } from '@/pages/tasks/store';
import type { TaskPriority } from '@/pages/tasks/types';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import type { WorkflowNodeRun } from '@/store/dataStore';
import { useSessionStore } from '@/store/sessionStore';
import { useToastStore } from '@/store/toastStore';
import { useAiStore } from '@/store/aiStore';
import type { AiModuleKey, AiThinking } from '@/store/aiStore';
import type { RoleId } from '@/types';
import { buildModuleContext } from './ai/context';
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

interface TodoDraft {
  title: string;
  note?: string;
  date?: string;
}

interface TaskDraft {
  title: string;
  description: string;
  dueAt: string;
  priority: TaskPriority;
}

interface AnnouncementDraft {
  title: string;
  content: string;
  scope: AnnouncementScope;
  needReceipt: boolean;
}

/** 优先取 ```json 代码块；没有代码块时退化为首尾括号之间的内容 */
function sliceJson(text: string, open: '[' | '{'): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf(open);
  const end = open === '[' ? source.lastIndexOf(']') : source.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  return source.slice(start, end + 1);
}

function isoDate(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
}

function extractTodos(text: string): TodoDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const list = parsed
      .map((item) => item as Record<string, unknown>)
      .filter((item) => typeof item.title === 'string' && String(item.title).trim())
      .map((item) => ({
        title: String(item.title).trim().slice(0, 60),
        note: typeof item.note === 'string' ? item.note.trim().slice(0, 160) : undefined,
        date: typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : undefined,
      }));
    return list.length ? list : null;
  } catch {
    return null;
  }
}

function extractTasks(text: string, today: string): TaskDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const list = parsed
      .map((item) => item as Record<string, unknown>)
      .filter((item) => typeof item.title === 'string' && String(item.title).trim())
      .map((item) => ({
        title: String(item.title).trim().slice(0, 60),
        description: typeof item.description === 'string' ? item.description.trim().slice(0, 300) : '',
        dueAt: isoDate(item.dueAt, today),
        priority: (['high', 'medium', 'low'].includes(String(item.priority))
          ? String(item.priority)
          : 'medium') as TaskPriority,
      }));
    return list.length ? list : null;
  } catch {
    return null;
  }
}

function extractAnnouncement(text: string): AnnouncementDraft | null {
  const raw = sliceJson(text, '{');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 60) : '';
    const content = typeof parsed.content === 'string' ? parsed.content.trim().slice(0, 4000) : '';
    if (!title || !content) return null;
    const scope = ['class', 'dorm', 'role', 'person'].includes(String(parsed.scope))
      ? (String(parsed.scope) as AnnouncementScope)
      : 'class';
    return { title, content, scope, needReceipt: parsed.needReceipt === true };
  } catch {
    return null;
  }
}

interface WorkflowNodeDraft {
  title: string;
  ownerRole: RoleId;
  dueAt: string;
}

const ROLE_ID_SET = new Set<string>(ROLES.map((role) => role.id));

/** 从模型输出里取出流程节点；负责人不在岗位表里时退回当前岗位 */
function extractWorkflowNodes(text: string, fallbackRole: RoleId, fallbackDate: string): WorkflowNodeDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const list = parsed
      .map((item) => item as Record<string, unknown>)
      .filter((item) => typeof item.title === 'string' && String(item.title).trim())
      .map((item) => ({
        title: String(item.title).trim().slice(0, 40),
        ownerRole: ROLE_ID_SET.has(String(item.ownerRole)) ? (String(item.ownerRole) as RoleId) : fallbackRole,
        dueAt: isoDate(item.dueAt, fallbackDate),
      }));
    return list.length >= 2 ? list : null;
  } catch {
    return null;
  }
}

export function AiPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const autoApprove = useAppStore((s) => s.workflowAutoApprove);
  const pushAudit = useAppStore((s) => s.pushAudit);
  const addTodo = useDataStore((s) => s.addTodo);
  const addWorkflow = useDataStore((s) => s.addWorkflow);
  const addTask = useTaskStore((s) => s.addTask);
  const addAnnouncement = useAnnouncementStore((s) => s.addAnnouncement);
  const token = useSessionStore((s) => s.token);
  const toast = useToastStore((s) => s.push);

  const enabled = useAiStore((s) => s.enabled);
  const provider = useAiStore((s) => s.provider);
  const thinking = useAiStore((s) => s.thinking);
  const configs = useAiStore((s) => s.configs);
  const rolePrompts = useAiStore((s) => s.rolePrompts);
  const setEnabled = useAiStore((s) => s.setEnabled);
  const setProvider = useAiStore((s) => s.setProvider);
  const setThinking = useAiStore((s) => s.setThinking);
  const updateConfig = useAiStore((s) => s.updateConfig);
  const setPrompt = useAiStore((s) => s.setPrompt);
  const clearPrompt = useAiStore((s) => s.clearPrompt);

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

  const testConnection = async () => {
    if (IS_DEMO) {
      toast('演示环境使用内置样例输出，无需配置模型', { tone: 'warn' });
      return;
    }
    setBusy('test');
    try {
      await call('你是连接测试助手，只回复四个字：连接成功。', '请回复：连接成功');
      toast('连接成功', { tone: 'ok' });
    } catch (error) {
      toast('连接失败', {
        tone: 'danger',
        desc: error instanceof ServerError ? error.message : (error as Error).message,
      });
    } finally {
      setBusy(null);
    }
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
    const day = todayIso();
    todoDrafts.forEach((draft) => {
      addTodo({
        title: draft.title,
        note: draft.note,
        date: draft.date ?? day,
        ownerName: rosterName(currentRole),
        ownerRole: currentRole,
        sharedWith: [],
        done: false,
      });
    });
    toast(`已写入 ${todoDrafts.length} 条待办`, { tone: 'ok' });
  };

  const applyTasks = () => {
    if (!taskDrafts) return;
    const creator = rosterName(currentRole);
    const acceptor = rosterName('monitor');
    taskDrafts.forEach((draft) => {
      addTask({
        title: draft.title,
        description: draft.description,
        owners: [creator],
        collaborators: [],
        acceptor,
        dueAt: draft.dueAt,
        priority: draft.priority,
        attachments: [],
        createdBy: currentRole,
        createdByName: creator,
      });
    });
    toast(`已派发 ${taskDrafts.length} 条任务`, { tone: 'ok', desc: '可在任务中心调整负责人与验收人' });
  };

  const applyAnnouncement = () => {
    if (!announcementDraft) return;
    const author = rosterName(currentRole);
    addAnnouncement({
      title: announcementDraft.title,
      content: announcementDraft.content,
      authorRole: currentRole,
      authorName: author,
      scope: announcementDraft.scope,
      scopeTarget: '',
      pinned: false,
      needReceipt: announcementDraft.needReceipt,
      attachments: [],
      publishAt: new Date().toISOString(),
    });
    toast('公告草稿已保存', { tone: 'ok', desc: '可在公告页继续编辑后发布' });
  };

  const applyWorkflow = () => {
    if (!workflowDrafts) return;
    const status: 'running' | 'pending_review' =
      currentRole === 'monitor' || (currentRole === 'secretary' && autoApprove) ? 'running' : 'pending_review';
    const name = `AI 生成流程 · ${new Date().toLocaleDateString('zh-CN')}`;
    const nodes: WorkflowNodeRun[] = workflowDrafts.map((draft, index) => ({
      id: `n${index + 1}`,
      title: draft.title,
      ownerRole: draft.ownerRole,
      status: index === 0 ? 'doing' : 'pending',
      days: 0,
      dueAt: draft.dueAt,
    }));
    addWorkflow({
      title: name,
      template: 'AI 生成',
      createdBy: currentRole,
      createdByName: rosterName(currentRole),
      status,
      nodes,
    });
    pushAudit({
      actor: rosterName(currentRole),
      action: status === 'running' ? 'AI 创建并启动工作流' : 'AI 创建工作流并提交审核',
      target: name,
      scope: '工作流',
      result: 'ok',
    });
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
        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <Card>
            <div className="flex items-center gap-2">
              <KeyRound size={16} className="text-accent" />
              <h2 className="text-headline text-ink">模型接入</h2>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {AI_PROVIDERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setProvider(item.id)}
                  className={`rounded-pill border px-2.5 py-1 text-tiny transition-colors ${
                    provider === item.id
                      ? 'border-transparent bg-accent text-white'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-3">
              <label className="block">
                <span className="mb-1 block text-footnote text-muted">模型</span>
                <input
                  value={config.model}
                  onChange={(event) => updateConfig(provider, { model: event.target.value })}
                  list={`models-${provider}`}
                  placeholder="填写模型名称"
                  className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
                />
                <datalist id={`models-${provider}`}>
                  {def.models.map((model) => (
                    <option key={model} value={model} />
                  ))}
                </datalist>
              </label>

              <label className="block">
                <span className="mb-1 block text-footnote text-muted">API Key</span>
                <input
                  type="password"
                  value={config.apiKey}
                  onChange={(event) => updateConfig(provider, { apiKey: event.target.value })}
                  placeholder="仅保存在本机，不写入班级数据"
                  className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none focus:border-accent focus:bg-surface"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-footnote text-muted">接口地址</span>
                <input
                  value={config.baseUrl}
                  onChange={(event) => updateConfig(provider, { baseUrl: event.target.value })}
                  className="h-[42px] w-full rounded-field border border-line bg-surface2 px-3 font-mono text-tiny text-ink outline-none focus:border-accent focus:bg-surface"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-footnote text-muted">思考强度</span>
                <Segmented<AiThinking>
                  value={thinking}
                  onChange={setThinking}
                  options={[
                    { value: 'off', label: '关闭' },
                    { value: 'low', label: '低' },
                    { value: 'medium', label: '中' },
                    { value: 'high', label: '高' },
                  ]}
                />
              </div>

              <Button
                variant="ghost"
                size="sm"
                disabled={busy !== null || (!IS_DEMO && (!config.apiKey || !config.model))}
                onClick={testConnection}
              >
                {busy === 'test' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                测试连接
              </Button>
            </div>
          </Card>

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
  );
}
