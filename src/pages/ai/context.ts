import { useAnnouncementStore } from '@/pages/announcements/store';
import { useGradesStore } from '@/pages/grades/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { roleName } from '@/core/roles';
import type { AiModuleKey } from '@/store/aiStore';

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function overdueDays(dueAt: string): number {
  const due = new Date(`${dueAt}T00:00:00`).getTime();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.floor((start - due) / 86_400_000));
}

/** 把当前模块的聚合数据压成一段 JSON，供模型理解现状（不含个人明细） */
export function buildModuleContext(module: AiModuleKey): string {
  const app = useAppStore.getState();
  const data = useDataStore.getState();
  const tasks = useTaskStore.getState().items;
  const announcements = useAnnouncementStore.getState().items;
  const exams = useGradesStore.getState().exams;

  const base = {
    日期: today(),
    班级: app.classInfo.className || app.className,
    学期: app.classInfo.term || app.term,
    当前岗位: roleName(app.currentRole),
    班级人数: data.students.length,
    未完成待办: data.todos.filter((todo) => !todo.done).length,
    未完成任务: tasks.filter((task) => task.status !== 'done').length,
    逾期任务: tasks.filter((task) => task.status !== 'done' && overdueDays(task.dueAt) > 0).length,
  };

  switch (module) {
    case 'todos':
      return JSON.stringify({
        ...base,
        现有待办: data.todos.slice(0, 20).map((todo) => ({
          标题: todo.title,
          日期: todo.date,
          完成: todo.done,
        })),
        待办示例日期: today(),
      });
    case 'tasks':
      return JSON.stringify({
        ...base,
        任务: tasks.slice(0, 20).map((task) => ({
          标题: task.title,
          状态: task.status,
          截止: task.dueAt,
          负责人: task.owners,
          逾期天数: overdueDays(task.dueAt),
        })),
      });
    case 'announcements':
      return JSON.stringify({
        ...base,
        公告: announcements.slice(0, 10).map((item) => ({
          标题: item.title,
          可见范围: item.scope,
          需回执: item.needReceipt,
          已读: item.readBy.length,
        })),
      });
    case 'rollcall':
      return JSON.stringify({
        ...base,
        点名任务: data.rollcalls.map((task) => ({ 名称: task.name, 未到人数: task.dimmed.length })),
      });
    case 'grades': {
      const latest = [...exams].sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0];
      return JSON.stringify({
        ...base,
        考试场次: exams.length,
        最近考试: latest
          ? {
              名称: latest.exam,
              科目: latest.subjects,
              参考人数: latest.rows.length,
              数据来源: latest.source,
            }
          : null,
      });
    }
    case 'dorm':
      return JSON.stringify({
        ...base,
        检查记录: data.inspections.slice(-20).map((item) => ({
          周次: item.week,
          寝室: item.dorm,
          分数: item.score,
        })),
        公示文档: data.inspectionDocs.length,
      });
    case 'tickets':
      return JSON.stringify({
        ...base,
        评价总数: data.tickets.length,
        待处理: data.tickets.filter((item) => item.status === 'open').length,
        分类: Array.from(new Set(data.tickets.map((item) => item.category))),
      });
    case 'care':
      return JSON.stringify({
        ...base,
        关怀记录条数: data.profileEntries.length,
        覆盖人数: new Set(data.profileEntries.map((item) => item.studentId)).size,
      });
    case 'workflow':
      return JSON.stringify({
        ...base,
        流程: data.workflows.slice(0, 10).map((run) => ({
          标题: run.title,
          状态: run.status,
          节点: run.nodes.map((node) => ({
            名称: node.title,
            负责人: node.ownerRole,
            状态: node.status,
            截止: node.dueAt ?? null,
          })),
        })),
      });
    default:
      return JSON.stringify(base);
  }
}
