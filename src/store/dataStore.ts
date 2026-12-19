import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoleId, Student, Todo } from '@/types';
import { SEED_STUDENTS } from '@/mocks/seed';

export interface WorkflowNodeRun {
  id: string;
  title: string;
  ownerRole: RoleId;
  status: 'pending' | 'doing' | 'done';
  days: number;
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

export interface RollcallTask {
  id: string;
  name: string;
  dimmed: string[];
  at: string;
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

  addWorkflow: (run: Omit<WorkflowRun, 'id' | 'createdAt'>) => void;
  reviewWorkflow: (id: string, pass: boolean, note?: string) => void;
  completeNode: (workflowId: string, nodeId: string) => void;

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
  setRollcallDimmed: (taskId: string, ids: string[]) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
/** 本地日期（toISOString 是 UTC，早八点前会取到昨天） */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const SEED_TODOS: Todo[] = [
  {
    id: 'todo-seed-1',
    title: '收齐评奖助学金材料',
    note: '材料不全的同学单独提醒',
    date: today(),
    remindAt: '18:00',
    ownerName: '同学02',
    sharedWith: ['academic', 'organize'],
    done: false,
  },
  {
    id: 'todo-seed-2',
    title: '确认团日活动场地',
    date: today(),
    remindAt: '09:30',
    ownerName: '同学02',
    sharedWith: ['organize'],
    done: false,
  },
  {
    id: 'todo-seed-3',
    title: '上传上周宿舍卫生成绩',
    date: today(),
    remindAt: '20:00',
    ownerName: '同学07',
    sharedWith: [],
    done: false,
  },
];

const SEED_WORKFLOWS: WorkflowRun[] = [
  {
    id: 'wf-seed-1',
    title: '2026 秋季评奖助学金',
    template: '评奖助学金',
    createdBy: 'secretary',
    createdByName: '同学02',
    status: 'pending_review',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    nodes: [
      { id: 'n1', title: '发布评定通知', ownerRole: 'secretary', status: 'done', days: 0 },
      { id: 'n2', title: '收集申请材料', ownerRole: 'organize', status: 'doing', days: 3 },
      { id: 'n3', title: '核算学业成绩', ownerRole: 'academic', status: 'pending', days: 0 },
      { id: 'n4', title: '班委评议与汇总', ownerRole: 'monitor', status: 'pending', days: 0 },
      { id: 'n5', title: '公示与归档', ownerRole: 'monitor', status: 'pending', days: 0 },
    ],
  },
];

const RAW_INSPECTIONS: Omit<InspectionRecord, 'id'>[] = [
  { week: '第 8 周', dorm: 'A-101', score: 92, uploadedAt: '', fileName: '' },
  { week: '第 9 周', dorm: 'A-101', score: 88, uploadedAt: '', fileName: '' },
  { week: '第 10 周', dorm: 'A-101', score: 95, uploadedAt: '', fileName: '' },
  { week: '第 11 周', dorm: 'A-101', score: 90, uploadedAt: '', fileName: '' },
  { week: '第 12 周', dorm: 'A-101', score: 97, uploadedAt: '', fileName: '' },
  { week: '第 8 周', dorm: 'A-102', score: 85, uploadedAt: '', fileName: '' },
  { week: '第 9 周', dorm: 'A-102', score: 91, uploadedAt: '', fileName: '' },
  { week: '第 10 周', dorm: 'A-102', score: 87, uploadedAt: '', fileName: '' },
  { week: '第 11 周', dorm: 'A-102', score: 93, uploadedAt: '', fileName: '' },
  { week: '第 12 周', dorm: 'A-102', score: 89, uploadedAt: '', fileName: '' },
];

const SEED_INSPECTIONS: InspectionRecord[] = RAW_INSPECTIONS.map((item, index) => ({
  ...item,
  id: `insp-seed-${index + 1}`,
}));

export const useDataStore = create<DataState>()(
  persist(
    (set) => ({
      students: SEED_STUDENTS,
      todos: SEED_TODOS,
      workflows: SEED_WORKFLOWS,
      inspections: SEED_INSPECTIONS,
      inspectionDocs: [
        {
          id: 'doc-seed',
          name: '第12周宿舍卫生检查公示.docx',
          week: '第 12 周',
          at: new Date().toISOString(),
        },
      ],
      profileEntries: [
        {
          studentId: 'stu-01',
          group: 'academic',
          text: '本学期专业课均分 86，实验课表现稳定，建议加强统计方法。',
          updatedBy: 'academic',
          updatedAt: new Date().toISOString(),
        },
        {
          studentId: 'stu-01',
          group: 'emotion',
          text: '近期参与班级活动积极，状态平稳，无需特别跟进。',
          updatedBy: 'psych',
          updatedAt: new Date().toISOString(),
        },
      ],
      tickets: [
        {
          id: 'tk-seed-1',
          target: '整体',
          category: '沟通',
          content: '希望班委把通知固定在一个地方，不要同时发群公告和私聊，容易漏看。',
          createdAt: new Date(Date.now() - 6 * 3600000).toISOString(),
          status: 'open',
          escalated: false,
        },
      ],
      ledger: [
        { id: 'lg-1', date: '2026-09-12', type: 'in', amount: 900, reason: '班费收缴（30 人 × 30 元）', by: '同学07' },
        { id: 'lg-2', date: '2026-09-20', type: 'out', amount: 128, reason: '团日活动物料', by: '同学07' },
        { id: 'lg-3', date: '2026-10-08', type: 'out', amount: 65, reason: '打印评议材料', by: '同学07' },
      ],
      rollcalls: [{ id: 'rc-seed', name: '早读', dimmed: ['stu-05', 'stu-17'], at: new Date().toISOString() }],

      addTodo: (todo) => set((state) => ({ todos: [{ ...todo, id: uid('todo') }, ...state.todos] })),
      toggleTodo: (id) =>
        set((state) => ({
          todos: state.todos.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
        })),
      removeTodo: (id) => set((state) => ({ todos: state.todos.filter((item) => item.id !== id) })),

      importRoster: (students) => set({ students }),

      addWorkflow: (run) =>
        set((state) => ({
          workflows: [{ ...run, id: uid('wf'), createdAt: new Date().toISOString() }, ...state.workflows],
        })),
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
            const nodes = run.nodes.map((node, index) => {
              if (index === doneIndex) return { ...node, status: 'done' as const };
              // 顺延：完成当前节点后，下一个未开始节点自动进入进行中
              if (index === doneIndex + 1 && node.status === 'pending') {
                return { ...node, status: 'doing' as const };
              }
              return node;
            });
            const allDone = nodes.every((node) => node.status === 'done');
            return { ...run, nodes, status: allDone ? 'done' : run.status };
          }),
        })),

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
            item.id === id ? { ...item, reply, status: 'replied' } : item,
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
      setRollcallDimmed: (taskId, ids) =>
        set((state) => ({
          rollcalls: state.rollcalls.map((task) => (task.id === taskId ? { ...task, dimmed: ids } : task)),
        })),
    }),
    {
      name: 'classcontrol.data.v1',
      version: 1,
      // 结构未变：直通迁移，避免 zustand 因缺少 migrate 丢弃旧数据
      migrate: (state) => state as never,
    },
  ),
);
