import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuditLog, ClassInfo, RoleId } from '@/types';

const EMPTY_INFO: ClassInfo = { className: '', term: '', slogan: '', masterName: '', note: '' };

interface AppState {
  className: string;
  term: string;
  classInfo: ClassInfo;
  enabledRoles: RoleId[];
  currentRole: RoleId;
  auditLogs: AuditLog[];
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  /** 团支书发起工作流是否免班长审核 */
  workflowAutoApprove: boolean;

  setRole: (role: RoleId) => void;
  setClassInfo: (patch: Partial<ClassInfo>) => void;
  setEnabledRoles: (roles: RoleId[]) => void;
  pushAudit: (log: Omit<AuditLog, 'id' | 'at'>) => void;
  toggleSidebar: () => void;
  setMobileNav: (open: boolean) => void;
  setWorkflowAutoApprove: (next: boolean) => void;
}

function auditId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      className: '',
      term: '',
      classInfo: EMPTY_INFO,
      enabledRoles: [],
      // 缺省回落到最低权限角色，避免未恢复会话时被当成班长；真正角色由 sessionStore 同步
      currentRole: 'member',
      auditLogs: [],
      sidebarCollapsed: false,
      mobileNavOpen: false,
      workflowAutoApprove: false,

      setRole: (role) => set({ currentRole: role, mobileNavOpen: false }),

      setClassInfo: (patch) =>
        set((state) => ({
          classInfo: { ...state.classInfo, ...patch },
          className: patch.className ?? state.className,
          term: patch.term ?? state.term,
        })),

      setEnabledRoles: (roles) => set({ enabledRoles: roles }),

      pushAudit: (log) =>
        set((state) => ({
          auditLogs: [
            { ...log, id: auditId(), at: new Date().toISOString() },
            ...state.auditLogs,
          ].slice(0, 200),
        })),

      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileNav: (open) => set({ mobileNavOpen: open }),

      setWorkflowAutoApprove: (next) => {
        set({ workflowAutoApprove: next });
        get().pushAudit({
          actor: '班长',
          action: next ? '开启团支书工作流免审核' : '关闭团支书工作流免审核',
          target: '团支书',
          scope: '工作流',
          result: 'ok',
        });
      },
    }),
    {
      name: 'classcontrol.app.v3',
      version: 1,
      migrate: (state) => state as never,
      partialize: (state) => ({
        className: state.className,
        term: state.term,
        classInfo: state.classInfo,
        enabledRoles: state.enabledRoles,
        currentRole: state.currentRole,
        auditLogs: state.auditLogs,
        sidebarCollapsed: state.sidebarCollapsed,
        workflowAutoApprove: state.workflowAutoApprove,
      }),
    },
  ),
);
