import { todayIso } from '@/core/date';
import { rosterName } from '@/core/roster';
import { useAnnouncementStore } from '@/pages/announcements/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import type { WorkflowNodeRun } from '@/store/dataStore';
import type { RoleId } from '@/types';
import type { AnnouncementDraft, TaskDraft, TodoDraft, WorkflowNodeDraft } from './drafts';

/**
 * AI 生成结果的落库动作。统一放在这里，AI 页面与各业务页的就地助手共用同一套写入逻辑，
 * 避免两个入口写出不一致的数据。
 */

export function applyTodoDrafts(drafts: TodoDraft[], role: RoleId): number {
  const addTodo = useDataStore.getState().addTodo;
  const day = todayIso();
  const ownerName = rosterName(role);
  drafts.forEach((draft) => {
    addTodo({
      title: draft.title,
      note: draft.note,
      date: draft.date ?? day,
      ownerName,
      ownerRole: role,
      sharedWith: [],
      done: false,
    });
  });
  return drafts.length;
}

export function applyTaskDrafts(drafts: TaskDraft[], role: RoleId): number {
  const addTask = useTaskStore.getState().addTask;
  const creator = rosterName(role);
  const acceptor = rosterName('monitor');
  drafts.forEach((draft) => {
    addTask({
      title: draft.title,
      description: draft.description,
      owners: [creator],
      collaborators: [],
      acceptor,
      dueAt: draft.dueAt,
      priority: draft.priority,
      attachments: [],
      createdBy: role,
      createdByName: creator,
    });
  });
  return drafts.length;
}

export function applyAnnouncementDraft(draft: AnnouncementDraft, role: RoleId): void {
  useAnnouncementStore.getState().addAnnouncement({
    title: draft.title,
    content: draft.content,
    authorRole: role,
    authorName: rosterName(role),
    scope: draft.scope,
    scopeTarget: '',
    pinned: false,
    needReceipt: draft.needReceipt,
    attachments: [],
    publishAt: new Date().toISOString(),
  });
}

export function applyWorkflowDrafts(
  drafts: WorkflowNodeDraft[],
  role: RoleId,
): 'running' | 'pending_review' {
  const app = useAppStore.getState();
  const status: 'running' | 'pending_review' =
    role === 'monitor' || (role === 'secretary' && app.workflowAutoApprove) ? 'running' : 'pending_review';
  const name = `AI 生成流程 · ${new Date().toLocaleDateString('zh-CN')}`;
  const nodes: WorkflowNodeRun[] = drafts.map((draft, index) => ({
    id: `n${index + 1}`,
    title: draft.title,
    ownerRole: draft.ownerRole,
    status: index === 0 ? 'doing' : 'pending',
    days: 0,
    dueAt: draft.dueAt,
  }));
  useDataStore.getState().addWorkflow({
    title: name,
    template: 'AI 生成',
    createdBy: role,
    createdByName: rosterName(role),
    status,
    nodes,
  });
  app.pushAudit({
    actor: rosterName(role),
    action: status === 'running' ? 'AI 创建并启动工作流' : 'AI 创建工作流并提交审核',
    target: name,
    scope: '工作流',
    result: 'ok',
  });
  return status;
}
