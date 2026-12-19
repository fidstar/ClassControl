import type { Action, ModuleId, Permission, RoleId } from '@/types';

type Row = Partial<Record<RoleId, Permission>>;

/**
 * 模块访问矩阵（对应需求文档 v1.2 第 3.5 节）
 * 未列出的组合一律视为 none。
 *
 * 关键规则：
 * - 公告：仅班长、团支书可编辑，其余只读
 * - 工作流：仅班长、团支书可搭建，团支书提交需班长审核
 * - 档案：班长/团支书只读全部，各岗位只能编辑本岗位字段
 * - 班费/宿舍：生活委员编辑，其余只读
 * - 匿名评价：全员可提交（scope），仅班长处理
 * - 审计：仅班长
 */
export const MATRIX: Record<ModuleId, Row> = {
  dashboard: {
    monitor: 'scope',
    secretary: 'scope',
    academic: 'scope',
    psych: 'scope',
    welfare: 'scope',
    life: 'scope',
    artsport: 'scope',
    sports: 'scope',
    publicity: 'scope',
    organize: 'scope',
    girls: 'scope',
    dormhead: 'scope',
    member: 'scope',
  },
  ai: {
    monitor: 'full',
    secretary: 'manage',
    academic: 'manage',
    psych: 'manage',
    welfare: 'manage',
    life: 'manage',
    artsport: 'manage',
    sports: 'manage',
    publicity: 'manage',
    organize: 'manage',
    girls: 'manage',
    dormhead: 'manage',
  },
  todos: {
    monitor: 'full',
    secretary: 'manage',
    academic: 'manage',
    psych: 'manage',
    welfare: 'manage',
    life: 'manage',
    artsport: 'manage',
    sports: 'manage',
    publicity: 'manage',
    organize: 'manage',
    girls: 'manage',
    dormhead: 'manage',
    member: 'scope',
  },
  students: {
    monitor: 'full',
    secretary: 'read',
    academic: 'read',
    psych: 'scope',
    welfare: 'scope',
    life: 'scope',
    artsport: 'read',
    sports: 'read',
    publicity: 'read',
    organize: 'read',
    girls: 'read',
    dormhead: 'scope',
    member: 'scope',
  },
  profiles: {
    monitor: 'read',
    secretary: 'read',
    academic: 'edit',
    psych: 'edit',
    welfare: 'edit',
    life: 'edit',
    artsport: 'edit',
    sports: 'edit',
    publicity: 'edit',
    organize: 'edit',
    girls: 'edit',
    dormhead: 'scope',
    member: 'scope',
  },
  rollcall: {
    monitor: 'full',
    secretary: 'full',
    academic: 'read',
    psych: 'read',
    welfare: 'read',
    life: 'full',
    artsport: 'read',
    sports: 'read',
    publicity: 'read',
    organize: 'read',
    girls: 'scope',
    dormhead: 'scope',
    member: 'scope',
  },
  announcements: {
    monitor: 'full',
    secretary: 'full',
    academic: 'read',
    psych: 'read',
    welfare: 'read',
    life: 'read',
    artsport: 'read',
    sports: 'read',
    publicity: 'read',
    organize: 'read',
    girls: 'read',
    dormhead: 'read',
    member: 'read',
  },
  tasks: {
    monitor: 'full',
    secretary: 'full',
    academic: 'manage',
    psych: 'manage',
    welfare: 'manage',
    life: 'manage',
    artsport: 'manage',
    sports: 'manage',
    publicity: 'manage',
    organize: 'manage',
    girls: 'manage',
    dormhead: 'scope',
    member: 'scope',
  },
  workflow: {
    monitor: 'full',
    secretary: 'manage',
    academic: 'scope',
    psych: 'scope',
    welfare: 'scope',
    life: 'scope',
    artsport: 'scope',
    sports: 'scope',
    publicity: 'scope',
    organize: 'scope',
    girls: 'scope',
    dormhead: 'scope',
    member: 'scope',
  },
  grades: {
    monitor: 'read',
    secretary: 'read',
    academic: 'full',
    member: 'scope',
  },
  care: {
    monitor: 'read',
    secretary: 'read',
    psych: 'full',
    welfare: 'full',
    girls: 'scope',
  },
  tickets: {
    monitor: 'full',
    secretary: 'scope',
    academic: 'scope',
    psych: 'scope',
    welfare: 'scope',
    life: 'scope',
    artsport: 'scope',
    sports: 'scope',
    publicity: 'scope',
    organize: 'scope',
    girls: 'scope',
    dormhead: 'scope',
    member: 'scope',
  },
  ledger: {
    monitor: 'read',
    secretary: 'read',
    life: 'full',
    member: 'scope',
  },
  dorm: {
    monitor: 'read',
    secretary: 'read',
    life: 'full',
    girls: 'read',
    dormhead: 'manage',
    member: 'scope',
  },
  insights: {
    monitor: 'full',
    secretary: 'full',
    academic: 'read',
    psych: 'read',
    welfare: 'read',
    life: 'read',
    artsport: 'read',
    sports: 'read',
    publicity: 'read',
    organize: 'read',
    girls: 'read',
    dormhead: 'scope',
  },
  settings: {
    monitor: 'full',
  },
  theme: {
    monitor: 'full',
    secretary: 'full',
    academic: 'full',
    psych: 'full',
    welfare: 'full',
    life: 'full',
    artsport: 'full',
    sports: 'full',
    publicity: 'full',
    organize: 'full',
    girls: 'full',
    dormhead: 'full',
    member: 'full',
  },
  audit: {
    monitor: 'read',
  },
};

export function permissionOf(moduleId: ModuleId, roleId: RoleId): Permission {
  return MATRIX[moduleId]?.[roleId] ?? 'none';
}

/** 能否看到该模块入口 */
export function canView(moduleId: ModuleId, roleId: RoleId): boolean {
  return permissionOf(moduleId, roleId) !== 'none';
}

/** 能否新建 / 修改 */
export function canEdit(moduleId: ModuleId, roleId: RoleId): boolean {
  const p = permissionOf(moduleId, roleId);
  return p === 'full' || p === 'manage' || p === 'edit';
}

/** 能否删除 / 导出 */
export function canDelete(moduleId: ModuleId, roleId: RoleId): boolean {
  return permissionOf(moduleId, roleId) === 'full';
}

export function canApprove(moduleId: ModuleId, roleId: RoleId): boolean {
  const p = permissionOf(moduleId, roleId);
  return p === 'full' || p === 'manage';
}

/** 统一动作判定 */
export function can(moduleId: ModuleId, roleId: RoleId, action: Action): boolean {
  const p = permissionOf(moduleId, roleId);
  if (p === 'none') return false;
  switch (action) {
    case 'view':
      return true;
    case 'create':
    case 'update':
      return p === 'full' || p === 'manage' || p === 'edit';
    case 'delete':
    case 'export':
      return p === 'full';
    case 'approve':
      return p === 'full' || p === 'manage';
    case 'configure':
      return p === 'full';
    default:
      return false;
  }
}

export const PERMISSION_LABEL: Record<Permission, string> = {
  full: '全权',
  manage: '管理',
  read: '只读',
  scope: '受限范围',
  edit: '可编辑字段',
  none: '无权限',
};

export const PERMISSION_TONE: Record<Permission, string> = {
  full: 'chip-ok',
  manage: 'chip',
  read: 'chip-muted',
  scope: 'chip-warn',
  edit: 'chip-muted',
  none: 'chip-muted',
};
