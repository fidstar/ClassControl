import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { canView } from '@/core/permissions';
import { isModuleOffline } from '@/core/moduleState';
import { useAppStore } from '@/store/appStore';
import type { ModuleId } from '@/types';
import { Forbidden } from '@/pages/Forbidden';

/** 路由守卫：岗位停用（40301）与权限不足一律进入 403 页 */
export function ModuleGate({ module, children }: { module: ModuleId; children: ReactNode }) {
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const setRole = useAppStore((s) => s.setRole);
  const location = useLocation();

  const roleDisabled = currentRole !== 'member' && !enabledRoles.includes(currentRole);

  useEffect(() => {
    if (roleDisabled) setRole('monitor');
  }, [roleDisabled, setRole]);

  if (roleDisabled) return null;
  if (isModuleOffline(module, enabledRoles) || !canView(module, currentRole)) {
    return <Forbidden path={location.pathname} />;
  }
  return <>{children}</>;
}
