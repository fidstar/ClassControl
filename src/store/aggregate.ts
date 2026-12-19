import { useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useAnnouncementStore } from '@/pages/announcements/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useGradesStore } from '@/pages/grades/store';
import { isScheduled, audienceForScope } from '@/pages/announcements/helpers';
import { nameOfRole } from '@/mocks/seed';

/**
 * 只读聚合层。
 *
 * 三个业务模块的数据各自落在页面自有 store（详见 docs/adr），
 * 首页与数据看板不直接读写这些 store，统一从这里取派生指标，
 * 避免跨模块 import 形成网状依赖。
 */
export interface ClassMetrics {
  /** 已发布且需要回执的公告数 */
  receiptTotal: number;
  /** 其中仍有未读的公告数 */
  receiptPending: number;
  /** 回执完成率（0-100） */
  receiptRate: number;
  taskTotal: number;
  taskDoing: number;
  taskReview: number;
  taskOverdue: number;
  taskDoneRate: number;
  /** 当前身份的可办待办数 */
  myTodoCount: number
  myTodoTitles: string[];
  /** 全班未完成待办数 */
  openTodoCount: number;
  /** 最近一次考试的全科均分 */
  gradeAvg: number | null;
}

function isTaskOverdue(dueAt: string): boolean {
  return new Date(`${dueAt}T23:59:59`).getTime() < Date.now();
}

export function useClassMetrics(): ClassMetrics {
  const currentRole = useAppStore((s) => s.currentRole);
  const todos = useDataStore((s) => s.todos);
  const announcements = useAnnouncementStore((s) => s.items);
  const tasks = useTaskStore((s) => s.items);
  const exams = useGradesStore((s) => s.exams);

  return useMemo(() => {
    const published = announcements.filter((a) => a.needReceipt && !isScheduled(a));
    let unreadAnnouncements = 0;
    published.forEach((a) => {
      const audience = audienceForScope(a.scope, a.scopeTarget);
      const unread = audience.filter((student) => !a.readBy.includes(student.id)).length;
      if (unread > 0) unreadAnnouncements += 1;
    });

    const openTasks = tasks.filter((t) => t.status !== 'done');
    const doneTasks = tasks.filter((t) => t.status === 'done').length;

    const myName = nameOfRole(currentRole);
    const myTodos = todos.filter(
      (todo) =>
        !todo.done &&
        (todo.ownerRole === currentRole ||
          todo.ownerName === myName ||
          todo.sharedWith.includes(currentRole)),
    );

    const latest = [...exams].sort(
      (a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime(),
    )[0];
    let gradeAvg: number | null = null;
    if (latest && latest.rows.length > 0) {
      let sum = 0;
      let count = 0;
      latest.rows.forEach((row) => {
        Object.values(row.scores).forEach((score) => {
          if (Number.isFinite(score)) {
            sum += score;
            count += 1;
          }
        });
      });
      gradeAvg = count > 0 ? sum / count : null;
    }

    const receiptTotal = published.length;
    const receiptPending = unreadAnnouncements;

    return {
      receiptTotal,
      receiptPending,
      receiptRate: receiptTotal === 0 ? 100 : ((receiptTotal - receiptPending) / receiptTotal) * 100,
      taskTotal: tasks.length,
      taskDoing: tasks.filter((t) => t.status === 'doing').length,
      taskReview: tasks.filter((t) => t.status === 'review').length,
      taskOverdue: openTasks.filter((t) => isTaskOverdue(t.dueAt)).length,
      taskDoneRate: tasks.length === 0 ? 0 : (doneTasks / tasks.length) * 100,
      myTodoCount: myTodos.length,
      myTodoTitles: myTodos.slice(0, 3).map((todo) => todo.title),
      openTodoCount: todos.filter((todo) => !todo.done).length,
      gradeAvg: gradeAvg === null ? null : Math.round(gradeAvg * 10) / 10,
    };
  }, [announcements, exams, currentRole, tasks, todos]);
}
