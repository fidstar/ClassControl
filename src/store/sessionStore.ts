import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverApi } from '@/api/server';
import type { BindRequired, LoginResponse, LoginResult, ServerClass } from '@/api/server';
import { useAppStore } from '@/store/appStore';
import type { RoleId } from '@/types';

interface SessionState {
  token: string | null;
  classId: string | null;
  roleId: RoleId | null;
  className: string;
  term: string;
  enabledRoles: RoleId[];
  storageReady: boolean;
  /** 班长可见：班级前缀 + 各岗位口令 */
  prefix: string | null;
  roleCodes: Partial<Record<RoleId, string>> | null;
  /** 已绑定账号、已自设密码的岗位 */
  boundRoles: RoleId[];

  login: (code: string, password?: string) => Promise<LoginResponse>;
  /** 首次绑定岗位：设置密码后直接建立会话 */
  bindRole: (ticket: string, password: string) => Promise<LoginResult>;
  recoverPassword: (code: string, recoveryCode: string, password: string) => Promise<LoginResult>;
  createClass: (
    className: string,
    term: string,
  ) => Promise<{ monitorCode: string; bindTicket: string; prefix: string; roleCodes: Partial<Record<RoleId, string>> }>;
  refreshClass: () => Promise<ServerClass | null>;
  patchClass: (patch: Parameters<typeof serverApi.patchClass>[1]) => Promise<ServerClass>;
  setStorageReady: (ready: boolean) => void;
  logout: () => void;
}

function applyIdentity(result: LoginResult): void {
  useAppStore.setState({
    currentRole: result.roleId,
    className: result.className,
    term: result.term,
    enabledRoles: result.enabledRoles,
    classInfo: {
      className: result.className,
      term: result.term,
      slogan: '',
      masterName: '',
      note: '',
    },
  });
}

function applyClass(serverClass: ServerClass): void {
  useAppStore.setState((state) => ({
    className: serverClass.name,
    term: serverClass.term,
    enabledRoles: serverClass.enabledRoles,
    classInfo: { ...state.classInfo, className: serverClass.name, term: serverClass.term },
  }));
}

function sessionFields(result: LoginResult): Partial<SessionState> {
  return {
    token: result.token,
    classId: result.classId,
    roleId: result.roleId,
    className: result.className,
    term: result.term,
    enabledRoles: result.enabledRoles,
    storageReady: result.storageReady,
  };
}

export function isNeedBind(value: LoginResponse): value is BindRequired {
  return 'needBind' in value;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      token: null,
      classId: null,
      roleId: null,
      className: '',
      term: '',
      enabledRoles: [],
      storageReady: false,
      prefix: null,
      roleCodes: null,
      boundRoles: [],

      login: async (code, password) => {
        const result = await serverApi.login(code, password);
        // 未绑定岗位：先让用户设置密码，此时还没有会话
        if (isNeedBind(result)) return result;
        set({ ...sessionFields(result), prefix: null, roleCodes: null });
        applyIdentity(result);
        return result;
      },

      bindRole: async (ticket, password) => {
        const result = await serverApi.bindRole(ticket, password);
        set({ ...sessionFields(result), prefix: null, roleCodes: null });
        applyIdentity(result);
        return result;
      },

      recoverPassword: async (code, recoveryCode, password) => {
        const result = await serverApi.recoverPassword(code, recoveryCode, password);
        set({ ...sessionFields(result), prefix: null, roleCodes: null });
        applyIdentity(result);
        return result;
      },

      createClass: async (className, term) => {
        const created = await serverApi.createClass(className, term);
        // 创建后不自动进入：班长必须先给班长岗位设置密码
        set({ prefix: created.classNameCode, roleCodes: created.roleCodes, boundRoles: [] });
        return {
          monitorCode: created.monitorCode,
          bindTicket: created.bindTicket,
          prefix: created.classNameCode,
          roleCodes: created.roleCodes,
        };
      },

      refreshClass: async () => {
        const token = get().token;
        if (!token) return null;
        const { class: serverClass } = await serverApi.getClass(token);
        set({
          className: serverClass.name,
          term: serverClass.term,
          enabledRoles: serverClass.enabledRoles,
          storageReady: serverClass.storage.configured,
          prefix: serverClass.prefix ?? null,
          roleCodes: serverClass.roleCodes ?? null,
          boundRoles: serverClass.boundRoles ?? [],
        });
        applyClass(serverClass);
        return serverClass;
      },

      patchClass: async (patch) => {
        const token = get().token;
        if (!token) throw new Error('请先登录');
        const { class: serverClass } = await serverApi.patchClass(token, patch);
        set({
          className: serverClass.name,
          term: serverClass.term,
          enabledRoles: serverClass.enabledRoles,
          storageReady: serverClass.storage.configured,
          prefix: serverClass.prefix ?? null,
          roleCodes: serverClass.roleCodes ?? null,
          boundRoles: serverClass.boundRoles ?? [],
        });
        applyClass(serverClass);
        return serverClass;
      },

      setStorageReady: (ready) => set({ storageReady: ready }),

      logout: () => {
        set({
          token: null,
          classId: null,
          roleId: null,
          className: '',
          term: '',
          enabledRoles: [],
          storageReady: false,
          prefix: null,
          roleCodes: null,
          boundRoles: [],
        });
      },
    }),
    {
      name: 'classcontrol.session.v1',
      version: 2,
      migrate: (state) => state as never,
    },
  ),
);

/** 当前身份是否具备某个岗位的操作资格（岗位被停用时即时失效） */
export function useActiveRole(): RoleId | null {
  return useSessionStore((s) => s.roleId);
}
