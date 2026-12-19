import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverApi } from '@/api/server';
import type { LoginResult, ServerClass } from '@/api/server';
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

  login: (code: string) => Promise<LoginResult>;
  createClass: (className: string, term: string) => Promise<string>;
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

/** 退出登录时清空 appStore 里的身份相关字段，避免沿用上次会话的角色与班级信息 */
function resetAppIdentity(): void {
  useAppStore.setState({
    currentRole: 'member',
    className: '',
    term: '',
    enabledRoles: [],
    classInfo: { className: '', term: '', slogan: '', masterName: '', note: '' },
  });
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

      login: async (code) => {
        const result = await serverApi.login(code);
        set({
          token: result.token,
          classId: result.classId,
          roleId: result.roleId,
          className: result.className,
          term: result.term,
          enabledRoles: result.enabledRoles,
          storageReady: result.storageReady,
          prefix: null,
          roleCodes: null,
        });
        applyIdentity(result);
        return result;
      },

      createClass: async (className, term) => {
        const created = await serverApi.createClass(className, term);
        const result = await serverApi.login(created.monitorCode);
        set({
          token: result.token,
          classId: result.classId,
          roleId: result.roleId,
          className: result.className,
          term: result.term,
          enabledRoles: result.enabledRoles,
          storageReady: result.storageReady,
          prefix: created.classNameCode,
          roleCodes: created.roleCodes,
        });
        applyIdentity(result);
        return created.monitorCode;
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
        });
        resetAppIdentity();
      },
    }),
    {
      name: 'classcontrol.session.v1',
      version: 1,
      migrate: (state) => state as never,
      // 每次应用启动（含刷新）都从权威 session 恢复 currentRole：
      // 否则 appStore 会沿用 classcontrol.app.v3 里陈旧或默认的 'monitor'，导致非班长越权
      onRehydrateStorage: () => (state) => {
        useAppStore.setState({ currentRole: state?.roleId ?? 'member' });
      },
    },
  ),
);

/** 当前身份是否具备某个岗位的操作资格（岗位被停用时即时失效） */
export function useActiveRole(): RoleId | null {
  return useSessionStore((s) => s.roleId);
}
