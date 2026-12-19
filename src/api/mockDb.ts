import type { ApiEnvelope, ClassSettings, OverviewStats, RoleId, Student } from '@/types';
import { DEFAULT_ENABLED_ROLES } from '@/core/roles';
import { HANDOVER_MOCK, SEED_STUDENTS } from '@/mocks/seed';
import { useDataStore } from '@/store/dataStore';

/**
 * Mock 数据源。真实后端接入时只需把 VITE_API_MODE 切为 http，
 * 这里的逻辑即为接口契约的参考实现。
 */
export const mockDb = {
  settings: {
    className: '示例班级 2602',
    term: '2026-2027 学年 第一学期',
    enabledRoles: [...DEFAULT_ENABLED_ROLES],
    dormHeadScope: true,
  } as ClassSettings,
  students: SEED_STUDENTS,
};

function traceId(): string {
  return `mock-${Math.random().toString(36).slice(2, 10)}`;
}

export function envelope<T>(data: T): ApiEnvelope<T> {
  return { code: 0, message: 'ok', data, traceId: traceId() };
}

export function overview(): OverviewStats {
  const enabled = mockDb.settings.enabledRoles.length;
  return {
    pending: 5,
    overdue: 2,
    totalTodos: 18,
    attendanceRate: 96.7,
    taskDoneRate: 78,
    ticketResponseHours: 6.4,
    studentCount: listStudents().length,
  };
}

export function handoverPreview(roleId: RoleId) {
  const mock = HANDOVER_MOCK[roleId] ?? { taskCount: 0, approvalCount: 0 };
  const memberCount = listStudents().filter((s) => s.roles.includes(roleId)).length;
  return {
    roleId,
    taskCount: mock.taskCount,
    approvalCount: mock.approvalCount,
    memberCount,
    moduleIds: [] as string[],
  };
}

export function listStudents(): Student[] {
  // 名册以本地导入结果为准，未导入时即为化名种子数据
  return useDataStore.getState().students;
}

export function updateEnabledRoles(roles: RoleId[]): RoleId[] {
  mockDb.settings.enabledRoles = roles;
  return roles;
}
