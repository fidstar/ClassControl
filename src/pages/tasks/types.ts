import type { RoleId } from '@/types';

/** 任务状态（看板「逾期」为派生列，不计入存储状态） */
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskAttachment {
  id: string;
  name: string;
}

/**
 * 班级任务（对应需求文档 5.5 任务中心）。
 * 人员字段均使用姓名（与 Todo.ownerName 一致），岗位字段使用 RoleId。
 */
export interface Task {
  id: string;
  title: string;
  description: string;
  /** 负责人（可多人） */
  owners: string[];
  /** 协作人 */
  collaborators: string[];
  /** 验收人 */
  acceptor: string;
  /** 截止日期 YYYY-MM-DD */
  dueAt: string;
  priority: TaskPriority;
  /** 所属工作流节点（可选） */
  workflowNode?: string;
  /** 关联对象（可选） */
  relatedObject?: string;
  attachments: TaskAttachment[];
  status: TaskStatus;
  createdBy: RoleId;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  /** 验收打回理由 */
  rejectionNote?: string;
  /** 自动升级时间：逾期超过阈值后只升级一次 */
  escalatedAt?: string;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: '未开始',
  doing: '进行中',
  review: '待验收',
  done: '已完成',
};

export const TASK_STATUS_TONE: Record<TaskStatus, 'muted' | 'accent' | 'warn' | 'ok'> = {
  todo: 'muted',
  doing: 'accent',
  review: 'warn',
  done: 'ok',
};

export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: '低',
  medium: '中',
  high: '高',
};

export const TASK_PRIORITY_TONE: Record<TaskPriority, 'muted' | 'accent' | 'danger'> = {
  low: 'muted',
  medium: 'accent',
  high: 'danger',
};

export const TASK_PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** 看板列定义：逾期为派生列，汇聚所有未完成且已逾期的任务 */
export const TASK_KANBAN_COLUMNS = [
  { key: 'todo', label: '未开始' },
  { key: 'doing', label: '进行中' },
  { key: 'review', label: '待验收' },
  { key: 'overdue', label: '逾期' },
  { key: 'done', label: '已完成' },
] as const;

export type TaskFilterKey = 'mine' | 'all' | 'today' | 'overdue' | 'review';
export type TaskViewKey = 'list' | 'kanban';
