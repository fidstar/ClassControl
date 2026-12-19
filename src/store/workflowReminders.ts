import { useDataStore } from '@/store/dataStore';
import { roleName } from '@/core/roles';
import { rosterName } from '@/core/roster';

/**
 * 工作流到期提醒。
 *
 * 运行中的流程，当前待办节点一旦到期（截止日期 ≤ 今天），
 * 自动为节点负责人生成一条待办；节点完成后对应待办自动勾选。
 * 用 `taskId = wf:<流程 id>:<节点 id>` 去重，避免重复生成。
 */

let running = false;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function syncWorkflowReminders(): void {
  if (running) return;
  const state = useDataStore.getState();
  const today = todayIso();
  const additions: Parameters<typeof state.addTodo>[0][] = [];
  const finished: string[] = [];

  state.workflows.forEach((run) => {
    if (run.status !== 'running') return;
    const active = run.nodes.find((node) => node.status !== 'done');
    run.nodes.forEach((node) => {
      const key = `wf:${run.id}:${node.id}`;
      if (node.status === 'done') {
        finished.push(key);
        return;
      }
      if (!active || node.id !== active.id) return;
      if (!node.dueAt || node.dueAt > today) return;
      if (state.todos.some((todo) => todo.taskId === key)) return;
      additions.push({
        title: `催办：${run.title} · ${node.title}`,
        note: `${roleName(node.ownerRole)} 负责，截止 ${node.dueAt}`,
        date: today,
        ownerName: rosterName(node.ownerRole),
        ownerRole: node.ownerRole,
        taskId: key,
        kind: 'remind',
        sharedWith: ['monitor'],
        done: false,
      });
    });
  });

  if (!additions.length && !finished.length) return;

  running = true;
  try {
    additions.forEach((todo) => state.addTodo(todo));
    if (finished.length) {
      useDataStore.setState((current) => ({
        todos: current.todos.map((todo) =>
          todo.taskId && finished.includes(todo.taskId) && !todo.done ? { ...todo, done: true } : todo,
        ),
      }));
    }
  } finally {
    running = false;
  }
}

/** 应用启动后常驻：数据变化与每分钟各检查一次 */
export function startWorkflowReminders(): () => void {
  syncWorkflowReminders();
  const timer = window.setInterval(syncWorkflowReminders, 60_000);
  const unsubscribe = useDataStore.subscribe(syncWorkflowReminders);
  return () => {
    window.clearInterval(timer);
    unsubscribe();
  };
}
