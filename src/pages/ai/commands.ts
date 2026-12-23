import { todayIso } from '@/core/date';
import { canEdit } from '@/core/permissions';
import { roleName } from '@/core/roles';
import type { RoleId } from '@/types';
import {
  applyAnnouncementDraft,
  applyTaskDrafts,
  applyTodoDrafts,
  applyWorkflowDrafts,
} from './apply';
import type { AnnouncementDraft, TaskDraft, TodoDraft, WorkflowNodeDraft } from './drafts';
import { normalizeAnnouncement, normalizeTasks, normalizeTodos, normalizeWorkflowNodes } from './drafts';
import { BASE_PROMPT } from './prompts';

/** 常驻对话框里一句话指令的执行计划 */
export const COMMAND_PROMPT = `${BASE_PROMPT}
你现在是「执行助手」：用户用一句话说明要办的事，你直接给出可以落库的操作计划。

输出要求（必须严格遵守）：
- 只输出一个 JSON 对象，不要输出解释、不要用 Markdown 代码块。
- 结构：{"reply":"给用户看的一句话执行说明（不超过 60 字）","actions":[...]}
- actions 只能是下列之一或它们的组合（没有可执行内容时给空数组）：
  1. {"type":"todos","items":[{"title":"待办标题","note":"补充说明","date":"YYYY-MM-DD"}]}
  2. {"type":"tasks","items":[{"title":"任务标题","description":"要求说明","dueAt":"YYYY-MM-DD","priority":"high|medium|low"}]}
  3. {"type":"announcement","title":"公告标题","content":"公告正文，可用 \\n 换行","scope":"class|dorm|role|person","needReceipt":true}
  4. {"type":"workflow","items":[{"title":"节点名称","ownerRole":"monitor","dueAt":"YYYY-MM-DD"}]}
- ownerRole 只能取岗位 id：monitor/secretary/academic/psych/welfare/life/artsport/sports/publicity/organize/girls/dormhead。
- 日期缺失时按班级现状里的「日期」顺延，不要编造过去日期。
- 每条计划要具体可执行，单次最多 8 条；信息不足时宁可少写，并在 reply 里说明还需要什么。
- 不虚构数据，不输出同学个人隐私，不做排名或负面评价。`;

/** 模型返回的原始计划 */
interface RawPlan {
  reply?: unknown;
  actions?: unknown;
}

export type CommandAction =
  | { type: 'todos'; items: TodoDraft[] }
  | { type: 'tasks'; items: TaskDraft[] }
  | { type: 'announcement'; draft: AnnouncementDraft }
  | { type: 'workflow'; items: WorkflowNodeDraft[] };

export interface CommandPlan {
  reply: string;
  actions: CommandAction[];
}

export interface CommandOutcome {
  label: string;
  count: number;
  path: string;
}

/** 从模型输出里取出第一个完整 JSON 对象（容忍代码块与前后废话） */
function pickJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(source.slice(start, end + 1)) as unknown;
  } catch {
    return null;
  }
}

export function parseCommandPlan(text: string, role: RoleId): CommandPlan | null {
  const parsed = pickJson(text) as RawPlan | null;
  if (!parsed || typeof parsed !== 'object') return null;
  const today = todayIso();
  const reply = typeof parsed.reply === 'string' ? parsed.reply.trim().slice(0, 200) : '';
  const actions: CommandAction[] = [];
  const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];

  rawActions.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const action = raw as Record<string, unknown>;
    const type = String(action.type ?? '');
    if (type === 'todos') {
      const items = normalizeTodos(action.items);
      if (items) actions.push({ type, items });
      return;
    }
    if (type === 'tasks') {
      const items = normalizeTasks(action.items, today);
      if (items) actions.push({ type, items });
      return;
    }
    if (type === 'announcement') {
      const draft = normalizeAnnouncement(action);
      if (draft) actions.push({ type, draft });
      return;
    }
    if (type === 'workflow') {
      const items = normalizeWorkflowNodes(action.items, role, today);
      if (items) actions.push({ type, items });
    }
  });

  if (!reply && actions.length === 0) return null;
  return { reply, actions };
}

/** 逐个落库；没权限的动作跳过并说明原因，避免「说做了其实没做」 */
export function executeCommandPlan(plan: CommandPlan, role: RoleId): { outcomes: CommandOutcome[]; blocked: string[] } {
  const outcomes: CommandOutcome[] = [];
  const blocked: string[] = [];

  plan.actions.forEach((action) => {
    if (action.type === 'todos') {
      const count = applyTodoDrafts(action.items, role);
      outcomes.push({ label: '写入待办', count, path: '/todos' });
      return;
    }
    if (action.type === 'tasks') {
      if (!canEdit('tasks', role)) {
        blocked.push(`「${roleName(role)}」没有派发任务的权限`);
        return;
      }
      const count = applyTaskDrafts(action.items, role);
      outcomes.push({ label: '派发任务', count, path: '/tasks' });
      return;
    }
    if (action.type === 'announcement') {
      if (!canEdit('announcements', role)) {
        blocked.push(`「${roleName(role)}」不能发布公告`);
        return;
      }
      applyAnnouncementDraft(action.draft, role);
      outcomes.push({ label: '保存公告草稿', count: 1, path: '/announcements' });
      return;
    }
    if (action.type === 'workflow') {
      if (!canEdit('workflow', role)) {
        blocked.push(`「${roleName(role)}」不能搭建流程`);
        return;
      }
      applyWorkflowDrafts(action.items, role);
      outcomes.push({ label: '生成流程', count: action.items.length, path: '/workflow' });
    }
  });

  return { outcomes, blocked };
}
