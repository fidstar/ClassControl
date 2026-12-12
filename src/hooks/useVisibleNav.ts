import { useMemo } from 'react';
import type { NavGroup } from '@/core/nav';
import { NAV_GROUPS } from '@/core/nav';
import { canView } from '@/core/permissions';
import { isModuleOffline } from '@/core/moduleState';
import { useAppStore } from '@/store/appStore';

export function useVisibleNav(): NavGroup[] {
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);

  return useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !isModuleOffline(item.module, enabledRoles) && canView(item.module, currentRole),
        ),
      })).filter((group) => group.items.length > 0),
    [currentRole, enabledRoles],
  );
}

/** 当前身份可见的模块数量与范围说明 */
export function useScopeSummary(): { count: number; label: string } {
  const currentRole = useAppStore((s) => s.currentRole);
  const nav = useVisibleNav();
  const count = nav.reduce((sum, group) => sum + group.items.length, 0);
  const label =
    currentRole === 'member'
      ? '仅本人相关数据'
      : currentRole === 'dormhead'
        ? '本寝室范围'
        : currentRole === 'monitor'
          ? '全班 · 全部模块'
          : '全班 · 岗位相关';
  return { count, label };
}
