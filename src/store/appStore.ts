import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuditLog, ClassInfo, RoleCode, RoleId } from '@/types';
import { DEFAULT_ENABLED_ROLES, ROLE_MAP, ROLES } from '@/core/roles';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function randomCode(len = 5): string {
  let out = '';
  for (let i = 0; i < len; i += 1) out += LETTERS[Math.floor(Math.random() * 26)];
  return out;
}

function initialCodes(): RoleCode {
  const roleCodes: Partial<Record<RoleId, string>> = {};
  ROLES.forEach((role) => {
    roleCodes[role.id] = randomCode(5);
  });
  return { prefix: 'CLASS', roleCodes, updatedAt: new Date().toISOString(), boundRole: null };
}

interface AppState {
  className: string;
  term: string;
  classInfo: ClassInfo;
  codes: RoleCode;
  enabledRoles: RoleId[];
  currentRole: RoleId;
  auditLogs: AuditLog[];
  switchNotice: RoleId | null;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  /** 团支书发起工作流是否免班长审核 */
  workflowAutoApprove: boolean;

  initSettings: (payload: { className: string; term: string; enabledRoles: RoleId[] }) => void;
  setRole: (role: RoleId) => void;
  dismissSwitchNotice: () => void;
  setEnabledRoles: (roles: RoleId[]) => void;
  pushAudit: (log: Omit<AuditLog, 'id' | 'at'>) => void;
  toggleSidebar: () => void;
  setMobileNav: (open: boolean) => void;
  resetRoles: () => void;

  setClassInfo: (patch: Partial<ClassInfo>) => void;
  setWorkflowAutoApprove: (next: boolean) => void;
  bindRole: (roleId: RoleId) => void;
  unbindRole: (roleId: RoleId) => void;
  regenerateRoleCode: (roleId: RoleId) => string;
  regeneratePrefix: () => string;
}

function auditId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      className: '示例班级 2602',
      term: '2026-2027 学年 第一学期',
      classInfo: {
        className: '示例班级 2602',
        term: '2026-2027 学年 第一学期',
        slogan: '一起把班级经营好',
        masterName: '班主任（示例）',
        note: '本班工作台用于班委协作与班级事务留痕。',
      },
      codes: initialCodes(),
      enabledRoles: [...DEFAULT_ENABLED_ROLES],
      currentRole: 'monitor',
      auditLogs: [],
      switchNotice: null,
      sidebarCollapsed: false,
      mobileNavOpen: false,
      workflowAutoApprove: false,

      initSettings: ({ className, term, enabledRoles }) =>
        set((state) => ({
          className,
          term,
          // 已持久化的开关优先，避免刷新后被服务端默认值覆盖
          enabledRoles: state.enabledRoles.length ? state.enabledRoles : enabledRoles,
        })),

      setRole: (role) => {
        set({ currentRole: role, switchNotice: role, mobileNavOpen: false });
        get().pushAudit({
          actor: '演示账号',
          action: '切换角色视角',
          target: ROLE_MAP[role]?.name ?? '普通同学',
          scope: '演示模式',
          result: 'ok',
        });
      },

      dismissSwitchNotice: () => set({ switchNotice: null }),

      setEnabledRoles: (roles) => set({ enabledRoles: roles }),

      pushAudit: (log) =>
        set((state) => ({
          auditLogs: [
            { ...log, id: auditId(), at: new Date().toISOString() },
            ...state.auditLogs,
          ].slice(0, 100),
        })),

      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileNav: (open) => set({ mobileNavOpen: open }),

      resetRoles: () => {
        set({ enabledRoles: [...DEFAULT_ENABLED_ROLES] });
        get().pushAudit({
          actor: '演示账号',
          action: '一键应用名册推荐配置',
          target: `${DEFAULT_ENABLED_ROLES.length} 个岗位`,
          scope: '全班',
          result: 'ok',
        });
      },

      setClassInfo: (patch) =>
        set((state) => ({
          classInfo: { ...state.classInfo, ...patch },
          className: patch.className ?? state.className,
          term: patch.term ?? state.term,
        })),

      setWorkflowAutoApprove: (next) => {
        set({ workflowAutoApprove: next });
        get().pushAudit({
          actor: '演示账号',
          action: next ? '开启团支书工作流免审核' : '关闭团支书工作流免审核',
          target: '团支书',
          scope: '工作流',
          result: 'ok',
        });
      },

      bindRole: (roleId) => {
        set((state) => ({ codes: { ...state.codes, boundRole: roleId }, currentRole: roleId }));
        get().pushAudit({
          actor: '新用户',
          action: '凭口令绑定岗位',
          target: ROLE_MAP[roleId]?.name ?? '普通同学',
          scope: '口令校验',
          result: 'ok',
        });
      },

      unbindRole: (roleId) => {
        const next = randomCode(5);
        set((state) => ({
          codes: {
            ...state.codes,
            roleCodes: { ...state.codes.roleCodes, [roleId]: next },
            boundRole: state.codes.boundRole === roleId ? null : state.codes.boundRole,
            updatedAt: new Date().toISOString(),
          },
        }));
        get().pushAudit({
          actor: '演示账号',
          action: '解绑岗位并重置口令',
          target: ROLE_MAP[roleId]?.name ?? roleId,
          scope: '全班',
          result: 'ok',
        });
      },

      regenerateRoleCode: (roleId) => {
        const next = randomCode(5);
        set((state) => ({
          codes: {
            ...state.codes,
            roleCodes: { ...state.codes.roleCodes, [roleId]: next },
            updatedAt: new Date().toISOString(),
          },
        }));
        get().pushAudit({
          actor: '演示账号',
          action: '重置岗位口令',
          target: ROLE_MAP[roleId]?.name ?? roleId,
          scope: '口令',
          result: 'ok',
        });
        return next;
      },

      regeneratePrefix: () => {
        const next = randomCode(5);
        set((state) => ({
          codes: { ...state.codes, prefix: next, updatedAt: new Date().toISOString() },
        }));
        get().pushAudit({
          actor: '演示账号',
          action: '重置班级前缀口令',
          target: `${next}-*****`,
          scope: '全部岗位',
          result: 'ok',
        });
        return next;
      },
    }),
    {
      name: 'classcontrol.app.v2',
      partialize: (state) => ({
        className: state.className,
        term: state.term,
        classInfo: state.classInfo,
        codes: state.codes,
        enabledRoles: state.enabledRoles,
        currentRole: state.currentRole,
        auditLogs: state.auditLogs,
        sidebarCollapsed: state.sidebarCollapsed,
        workflowAutoApprove: state.workflowAutoApprove,
      }),
    },
  ),
);
