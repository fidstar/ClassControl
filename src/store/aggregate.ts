import { useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useAnnouncementStore } from '@/pages/announcements/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useGradesStore } from '@/pages/grades/store';
import { isScheduled, audienceForScope } from '@/pages/announcements/helpers';
import { rosterName } from '@/core/roster';
import type { RoleId } from '@/types';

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
  /** 未完成任务数（todo + doing + review） */
  taskOpen: number;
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
  /** 未完成任务按截止时间排序的前 4 条（首页时间线使用） */
  upcoming: { title: string; role: RoleId; when: string }[];
  /** 班级人数（名册导入后变化） */
  studentCount: number;
  /** 点名出勤率（按点名任务平均） */
  attendanceRate: number;
  /** 匿名评价平均首次回复时长（小时），无回复为 0 */
  ticketResponseHours: number;
}

function isTaskOverdue(dueAt: string): boolean {
  return new Date(`${dueAt}T23:59:59`).getTime() < Date.now();
}

/** 与今天的自然日差值：0 今天、1 明天、负数已逾期 */
function dayDiff(dueAt: string): number {
  const due = new Date(`${dueAt}T00:00:00`).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((due - today) / 86400000);
}

function dueLabel(dueAt: string): string {
  const diff = dayDiff(dueAt);
  if (diff === 0) return '今天截止';
  if (diff === 1) return '明天截止';
  if (diff > 1) return `${diff} 天后截止`;
  return `已逾期 ${-diff} 天`;
}

export function useClassMetrics(): ClassMetrics {
  const currentRole = useAppStore((s) => s.currentRole);
  const todos = useDataStore((s) => s.todos);
  const students = useDataStore((s) => s.students);
  const rollcalls = useDataStore((s) => s.rollcalls);
  const tickets = useDataStore((s) => s.tickets);
  const announcements = useAnnouncementStore((s) => s.items);
  const tasks = useTaskStore((s) => s.items);
  const exams = useGradesStore((s) => s.exams);

  return useMemo(() => {
    const published = announcements.filter((a) => a.needReceipt && !isScheduled(a));
    let unreadAnnouncements = 0;
    let readTotal = 0;
    let audienceTotal = 0;
    published.forEach((a) => {
      const audience = audienceForScope(a.scope, a.scopeTarget);
      const read = audience.filter((student) => a.readBy.includes(student.id)).length;
      audienceTotal += audience.length;
      readTotal += read;
      if (read < audience.length) unreadAnnouncements += 1;
    });

    const openTasks = tasks.filter((t) => t.status !== 'done');
    const doneTasks = tasks.filter((t) => t.status === 'done').length;

    const myName = rosterName(currentRole);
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

    const attendanceRate = rollcalls.length
      ? rollcalls.reduce((sum, task) => {
          const total = students.length || 1;
          return sum + ((total - task.dimmed.length) / total) * 100;
        }, 0) / rollcalls.length
      : 0;

    const replied = tickets.filter((ticket) => ticket.repliedAt);
    const ticketResponseHours = replied.length
      ? replied.reduce(
          (sum, ticket) =>
            sum + Math.max(0, new Date(ticket.repliedAt as string).getTime() - new Date(ticket.createdAt).getTime()),
          0,
        ) /
        replied.length /
        3_600_000
      : 0;

    return {
      receiptTotal,
      receiptPending,
      // 按「人」计算：已回执人次 / 应回执人次
      receiptRate: audienceTotal === 0 ? 100 : (readTotal / audienceTotal) * 100,
      taskTotal: tasks.length,
      taskOpen: openTasks.length,
      taskDoing: tasks.filter((t) => t.status === 'doing').length,
      taskReview: tasks.filter((t) => t.status === 'review').length,
      taskOverdue: openTasks.filter((t) => isTaskOverdue(t.dueAt)).length,
      taskDoneRate: tasks.length === 0 ? 0 : (doneTasks / tasks.length) * 100,
      myTodoCount: myTodos.length,
      myTodoTitles: myTodos.slice(0, 3).map((todo) => todo.title),
      openTodoCount: todos.filter((todo) => !todo.done).length,
      gradeAvg: gradeAvg === null ? null : Math.round(gradeAvg * 10) / 10,
      upcoming: [...openTasks]
        .filter((task) => Number.isFinite(new Date(`${task.dueAt}T00:00:00`).getTime()))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .slice(0, 4)
        .map((task) => ({ title: task.title, role: task.createdBy, when: dueLabel(task.dueAt) })),
      studentCount: students.length,
      attendanceRate,
      ticketResponseHours: Math.round(ticketResponseHours * 10) / 10,
    };
  }, [announcements, exams, currentRole, tasks, todos, students, rollcalls, tickets]);
}
