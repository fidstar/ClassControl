import { ROLES } from '@/core/roles';
import type { AnnouncementScope } from '@/pages/announcements/types';
import type { TaskPriority } from '@/pages/tasks/types';
import type { RoleId } from '@/types';

export interface TodoDraft {
  title: string;
  note?: string;
  date?: string;
}

export interface TaskDraft {
  title: string;
  description: string;
  dueAt: string;
  priority: TaskPriority;
}

export interface AnnouncementDraft {
  title: string;
  content: string;
  scope: AnnouncementScope;
  needReceipt: boolean;
}

export interface WorkflowNodeDraft {
  title: string;
  ownerRole: RoleId;
  dueAt: string;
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

/** 把任意数组规范成待办草稿，模型直接给出数组时也能复用 */
export function normalizeTodos(value: unknown): TodoDraft[] | null {
  if (!Array.isArray(value)) return null;
  const list = value
    .map((item) => item as Record<string, unknown>)
    .filter((item) => typeof item.title === 'string' && String(item.title).trim())
    .map((item) => ({
      title: String(item.title).trim().slice(0, 60),
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 160) : undefined,
      date: typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : undefined,
    }));
  return list.length ? list : null;
}

export function normalizeTasks(value: unknown, today: string): TaskDraft[] | null {
  if (!Array.isArray(value)) return null;
  const list = value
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
}

export function normalizeAnnouncement(value: unknown): AnnouncementDraft | null {
  if (!value || typeof value !== 'object') return null;
  const parsed = value as Record<string, unknown>;
  const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 60) : '';
  const content = typeof parsed.content === 'string' ? parsed.content.trim().slice(0, 4000) : '';
  if (!title || !content) return null;
  const scope = ['class', 'dorm', 'role', 'person'].includes(String(parsed.scope))
    ? (String(parsed.scope) as AnnouncementScope)
    : 'class';
  return { title, content, scope, needReceipt: parsed.needReceipt === true };
}

const ROLE_ID_SET = new Set<string>(ROLES.map((role) => role.id));

export function normalizeWorkflowNodes(
  value: unknown,
  fallbackRole: RoleId,
  fallbackDate: string,
): WorkflowNodeDraft[] | null {
  if (!Array.isArray(value)) return null;
  const list = value
    .map((item) => item as Record<string, unknown>)
    .filter((item) => typeof item.title === 'string' && String(item.title).trim())
    .map((item) => ({
      title: String(item.title).trim().slice(0, 40),
      ownerRole: ROLE_ID_SET.has(String(item.ownerRole)) ? (String(item.ownerRole) as RoleId) : fallbackRole,
      dueAt: isoDate(item.dueAt, fallbackDate),
    }));
  return list.length >= 2 ? list : null;
}

export function extractTodos(text: string): TodoDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    return normalizeTodos(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function extractTasks(text: string, today: string): TaskDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    return normalizeTasks(JSON.parse(raw) as unknown, today);
  } catch {
    return null;
  }
}

export function extractAnnouncement(text: string): AnnouncementDraft | null {
  const raw = sliceJson(text, '{');
  if (!raw) return null;
  try {
    return normalizeAnnouncement(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** 从模型输出里取出流程节点；负责人不在岗位表里时退回当前岗位 */
export function extractWorkflowNodes(
  text: string,
  fallbackRole: RoleId,
  fallbackDate: string,
): WorkflowNodeDraft[] | null {
  const raw = sliceJson(text, '[');
  if (!raw) return null;
  try {
    return normalizeWorkflowNodes(JSON.parse(raw) as unknown, fallbackRole, fallbackDate);
  } catch {
    return null;
  }
}

const BULLET = /^\s*(?:[-*•·]|\d+[.、)]|\(\d+\))\s*/;

/**
 * 把纯文本建议按行拆成待办草稿：结构化接口之外的模块（成绩、宿舍、评价、关怀、点名）
 * 也能把建议直接落到待办清单，而不是生成完就只能复制。
 */
export function suggestionsToDrafts(text: string, limit = 8): TodoDraft[] {
  const lines = text
    .replace(/```[\s\S]*?```/g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(BULLET, '').replace(/^#+\s*/, '').trim())
    .filter((line) => line.length >= 4 && line.length <= 80);
  const drafts: TodoDraft[] = [];
  const seen = new Set<string>();
  lines.forEach((line) => {
    if (drafts.length >= limit) return;
    const title = line.slice(0, 60);
    if (seen.has(title)) return;
    seen.add(title);
    drafts.push({ title });
  });
  return drafts;
}
