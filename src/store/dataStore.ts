import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoleId, Student, Todo } from '@/types';

export interface WorkflowNodeRun {
  id: string;
  title: string;
  ownerRole: RoleId;
  status: 'pending' | 'doing' | 'done';
  days: number;
  /** 节点截止日期 YYYY-MM-DD；为空表示未设置 */
  dueAt?: string;
  /** 画布坐标（节点图拖拽后记录，缺失时按顺序自动排布） */
  x?: number;
  y?: number;
}

export interface WorkflowRun {
  id: string;
  title: string;
  template: string;
  createdBy: RoleId;
  createdByName: string;
  status: 'pending_review' | 'running' | 'rejected' | 'done';
  reviewNote?: string;
  createdAt: string;
  nodes: WorkflowNodeRun[];
}

export interface InspectionRecord {
  id: string;
  week: string;
  dorm: string;
  score: number;
  fileName?: string;
  uploadedAt: string;
}

export interface ProfileEntry {
  studentId: string;
  group: string;
  text: string;
  updatedBy: RoleId;
  updatedAt: string;
}

export interface TicketEntry {
  id: string;
  target: string;
  category: string;
  content: string;
  createdAt: string;
  status: 'open' | 'doing' | 'replied' | 'closed';
  reply?: string;
  repliedAt?: string;
  escalated: boolean;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: 'in' | 'out';
  amount: number;
  reason: string;
  by: string;
}

export interface RollcallPerson {
  id: string;
  name: string;
  dorm?: string;
}

export interface RollcallTask {
  id: string;
  name: string;
  /** 学生点名模式的置灰名单（历史字段，保留兼容） */
  dimmed: string[];
  at: string;
  /** 各点名模式各自独立的置灰名单，避免不同分类互相影响 */
  modes?: Record<string, string[]>;
  /** 临时加入的点名人物（不在班级名册内） */
  extras?: RollcallPerson[];
}

export interface InspectionDoc {
  id: string;
  name: string;
  week: string;
  at: string;
}

interface DataState {
  /** 班级名册：页面统一从这里读取，导入后即时生效 */
  students: Student[];
  todos: Todo[];
  workflows: WorkflowRun[];
  inspections: InspectionRecord[];
  inspectionDocs: InspectionDoc[];
  profileEntries: ProfileEntry[];
  tickets: TicketEntry[];
  ledger: LedgerEntry[];
  rollcalls: RollcallTask[];

  addTodo: (todo: Omit<Todo, 'id'>) => void;
  toggleTodo: (id: string) => void;
  removeTodo: (id: string) => void;

  importRoster: (students: Student[]) => void;

  addWorkflow: (run: Omit<WorkflowRun, 'id' | 'createdAt'>) => string;
  reviewWorkflow: (id: string, pass: boolean, note?: string) => void;
  completeNode: (workflowId: string, nodeId: string) => void;
  /** 改流程标题 */
  renameWorkflow: (id: string, title: string) => void;
  /** 整体替换节点（排序、增删、改负责人/截止时间都走这里） */
  setWorkflowNodes: (id: string, nodes: WorkflowNodeRun[]) => void;
  removeWorkflow: (id: string) => void;

  addInspections: (records: Omit<InspectionRecord, 'id' | 'uploadedAt'>[]) => void;
  removeInspection: (id: string) => void;
  addInspectionDoc: (doc: Omit<InspectionDoc, 'id' | 'at'>) => void;
  removeInspectionDoc: (id: string) => void;

  setProfileEntry: (entry: ProfileEntry) => void;

  addTicket: (ticket: Omit<TicketEntry, 'id' | 'createdAt' | 'status'>) => void;
  replyTicket: (id: string, reply: string) => void;
  closeTicket: (id: string) => void;

  addLedgerEntry: (entry: Omit<LedgerEntry, 'id'>) => void;
  removeLedgerEntry: (id: string) => void;

  createRollcall: (name: string) => string;
  setRollcallDimmed: (taskId: string, mode: string, ids: string[]) => void;
  removeRollcall: (taskId: string) => void;
  addRollcallPerson: (taskId: string, name: string) => void;
  removeRollcallPerson: (taskId: string, personId: string) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export const useDataStore = create<DataState>()(
  persist(
    (set) => ({
      students: [],
      todos: [],
      workflows: [],
      inspections: [],
      inspectionDocs: [],
      profileEntries: [],
      tickets: [],
      ledger: [],
      rollcalls: [],

      addTodo: (todo) => set((state) => ({ todos: [{ ...todo, id: uid('todo') }, ...state.todos] })),
      toggleTodo: (id) =>
        set((state) => ({
          todos: state.todos.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
        })),
      removeTodo: (id) => set((state) => ({ todos: state.todos.filter((item) => item.id !== id) })),

      importRoster: (students) => set({ students }),

      addWorkflow: (run) => {
        const id = uid('wf');
        set((state) => ({
          workflows: [{ ...run, id, createdAt: new Date().toISOString() }, ...state.workflows],
        }));
        return id;
      },
      reviewWorkflow: (id, pass, note) =>
        set((state) => ({
          workflows: state.workflows.map((run) =>
            run.id === id
              ? { ...run, status: pass ? 'running' : 'rejected', reviewNote: note ?? run.reviewNote }
              : run,
          ),
        })),
      completeNode: (workflowId, nodeId) =>
        set((state) => ({
          workflows: state.workflows.map((run) => {
            if (run.id !== workflowId) return run;
            const doneIndex = run.nodes.findIndex((node) => node.id === nodeId);
            if (doneIndex < 0) return run;
            // 顺延：完成当前节点后，后面第一个未开始节点自动进入进行中
            let nextIndex = -1;
            for (let index = doneIndex + 1; index < run.nodes.length; index += 1) {
              if (run.nodes[index].status === 'pending') {
                nextIndex = index;
                break;
              }
            }
            const nodes = run.nodes.map((node, index) => {
              if (index === doneIndex) return { ...node, status: 'done' as const };
              if (index === nextIndex) return { ...node, status: 'doing' as const };
              return node;
            });
            const allDone = nodes.length > 0 && nodes.every((node) => node.status === 'done');
            return { ...run, nodes, status: allDone ? 'done' : run.status };
          }),
        })),

      renameWorkflow: (id, title) =>
        set((state) => ({
          workflows: state.workflows.map((run) => (run.id === id ? { ...run, title: title.trim() || run.title } : run)),
        })),

      setWorkflowNodes: (id, nodes) =>
        set((state) => ({
          workflows: state.workflows.map((run) => {
            if (run.id !== id) return run;
            const allDone = nodes.length > 0 && nodes.every((node) => node.status === 'done');
            return { ...run, nodes, status: allDone ? 'done' : run.status === 'done' ? 'running' : run.status };
          }),
        })),

      removeWorkflow: (id) =>
        set((state) => ({ workflows: state.workflows.filter((run) => run.id !== id) })),

      addInspections: (records) =>
        set((state) => ({
          inspections: [
            ...state.inspections,
            ...records.map((record) => ({
              ...record,
              id: uid('insp'),
              uploadedAt: new Date().toISOString(),
            })),
          ],
        })),
      removeInspection: (id) =>
        set((state) => ({ inspections: state.inspections.filter((item) => item.id !== id) })),

      addInspectionDoc: (doc) =>
        set((state) => ({
          inspectionDocs: [{ ...doc, id: uid('doc'), at: new Date().toISOString() }, ...state.inspectionDocs],
        })),
      removeInspectionDoc: (id) =>
        set((state) => ({ inspectionDocs: state.inspectionDocs.filter((item) => item.id !== id) })),

      setProfileEntry: (entry) =>
        set((state) => ({
          profileEntries: [
            ...state.profileEntries.filter(
              (item) => !(item.studentId === entry.studentId && item.group === entry.group),
            ),
            entry,
          ],
        })),

      addTicket: (ticket) =>
        set((state) => ({
          tickets: [
            { ...ticket, id: uid('tk'), createdAt: new Date().toISOString(), status: 'open' },
            ...state.tickets,
          ],
        })),
      replyTicket: (id, reply) =>
        set((state) => ({
          tickets: state.tickets.map((item) =>
            item.id === id
              ? { ...item, reply, status: 'replied', repliedAt: new Date().toISOString() }
              : item,
          ),
        })),
      closeTicket: (id) =>
        set((state) => ({
          tickets: state.tickets.map((item) => (item.id === id ? { ...item, status: 'closed' } : item)),
        })),

      addLedgerEntry: (entry) =>
        set((state) => ({ ledger: [{ ...entry, id: uid('lg') }, ...state.ledger] })),
      removeLedgerEntry: (id) =>
        set((state) => ({ ledger: state.ledger.filter((item) => item.id !== id) })),

      createRollcall: (name) => {
        const id = uid('rc');
        set((state) => ({
          rollcalls: [...state.rollcalls, { id, name, dimmed: [], at: new Date().toISOString() }],
        }));
        return id;
      },
      setRollcallDimmed: (taskId, mode, ids) =>
        set((state) => ({
          rollcalls: state.rollcalls.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  modes: { ...(task.modes ?? {}), [mode]: ids },
                  // 学生点名同时写回历史字段，成绩/看板仍按它统计
                  ...(mode === 'student' ? { dimmed: ids } : {}),
                }
              : task,
          ),
        })),
      removeRollcall: (taskId) =>
        set((state) => ({ rollcalls: state.rollcalls.filter((task) => task.id !== taskId) })),
      addRollcallPerson: (taskId, name) =>
        set((state) => ({
          rollcalls: state.rollcalls.map((task) =>
            task.id === taskId
              ? { ...task, extras: [...(task.extras ?? []), { id: uid('rcp'), name }] }
              : task,
          ),
        })),
      removeRollcallPerson: (taskId, personId) =>
        set((state) => ({
          rollcalls: state.rollcalls.map((task) => {
            if (task.id !== taskId) return task;
            const modes = Object.fromEntries(
              Object.entries(task.modes ?? {}).map(([mode, ids]) => [mode, ids.filter((id) => id !== personId)]),
            );
            return {
              ...task,
              extras: (task.extras ?? []).filter((person) => person.id !== personId),
              modes,
              dimmed: task.dimmed.filter((id) => id !== personId),
            };
          }),
        })),
    }),
    {
      name: 'classcontrol.data.v2',
      version: 1,
      // 结构未变：直通迁移，避免 zustand 因缺少 migrate 丢弃旧数据
      migrate: (state) => state as never,
    },
  ),
);
