import type { RoleId } from '@/types';

/** 服务端错误：code 与后端保持一致，便于页面分支处理 */
export class ServerError extends Error {
  code: string;
  status: number;
  /** 冲突时携带服务端当前数据（用于合并重试） */
  payload: unknown;

  constructor(code: string, message: string, status: number, payload?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.payload = payload;
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const body = (payload ?? {}) as { code?: string; message?: string };
    throw new ServerError(body.code ?? `HTTP_${response.status}`, body.message ?? '请求失败', response.status, payload);
  }
  return payload as T;
}

export interface LoginResult {
  token: string;
  roleId: RoleId;
  classId: string;
  className: string;
  term: string;
  enabledRoles: RoleId[];
  storageReady: boolean;
  /** 首次绑定/重置密码时返回，只展示一次 */
  recoveryCode?: string;
}

/** 岗位尚未绑定：口令只能换取一次性的密码设置凭证 */
export interface BindRequired {
  needBind: true;
  bindTicket: string;
  roleId: RoleId;
  className: string;
  term: string;
}

export type LoginResponse = LoginResult | BindRequired;

export interface ServerClass {
  id: string;
  name: string;
  term: string;
  enabledRoles: RoleId[];
  prefix?: string;
  roleCodes?: Partial<Record<RoleId, string>>;
  /** 已绑定账号（已自设密码）的岗位，绑定后班长不能改口令 */
  boundRoles?: RoleId[];
  myCodeSuffix?: string;
  storage: {
    configured: boolean;
    owner?: string;
    repo?: string;
    branch?: string;
    path?: string;
  };
}

export interface StorageInput {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
}

export interface RemoteState {
  revision: number;
  updatedAt: string | null;
  data: unknown | null;
}

export interface PutStateResult {
  revision: number;
  updatedAt: string;
  data?: unknown;
}

export interface AiChatPayload {
  provider: string;
  baseUrl?: string;
  model: string;
  apiKey: string;
  thinking?: 'off' | 'low' | 'medium' | 'high';
  system?: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
}

export const serverApi = {
  createClass: (className: string, term: string) =>
    request<{
      classId: string;
      className: string;
      term: string;
      monitorCode: string;
      classNameCode: string;
      roleCodes: Partial<Record<RoleId, string>>;
      bindTicket: string;
    }>('/class/create', { method: 'POST', body: JSON.stringify({ className, term }) }),

  login: (code: string, password?: string) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(password ? { code, password } : { code }),
    }),

  /** 首次绑定岗位：用一次性凭证设置密码 */
  bindRole: (ticket: string, password: string) =>
    request<LoginResult>('/auth/bind', { method: 'POST', body: JSON.stringify({ ticket, password }) }),

  /** 忘记密码：口令 + 恢复码重设 */
  recoverPassword: (code: string, recoveryCode: string, password: string) =>
    request<LoginResult>('/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ code, recoveryCode, password }),
    }),

  /** 匿名评价：不带任何身份信息，只带班级 id */
  submitTicket: (classId: string, payload: { target: string; category: string; content: string }) =>
    request<{ ok: boolean }>('/tickets', { method: 'POST', body: JSON.stringify({ classId, ...payload }) }),

  getClass: (token: string) => request<{ class: ServerClass }>('/class', {}, token),

  patchClass: (
    token: string,
    patch: {
      className?: string;
      term?: string;
      enabledRoles?: RoleId[];
      rotateRole?: RoleId;
      unbindRole?: RoleId;
      rotatePrefix?: boolean;
    },
  ) => request<{ class: ServerClass }>('/class', { method: 'PATCH', body: JSON.stringify(patch) }, token),

  getState: (token: string) => request<RemoteState>('/state', {}, token),

  putState: (token: string, revision: number, data: unknown, changed: string[] = []) =>
    request<PutStateResult>(
      '/state',
      { method: 'PUT', body: JSON.stringify({ revision, data, changed }) },
      token,
    ),

  testStorage: (token: string, input: StorageInput) =>
    request<{ ok: boolean; message: string }>(
      '/storage/test',
      { method: 'POST', body: JSON.stringify(input) },
      token,
    ),

  saveStorage: (token: string, input: StorageInput) =>
    request<{ class: ServerClass }>('/storage', { method: 'PUT', body: JSON.stringify(input) }, token),

  clearStorage: (token: string) => request<{ class: ServerClass }>('/storage', { method: 'DELETE' }, token),

  aiChat: (token: string, payload: AiChatPayload) =>
    request<{ text: string }>('/ai/chat', { method: 'POST', body: JSON.stringify(payload) }, token),
};
