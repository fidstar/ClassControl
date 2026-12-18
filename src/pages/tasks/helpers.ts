import type { Task } from './types';

const DAY_MS = 86_400_000;

export function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 仅按日期比较（忽略时分秒），返回 dueAt 早于今天的天数；未逾期返回 0 */
export function overdueDays(task: Task): number {
  if (task.status === 'done') return 0;
  const due = new Date(`${task.dueAt}T00:00:00`);
  const today = new Date(`${todayStr()}T00:00:00`);
  const diff = Math.floor((today.getTime() - due.getTime()) / DAY_MS);
  return diff > 0 ? diff : 0;
}

export function isOverdue(task: Task): boolean {
  return overdueDays(task) > 0;
}

/** 逾期 2 天自动升级给班长 */
export function isEscalated(task: Task): boolean {
  return overdueDays(task) >= 2;
}

export function isDueToday(task: Task): boolean {
  return task.dueAt === todayStr() && task.status !== 'done';
}

/** 该任务是否与我相关：负责人 / 协作人 / 验收人 / 发起人 */
export function involvesMe(task: Task, myName: string): boolean {
  return (
    task.owners.includes(myName) ||
    task.collaborators.includes(myName) ||
    task.acceptor === myName ||
    task.createdByName === myName
  );
}

/** 看板归属列：已完成 → 已完成；逾期 → 逾期；否则按存储状态 */
export function kanbanColumnOf(task: Task): 'todo' | 'doing' | 'review' | 'overdue' | 'done' {
  if (task.status === 'done') return 'done';
  if (isOverdue(task)) return 'overdue';
  return task.status;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 列表排序：逾期优先（按逾期天数降序）→ 截止日期升序 → 优先级降序 */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const ao = overdueDays(a);
    const bo = overdueDays(b);
    if (ao !== bo) return bo - ao;
    if (a.dueAt !== b.dueAt) return a.dueAt.localeCompare(b.dueAt);
    const pa = a.priority === 'high' ? 0 : a.priority === 'medium' ? 1 : 2;
    const pb = b.priority === 'high' ? 0 : b.priority === 'medium' ? 1 : 2;
    return pa - pb;
  });
}
