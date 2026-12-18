import { ListTodo, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  Segmented,
  StatBlock,
} from '@/components/ui/primitives';
import { permissionOf } from '@/core/permissions';
import { nameOfRole } from '@/mocks/seed';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { TaskDetail } from './tasks/TaskDetail';
import { TaskEditor } from './tasks/TaskEditor';
import { useTaskStore } from './tasks/store';
import type { Task, TaskFilterKey, TaskViewKey } from './tasks/types';
import {
  TASK_KANBAN_COLUMNS,
  TASK_PRIORITY_LABEL,
  TASK_PRIORITY_TONE,
  TASK_STATUS_LABEL,
  TASK_STATUS_TONE,
} from './tasks/types';
import {
  involvesMe,
  isDueToday,
  isEscalated,
  isOverdue,
  kanbanColumnOf,
  overdueDays,
  sortTasks,
  todayStr,
} from './tasks/helpers';

const MONITOR_NAME = nameOfRole('monitor');

const FILTER_OPTIONS = [
  { value: 'mine' as const, label: '我的待办' },
  { value: 'all' as const, label: '全部' },
  { value: 'today' as const, label: '今日' },
  { value: 'overdue' as const, label: '逾期' },
  { value: 'review' as const, label: '待验收' },
];

export function TasksPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const currentUserName = nameOfRole(currentRole);
  const tasks = useTaskStore((s) => s.items);
  const changeStatus = useTaskStore((s) => s.changeStatus);
  const markEscalated = useTaskStore((s) => s.markEscalated);
  const addTodo = useDataStore((s) => s.addTodo);
  const todos = useDataStore((s) => s.todos);
  const toast = useToastStore((s) => s.push);

  const perm = permissionOf('tasks', currentRole);
  const editable = perm === 'full' || perm === 'manage';
  const canDelete = perm === 'full';

  const [view, setView] = useState<TaskViewKey>('list');
  const [filter, setFilter] = useState<TaskFilterKey>('mine');
  const [query, setQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [detail, setDetail] = useState<Task | null>(null);

  /** 逾期满 2 天自动升级给班长，每个任务只升级一次（由 escalatedAt 兜底） */
  useEffect(() => {
    const targets = tasks.filter(
      (task) => task.status !== 'done' && !task.escalatedAt && overdueDays(task) >= 2,
    );
    if (targets.length === 0) return;
    targets.forEach((task) => {
      const dup = todos.some((todo) => todo.taskId === task.id && todo.kind === 'escalate' && !todo.done);
      if (!dup) {
        addTodo({
          title: `升级：${task.title}（逾期 ${overdueDays(task)} 天）`,
          date: todayStr(),
          ownerName: MONITOR_NAME,
          ownerRole: 'monitor',
          taskId: task.id,
          kind: 'escalate',
          sharedWith: [task.createdBy],
          done: false,
        });
      }
      markEscalated(task.id);
    });
    toast(`已自动升级 ${targets.length} 个逾期任务给班长`, { tone: 'danger' });
  }, [tasks, todos, addTodo, markEscalated, toast]);

  /** 基础可见集合：受限角色只能看到与自己相关的任务 */
  const baseVisible = useMemo(() => {
    if (perm === 'scope') {
      return tasks.filter((task) => involvesMe(task, currentUserName));
    }
    return tasks;
  }, [tasks, perm, currentUserName]);

  const filtered = useMemo(() => {
    let list = baseVisible;
    if (filter === 'mine') list = list.filter((task) => involvesMe(task, currentUserName));
    else if (filter === 'today') list = list.filter(isDueToday);
    else if (filter === 'overdue') list = list.filter(isOverdue);
    else if (filter === 'review') list = list.filter((task) => task.status === 'review');
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (task) => task.title.toLowerCase().includes(q) || task.description.toLowerCase().includes(q),
      );
    }
    return sortTasks(list);
  }, [baseVisible, filter, query, currentUserName]);

  const stats = useMemo(() => {
    const minePending = baseVisible.filter((t) => involvesMe(t, currentUserName) && t.status !== 'done').length;
    return {
      pending: minePending,
      doing: baseVisible.filter((t) => t.status === 'doing').length,
      review: baseVisible.filter((t) => t.status === 'review').length,
      overdue: baseVisible.filter(isOverdue).length,
    };
  }, [baseVisible, currentUserName]);

  /** 逾期 2 天自动升级给班长：确保生成一条班长待办（去重） */
  useEffect(() => {
    tasks.forEach((task) => {
      if (!isEscalated(task)) return;
      const dup = todos.some(
        (todo) => todo.title.includes(`升级：${task.title}`) && todo.ownerName === MONITOR_NAME && !todo.done,
      );
      if (dup) return;
      addTodo({
        title: `升级：${task.title}（逾期 ${overdueDays(task)} 天）`,
        date: todayStr(),
        ownerName: MONITOR_NAME,
        sharedWith: [task.createdBy],
        done: false,
      });
    });
  }, [tasks, todos, addTodo]);

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };
  const openEdit = (task: Task) => {
    setEditing(task);
    setEditorOpen(true);
    setDetail(null);
  };

  const moveStatus = (task: Task, next: Task['status']) => {
    changeStatus(task.id, next);
    toast(`已更新为「${TASK_STATUS_LABEL[next]}」`, { tone: 'ok' });
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 py-6 lg:px-8">
      <PageHeader
        eyebrow="任务中心"
        title="班级任务"
        desc="指派、跟进与验收班级事务；逾期 2 天自动升级给班长"
        actions={
          editable && (
            <button onClick={openCreate} className="inline-flex items-center gap-1.5 rounded-pill bg-accent px-3.5 py-2 text-subhead font-medium text-white hover:opacity-90">
              <Plus size={15} /> 新建任务
            </button>
          )
        }
      />

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatBlock label="待我处理" value={stats.pending} tone="default" />
        <StatBlock label="进行中" value={stats.doing} tone="default" />
        <StatBlock label="待验收" value={stats.review} tone="ok" />
        <StatBlock label="逾期" value={stats.overdue} tone="danger" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Segmented<TaskFilterKey> value={filter} onChange={setFilter} options={FILTER_OPTIONS} />
        <div className="relative ml-auto">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索任务"
            className="h-[34px] w-[200px] rounded-pill border border-line bg-surface2 pl-8 pr-3 text-tiny text-ink outline-none focus:border-accent focus:bg-surface"
          />
        </div>
        <Segmented<TaskViewKey>
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: '列表' },
            { value: 'kanban', label: '看板' },
          ]}
        />
      </div>

      <div className="mt-3">
        {filtered.length === 0 ? (
          <Card className="mt-0 px-4 py-10">
            <EmptyState icon={<ListTodo size={20} />} title="暂无任务" desc={editable ? '点击右上角「新建任务」开始创建' : '没有与你相关的任务'} />
          </Card>
        ) : view === 'list' ? (
          <div className="grid gap-2">
            {filtered.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                editable={editable}
                onOpen={() => setDetail(task)}
                onEdit={() => openEdit(task)}
                onMove={moveStatus}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {TASK_KANBAN_COLUMNS.map((col) => {
              const colTasks = filtered.filter((t) => kanbanColumnOf(t) === col.key);
              return (
                <div key={col.key} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-tiny font-medium text-ink">{col.label}</span>
                    <span className="text-tiny text-faint">{colTasks.length}</span>
                  </div>
                  <div className="flex min-h-[120px] flex-col gap-2 rounded-card bg-surface2/60 p-2">
                    {colTasks.length === 0 ? (
                      <span className="px-1 py-3 text-center text-tiny text-faint">—</span>
                    ) : (
                      colTasks.map((task) => (
                        <KanbanCard key={task.id} task={task} onClick={() => setDetail(task)} />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TaskEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        task={editing}
        currentRole={currentRole}
        currentUserName={currentUserName}
        onSaved={() => setEditorOpen(false)}
      />
      <TaskDetail
        open={!!detail}
        onClose={() => setDetail(null)}
        task={detail}
        currentUserName={currentUserName}
        editable={editable}
        canDelete={canDelete}
        onEdit={openEdit}
      />
    </div>
  );
}

function TaskRow({
  task,
  editable,
  onOpen,
  onEdit,
  onMove,
}: {
  task: Task;
  editable: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onMove: (task: Task, next: Task['status']) => void;
}) {
  const overdue = isOverdue(task);
  const escalated = isEscalated(task);
  return (
    <Card className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-subhead font-medium text-ink">{task.title}</span>
          <Chip tone={TASK_PRIORITY_TONE[task.priority]}>{TASK_PRIORITY_LABEL[task.priority]}</Chip>
          <Chip tone={TASK_STATUS_TONE[task.status]}>{TASK_STATUS_LABEL[task.status]}</Chip>
          {overdue && <Chip tone="danger">逾期 {overdueDays(task)} 天</Chip>}
          {escalated && <Chip tone="danger">已升级班长</Chip>}
        </div>
        {task.description && (
          <div className="mt-1 line-clamp-1 text-tiny text-muted">{task.description}</div>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-tiny text-muted">
          <span className="flex items-center gap-1">
            <Avatar name={task.owners[0] ?? task.createdByName} size="sm" />
            {task.owners.join('、') || '未指派'}
          </span>
          <span>验收：{task.acceptor}</span>
          <span>截止：{task.dueAt}</span>
          {task.workflowNode && <span>节点：{task.workflowNode}</span>}
        </div>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        {editable && task.status !== 'done' && task.status !== 'review' && (
          <button
            onClick={() => onMove(task, task.status === 'todo' ? 'doing' : 'review')}
            className="rounded-pill border border-line px-2.5 py-1 text-tiny text-muted hover:border-accent hover:text-accent"
          >
            {task.status === 'todo' ? '开始' : '提交验收'}
          </button>
        )}
        {editable && (
          <button
            onClick={onEdit}
            className="rounded-pill border border-line px-2.5 py-1 text-tiny text-muted hover:border-accent hover:text-accent"
          >
            编辑
          </button>
        )}
        <button
          onClick={onOpen}
          className="rounded-pill bg-surface2 px-2.5 py-1 text-tiny text-ink hover:bg-line"
        >
          详情
        </button>
      </div>
    </Card>
  );
}

function KanbanCard({ task, onClick }: { task: Task; onClick: () => void }) {
  const overdue = isOverdue(task);
  const escalated = isEscalated(task);
  return (
    <button onClick={onClick} className="rounded-card border border-line bg-surface p-2.5 text-left hover:border-accent">
      <div className="text-subhead font-medium text-ink">{task.title}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <Chip tone={TASK_PRIORITY_TONE[task.priority]}>{TASK_PRIORITY_LABEL[task.priority]}</Chip>
        <Chip tone={TASK_STATUS_TONE[task.status]}>{TASK_STATUS_LABEL[task.status]}</Chip>
        {overdue && <Chip tone="danger">{overdueDays(task)}天</Chip>}
        {escalated && <Chip tone="danger">升级</Chip>}
      </div>
      <div className="mt-2 flex items-center gap-1 text-tiny text-muted">
        <Avatar name={task.owners[0] ?? task.createdByName} size="sm" />
        <span className="truncate">{task.owners.join('、') || '未指派'}</span>
        <span className="ml-auto shrink-0">{task.dueAt.slice(5)}</span>
      </div>
    </button>
  );
}
