import type { ModuleId, RoleId } from '@/types';

/**
 * 模块归属岗位：这些模块的"生死"绑定在岗位上。
 * 若归属岗位全部被关闭，模块整体下线（数据保留，班长可随时重新开启）。
 * v1.2：取消活动与报名 / 请假；点名与待办为常驻模块。
 */
export const MODULE_OWNERS: Partial<Record<ModuleId, RoleId[]>> = {
  grades: ['academic'],
  care: ['psych', 'welfare'],
  ledger: ['life'],
  dorm: ['life', 'dormhead', 'girls'],
  rollcall: ['life', 'dormhead', 'discipline'],
  announcements: ['monitor', 'secretary'],
  tickets: ['monitor'],
};

export function isModuleOffline(moduleId: ModuleId, enabledRoles: RoleId[]): boolean {
  const owners = MODULE_OWNERS[moduleId];
  if (!owners || owners.length === 0) return false;
  return !owners.some((role) => enabledRoles.includes(role));
}

/** 该模块由哪些岗位驱动（用于设置页说明） */
export function moduleOwners(moduleId: ModuleId): RoleId[] {
  return MODULE_OWNERS[moduleId] ?? [];
}
