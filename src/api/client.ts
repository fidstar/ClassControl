import type { ApiEnvelope, ClassSettings, OverviewStats, RoleId, Student } from '@/types';
import { handoverPreview, listStudents, mockDb, overview, updateEnabledRoles } from './mockDb';

export const API_MODE = (import.meta.env.VITE_API_MODE as 'mock' | 'http') ?? 'mock';
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) ?? '/api/v1';

export class ApiError extends Error {
  code: number;
  traceId?: string;
  constructor(code: number, message: string, traceId?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.traceId = traceId;
  }
}

export const ERROR_TEXT: Record<number, string> = {
  40001: '参数校验失败',
  40101: '登录状态已失效',
  40301: '该岗位已停用',
  40302: '没有该操作权限',
  40303: '超出可见数据范围',
  40401: '资源不存在',
  40901: '存在重复数据',
  42901: '操作过于频繁',
  50001: '服务异常，请稍后重试',
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mockRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  await delay(180 + Math.random() * 220);

  if (method === 'GET' && path === '/settings/class') {
    return structuredClone(mockDb.settings) as unknown as T;
  }
  if (method === 'PUT' && path === '/settings/roles') {
    const roles = (body as { enabledRoles: RoleId[] }).enabledRoles;
    return updateEnabledRoles(roles) as unknown as T;
  }
  if (method === 'GET' && path === '/students') {
    return structuredClone(listStudents()) as unknown as T;
  }
  if (method === 'GET' && path === '/dashboard/overview') {
    return overview() as T;
  }
  const handover = path.match(/^\/settings\/roles\/([a-z]+)\/handover-preview$/);
  if (method === 'GET' && handover) {
    return structuredClone(handoverPreview(handover[1] as RoleId)) as unknown as T;
  }

  throw new ApiError(40401, ERROR_TEXT[40401]);
}

async function httpRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || payload.code !== 0) {
    throw new ApiError(payload.code, payload.message || ERROR_TEXT[payload.code] || '请求失败', payload.traceId);
  }
  return payload.data;
}

/**
 * 统一请求入口：组件层禁止直接写死数据，全部经由 services / hooks 调用这里。
 */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  return API_MODE === 'mock' ? mockRequest<T>(method, path, body) : httpRequest<T>(method, path, body);
}

export const api = {
  getClassSettings: () => request<ClassSettings>('GET', '/settings/class'),
  updateEnabledRoles: (enabledRoles: RoleId[]) =>
    request<RoleId[]>('PUT', '/settings/roles', { enabledRoles }),
  listStudents: () => request<Student[]>('GET', '/students'),
  overview: () => request<OverviewStats>('GET', '/dashboard/overview'),
  handoverPreview: (roleId: RoleId) =>
    request<{
      roleId: RoleId;
      taskCount: number;
      approvalCount: number;
      memberCount: number;
      moduleIds: string[];
    }>('GET', `/settings/roles/${roleId}/handover-preview`),
};
