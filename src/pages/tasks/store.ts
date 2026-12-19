import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TaskPriority, TaskStatus } from './types';
import type { Task } from './types';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const nowIso = () => new Date().toISOString();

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
      items: [],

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
      name: 'classcontrol.tasks.v2',
      version: 1,
      // 新增 escalatedAt 为可选字段，旧数据可直接沿用
      migrate: (state) => state as never,
    },
  ),
);
