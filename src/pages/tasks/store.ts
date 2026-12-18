import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TaskPriority, TaskStatus } from './types';
import type { Task } from './types';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const nowIso = () => new Date().toISOString();

function dateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 种子任务：全部为化名与虚构信息 */
const SEED_TASKS: Task[] = [
  {
    id: 'task-seed-1',
    title: '整理期末复习资料并共享',
    description: '汇总各科重点与往年题，上传到班级群文件。',
    owners: ['同学03'],
    collaborators: ['同学04'],
    acceptor: '同学01',
    dueAt: dateOffset(0),
    priority: 'high',
    workflowNode: '期末复习保障',
    attachments: [],
    status: 'doing',
    createdBy: 'academic',
    createdByName: '同学03',
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-2',
    title: '团日活动总结上报学院',
    description: '整理活动照片与新闻稿，提交至学院团委。',
    owners: ['同学10'],
    collaborators: [],
    acceptor: '同学02',
    dueAt: dateOffset(-3),
    priority: 'medium',
    relatedObject: '2026 秋季团日活动',
    attachments: [{ id: 'att-1', name: '团日活动方案.docx' }],
    status: 'doing',
    createdBy: 'secretary',
    createdByName: '同学02',
    createdAt: new Date(Date.now() - 6 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 6 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-3',
    title: '宿舍卫生整改情况跟进',
    description: 'A-102 上周扣分，跟进整改并复查。',
    owners: ['同学08', '同学09'],
    collaborators: [],
    acceptor: '同学07',
    dueAt: dateOffset(-1),
    priority: 'medium',
    attachments: [],
    status: 'todo',
    createdBy: 'life',
    createdByName: '同学07',
    createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-4',
    title: '班级公众号推文排版与发布',
    description: '本月班级动态推文，含图文排版。',
    owners: ['同学09'],
    collaborators: ['同学02'],
    acceptor: '同学02',
    dueAt: dateOffset(1),
    priority: 'low',
    attachments: [{ id: 'att-2', name: '推文配图.zip' }],
    status: 'review',
    createdBy: 'publicity',
    createdByName: '同学09',
    createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-5',
    title: '心理委员月度谈心记录归档',
    description: '完成本月重点关注同学的谈心记录。',
    owners: ['同学05'],
    collaborators: [],
    acceptor: '同学01',
    dueAt: dateOffset(-5),
    priority: 'medium',
    attachments: [],
    status: 'done',
    acceptedAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    createdBy: 'psych',
    createdByName: '同学05',
    createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-6',
    title: '收集家庭经济困难补助申请',
    description: '通知符合条件同学提交申请材料，汇总后上报。',
    owners: ['同学06'],
    collaborators: ['同学11'],
    acceptor: '同学01',
    dueAt: dateOffset(2),
    priority: 'high',
    attachments: [],
    status: 'todo',
    createdBy: 'welfare',
    createdByName: '同学06',
    createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
  },
  {
    id: 'task-seed-7',
    title: '班级公共资产盘点',
    description: '清点文体用品与班会物资，登记损耗。',
    owners: ['同学07'],
    collaborators: [],
    acceptor: '同学01',
    dueAt: dateOffset(0),
    priority: 'medium',
    attachments: [],
    status: 'review',
    createdBy: 'monitor',
    createdByName: '同学01',
    createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    updatedAt: new Date(Date.now() - 0.5 * 86_400_000).toISOString(),
  },
];

type TaskInput = Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status'>;

interface TaskState {
  items: Task[];
  addTask: (input: TaskInput) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  removeTask: (id: string) => void;
  changeStatus: (id: string, status: TaskStatus) => void;
  submitReview: (id: string) => void;
  acceptReview: (id: string) => void;
  rejectReview: (id: string, note: string) => void;
  /** 仅负责人/发起人可重命名等编辑时复用 */
  setPriority: (id: string, priority: TaskPriority) => void;
  /** 记录自动升级时间，避免重复升级 */
  markEscalated: (id: string) => void;
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set) => ({
      items: SEED_TASKS,

      addTask: (input) =>
        set((state) => ({
          items: [
            { ...input, id: uid('task'), status: 'todo', createdAt: nowIso(), updatedAt: nowIso() },
            ...state.items,
          ],
        })),

      updateTask: (id, patch) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id ? { ...task, ...patch, updatedAt: nowIso() } : task,
          ),
        })),

      removeTask: (id) => set((state) => ({ items: state.items.filter((task) => task.id !== id) })),

      changeStatus: (id, status) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id
              ? {
                  ...task,
                  status,
                  acceptedAt: status === 'done' ? nowIso() : task.acceptedAt,
                  rejectionNote: status === 'review' ? undefined : task.rejectionNote,
                  updatedAt: nowIso(),
                }
              : task,
          ),
        })),

      submitReview: (id) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id ? { ...task, status: 'review', rejectionNote: undefined, updatedAt: nowIso() } : task,
          ),
        })),

      acceptReview: (id) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id ? { ...task, status: 'done', acceptedAt: nowIso(), updatedAt: nowIso() } : task,
          ),
        })),

      rejectReview: (id, note) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id ? { ...task, status: 'doing', rejectionNote: note, updatedAt: nowIso() } : task,
          ),
        })),

      setPriority: (id, priority) =>
        set((state) => ({
          items: state.items.map((task) => (task.id === id ? { ...task, priority, updatedAt: nowIso() } : task)),
        })),

      markEscalated: (id) =>
        set((state) => ({
          items: state.items.map((task) =>
            task.id === id ? { ...task, escalatedAt: nowIso() } : task,
          ),
        })),
    }),
    {
      name: 'classcontrol.tasks.v1',
      version: 1,
      // 新增 escalatedAt 为可选字段，旧数据可直接沿用
      migrate: (state) => state as never,
    },
  ),
);
