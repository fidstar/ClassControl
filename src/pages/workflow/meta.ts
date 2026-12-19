import type { WorkflowRun } from '@/store/dataStore';
import { daysFromToday, todayIso } from '@/core/date';

export { todayIso };

export const WORKFLOW_STATUS_LABEL: Record<WorkflowRun['status'], string> = {
  pending_review: '待班长审核',
  running: '进行中',
  rejected: '已驳回',
  done: '已完成',
};

export const WORKFLOW_STATUS_TONE: Record<WorkflowRun['status'], 'warn' | 'accent' | 'danger' | 'ok'> = {
  pending_review: 'warn',
  running: 'accent',
  rejected: 'danger',
  done: 'ok',
};

export const NODE_STATUS_LABEL: Record<string, string> = {
  pending: '未开始',
  doing: '进行中',
  done: '已完成',
};

/** 是否已逾期（已完成的节点不算） */
export function isOverdue(dueAt: string | undefined, status: string): boolean {
  if (!dueAt || status === 'done') return false;
  return dueAt < todayIso();
}

/** 距截止日期还有几天，负数表示已逾期 */
export function daysUntil(dueAt: string | undefined): number | null {
  if (!dueAt) return null;
  return daysFromToday(dueAt);
}

/** 节点排序：拖拽与上下移动按钮共用，越界时原样返回 */
export function moveNode<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
