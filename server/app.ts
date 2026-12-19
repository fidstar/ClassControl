import { readGiteeFile, testGitee, writeGiteeFile } from './gitee';
import { DEFAULT_ENABLED_ROLES, ROLE_IDS } from './roles';
import { openSecret, sealSecret } from './secrets';
import { codeFingerprint, sessionExpiry, signSession, verifySession } from './session';
import { CLASS_KEY, PREFIX_KEY } from './types';
import type { ClassRecord, GiteeConfig, Registry } from './types';

export interface Deps {
  registry: Registry;
  env: Record<string, string | undefined>;
  /** 仅本地开发可用：把班级数据落到 .data 目录，方便没有 Gitee 令牌时联调 */
  localStore?: {
    read: (name: string) => Promise<string | null>;
    write: (name: string, content: string) => Promise<void>;
  };
}

function isLocalStorage(config: GiteeConfig, deps: Deps): boolean {
  return config.owner === 'local' && Boolean(deps.localStore);
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DEFAULT_PATH = 'classcontrol/data.json';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function fail(code: string, message: string, status = 400): Response {
  return json({ code, message }, status);
}

function randomLetters(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  bytes.forEach((byte) => {
    out += LETTERS[byte % LETTERS.length];
  });
  return out;
}

async function readBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

async function loadClass(registry: Registry, id: string): Promise<ClassRecord | null> {
  const raw = await registry.get(CLASS_KEY(id));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ClassRecord;
  } catch {
    return null;
  }
}

async function saveClass(registry: Registry, record: ClassRecord, previousPrefix?: string): Promise<void> {
  record.updatedAt = new Date().toISOString();
  await registry.set(CLASS_KEY(record.id), JSON.stringify(record));
  if (previousPrefix && previousPrefix !== record.prefix) {
    await registry.del(PREFIX_KEY(previousPrefix));
  }
  await registry.set(PREFIX_KEY(record.prefix), record.id);
}

function publicClass(record: ClassRecord, withCodes: boolean, roleId: string) {
  return {
    id: record.id,
    name: record.name,
    term: record.term,
    enabledRoles: record.enabledRoles,
    ...(withCodes ? { roleCodes: record.roleCodes, prefix: record.prefix } : {}),
    ...(withCodes ? {} : { myCodeSuffix: record.roleCodes[roleId] ?? '' }),
    storage: record.storage
      ? {
          configured: true,
          owner: record.storage.owner,
          repo: record.storage.repo,
          branch: record.storage.branch,
          path: record.storage.path,
        }
      : { configured: false },
  };
}

async function authenticate(
  request: Request,
  deps: Deps,
): Promise<{ record: ClassRecord; roleId: string } | Response> {
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail('UNAUTHORIZED', '请先登录', 401);
  const payload = await verifySession(token, sessionSecret(deps));
  if (!payload) return fail('UNAUTHORIZED', '登录已过期，请重新输入口令', 401);
  const record = await loadClass(deps.registry, payload.classId);
  if (!record) return fail('NOT_FOUND', '班级不存在或已被删除', 404);
  // 会话必须带着签发时的口令指纹；口令被重置后旧会话立即作废
  if (!payload.sig) return fail('UNAUTHORIZED', '登录已过期，请重新输入口令', 401);
  const expected = await codeFingerprint(record.id, payload.roleId, record.roleCodes[payload.roleId] ?? '');
  if (expected !== payload.sig) {
    return fail('UNAUTHORIZED', '岗位口令已更新，请重新输入口令', 401);
  }
  if (payload.roleId !== 'monitor' && !record.enabledRoles.includes(payload.roleId)) {
    return fail('ROLE_DISABLED', '该岗位已被停用，请联系班长', 403);
  }
  return { record, roleId: payload.roleId };
}

function sessionSecret(deps: Deps): string {
  const secret = deps.env.SESSION_SECRET;
  if (secret) return secret;
  // 本地开发由 Vite 插件注入 localStore；生产必须配置 SESSION_SECRET
  if (deps.localStore) return 'classcontrol-local-dev-secret';
  throw new Error('服务端缺少 SESSION_SECRET，请在部署环境中配置');
}

async function storageOf(record: ClassRecord, deps: Deps): Promise<GiteeConfig | null> {
  if (!record.storage) return null;
  try {
    const token = await openSecret(record.storage.token, sessionSecret(deps));
    return { ...record.storage, token };
  } catch {
    throw new Error('存储令牌无法解密（SESSION_SECRET 可能已更换），请班长重新填写 Gitee 令牌');
  }
}

function hasControlOrSpace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || /\s/.test(value[index])) return true;
  }
  return false;
}

function sanitizeStorage(body: Partial<GiteeConfig> | null): GiteeConfig | { error: string } {
  if (!body) return { error: '配置不能为空' };
  const owner = String(body.owner ?? '').trim();
  const repo = String(body.repo ?? '').trim();
  const branch = String(body.branch ?? 'master').trim() || 'master';
  const token = String(body.token ?? '').trim();
  const path = String(body.path ?? DEFAULT_PATH).trim() || DEFAULT_PATH;
  if (!owner || !repo) return { error: '请填写仓库拥有者与仓库名' };
  if (!token) return { error: '请填写 Gitee 私人令牌' };
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return { error: '仓库拥有者或仓库名不合法' };
  if (owner.length > 64 || repo.length > 100) return { error: '仓库拥有者或仓库名过长' };
  if (branch.length > 100 || hasControlOrSpace(branch)) return { error: '分支名称不合法' };
  if (path.length > 200 || hasControlOrSpace(path) || path.includes('\\')) return { error: '数据文件路径不合法' };
  if (path.startsWith('/') || path.includes('..')) return { error: '数据文件路径不合法' };
  if (token.length > 400) return { error: '令牌过长' };
  return { owner, repo, branch, path, token };
}

/** 允许按模块合并的快照路径：客户端只上报自己改过的部分 */
const SYNC_PATHS = new Set([
  'classInfo',
  'workflowAutoApprove',
  'auditLogs',
  'data.students',
  'data.todos',
  'data.workflows',
  'data.inspections',
  'data.inspectionDocs',
  'data.profileEntries',
  'data.tickets',
  'data.ledger',
  'data.rollcalls',
  'announcements',
  'tasks',
  'grades',
  'aiPrompts',
]);

/** 按模块把本次改动贴到云端快照上，未改动的模块保留其他人写入的版本 */
function mergeSnapshot(remote: unknown, incoming: unknown, changed: string[]): unknown {
  if (!remote || typeof remote !== 'object') return incoming;
  const paths = changed.filter((path) => SYNC_PATHS.has(path));
  if (!paths.length) return incoming;

  const merged = JSON.parse(JSON.stringify(remote)) as Record<string, unknown>;
  paths.forEach((path) => {
    const segments = path.split('.');
    let source: unknown = incoming;
    let target: Record<string, unknown> = merged;
    for (let index = 0; index < segments.length - 1; index += 1) {
      const segment = segments[index];
      if (!source || typeof source !== 'object') return;
      source = (source as Record<string, unknown>)[segment];
      const nextTarget = target[segment];
      if (!nextTarget || typeof nextTarget !== 'object') target[segment] = {};
      target = target[segment] as Record<string, unknown>;
    }
    const leaf = segments[segments.length - 1];
    if (source && typeof source === 'object' && Object.prototype.hasOwnProperty.call(source, leaf)) {
      target[leaf] = (source as Record<string, unknown>)[leaf];
    }
  });
  return merged;
}

export async function handleApi(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '').replace(/\/$/, '') || '/';
  const method = request.method.toUpperCase();

  try {
    if (path === '/health' && method === 'GET') {
      return json({ ok: true, time: new Date().toISOString() });
    }

    /* ---------------- 班级注册 ---------------- */

    if (path === '/class/create' && method === 'POST') {
      const body = await readBody<{ className?: string; term?: string }>(request);
      const className = String(body?.className ?? '').trim();
      if (!className) return fail('BAD_REQUEST', '请填写班级名称');
      if (className.length > 40) return fail('BAD_REQUEST', '班级名称过长');

      let prefix = randomLetters(5);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const exists = await deps.registry.get(PREFIX_KEY(prefix));
        if (!exists) break;
        prefix = randomLetters(5);
      }

      const roleCodes: Record<string, string> = {};
      ROLE_IDS.forEach((role) => {
        roleCodes[role] = randomLetters(5);
      });

      const record: ClassRecord = {
        id: `C${randomLetters(6)}`,
        name: className,
        term: String(body?.term ?? '').trim() || '本学期',
        prefix,
        roleCodes,
        enabledRoles: [...DEFAULT_ENABLED_ROLES],
        storage: null,
        revision: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveClass(deps.registry, record);

      return json({
        classId: record.id,
        className: record.name,
        term: record.term,
        monitorCode: `${prefix}${roleCodes.monitor}`,
        classNameCode: prefix,
        roleCodes,
      });
    }

    if (path === '/auth/login' && method === 'POST') {
      const body = await readBody<{ code?: string }>(request);
      const code = String(body?.code ?? '')
        .toUpperCase()
        .replace(/[^A-Z]/g, '');
      if (code.length !== 10) return fail('BAD_REQUEST', '请输入完整的 10 位口令');
      const prefix = code.slice(0, 5);
      const suffix = code.slice(5);
      const classId = await deps.registry.get(PREFIX_KEY(prefix));
      if (!classId) return fail('NOT_FOUND', '未找到对应班级，请核对班级前缀', 404);
      const record = await loadClass(deps.registry, classId);
      if (!record) return fail('NOT_FOUND', '未找到对应班级，请核对班级前缀', 404);
      const roleId = Object.keys(record.roleCodes).find((role) => record.roleCodes[role] === suffix);
      if (!roleId) return fail('UNAUTHORIZED', '岗位口令不正确，请向班长确认', 401);
      if (roleId !== 'monitor' && !record.enabledRoles.includes(roleId)) {
        return fail('ROLE_DISABLED', '该岗位已停用，请联系班长', 403);
      }
      const token = await signSession(
        {
          classId: record.id,
          roleId,
          exp: sessionExpiry(),
          sig: await codeFingerprint(record.id, roleId, record.roleCodes[roleId]),
        },
        sessionSecret(deps),
      );
      return json({
        token,
        roleId,
        classId: record.id,
        className: record.name,
        term: record.term,
        enabledRoles: record.enabledRoles,
        storageReady: Boolean(record.storage),
      });
    }

    /* ---------------- 需要登录的接口 ---------------- */

    if (path === '/class' && method === 'GET') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      return json({ class: publicClass(auth.record, auth.roleId === 'monitor', auth.roleId) });
    }

    if (path === '/class' && method === 'PATCH') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      if (auth.roleId !== 'monitor') return fail('FORBIDDEN', '仅班长可修改班级设置', 403);
      const body = await readBody<{
        className?: string;
        term?: string;
        enabledRoles?: string[];
        rotateRole?: string;
        rotatePrefix?: boolean;
      }>(request);
      if (!body) return fail('BAD_REQUEST', '参数格式错误');

      const record = auth.record;
      const previousPrefix = record.prefix;
      if (typeof body.className === 'string' && body.className.trim()) {
        record.name = body.className.trim().slice(0, 40);
      }
      if (typeof body.term === 'string' && body.term.trim()) {
        record.term = body.term.trim().slice(0, 40);
      }
      if (Array.isArray(body.enabledRoles)) {
        const next = body.enabledRoles.filter((role) => (ROLE_IDS as readonly string[]).includes(role));
        record.enabledRoles = Array.from(new Set(['monitor', ...next]));
      }
      if (body.rotateRole && typeof body.rotateRole === 'string') {
        if (!(ROLE_IDS as readonly string[]).includes(body.rotateRole)) {
          return fail('BAD_REQUEST', '岗位不存在');
        }
        record.roleCodes[body.rotateRole] = randomLetters(5);
      }
      if (body.rotatePrefix === true) {
        let prefix = randomLetters(5);
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const exists = await deps.registry.get(PREFIX_KEY(prefix));
          if (!exists) break;
          prefix = randomLetters(5);
        }
        record.prefix = prefix;
      }

      await saveClass(deps.registry, record, previousPrefix);
      return json({ class: publicClass(record, true, auth.roleId) });
    }

    if (path === '/state' && method === 'GET') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      const storage = await storageOf(auth.record, deps);
      if (!storage) return fail('STORAGE_REQUIRED', '班长尚未完成 Gitee 存储配置', 409);

      let payload: { revision?: number; updatedAt?: string; data?: unknown } | null = null;
      if (isLocalStorage(storage, deps)) {
        const raw = await deps.localStore!.read(`class-${auth.record.id}.json`);
        payload = raw ? (JSON.parse(raw) as { revision?: number; updatedAt?: string; data?: unknown }) : null;
      } else {
        const file = await readGiteeFile(storage);
        payload = file.data as { revision?: number; updatedAt?: string; data?: unknown } | null;
      }
      if (!payload) return json({ revision: 0, updatedAt: null, data: null });
      return json({
        revision: Number(payload.revision ?? 0),
        updatedAt: payload.updatedAt ?? null,
        data: payload.data ?? null,
      });
    }

    if (path === '/state' && method === 'PUT') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      const storage = await storageOf(auth.record, deps);
      if (!storage) return fail('STORAGE_REQUIRED', '班长尚未完成 Gitee 存储配置', 409);
      const body = await readBody<{ revision?: number; data?: unknown; changed?: string[] }>(request);
      if (!body || body.data === undefined) return fail('BAD_REQUEST', '缺少待同步数据');
      const serialized = JSON.stringify(body.data);
      // Gitee contents 接口单文件读取上限 1MB，超过就没法再读回来，因此在这里拦住
      if (serialized.length > 900_000) return fail('TOO_LARGE', '数据超过 900KB，请清理历史记录后再同步', 413);

      const updatedAt = new Date().toISOString();
      const file = `class-${auth.record.id}.json`;
      let currentRevision = 0;
      let currentData: unknown = null;
      let sha: string | null = null;

      if (isLocalStorage(storage, deps)) {
        const raw = await deps.localStore!.read(file);
        const payload = raw ? (JSON.parse(raw) as { revision?: number; data?: unknown }) : null;
        currentRevision = Number(payload?.revision ?? 0);
        currentData = payload?.data ?? null;
      } else {
        const remote = await readGiteeFile(storage);
        const payload = remote.data as { revision?: number; data?: unknown } | null;
        currentRevision = Number(payload?.revision ?? 0);
        currentData = payload?.data ?? null;
        sha = remote.sha;
      }

      // 版本号不一致说明其他班委已经写过，交回客户端合并后重试，避免整包覆盖
      if (typeof body.revision === 'number' && body.revision !== currentRevision) {
        return json(
          {
            code: 'CONFLICT',
            message: '云端数据已被其他人更新',
            revision: currentRevision,
            data: currentData,
          },
          409,
        );
      }

      const merged = mergeSnapshot(currentData, body.data, body.changed ?? []);
      // 合并后可能比本次提交更大，同样要守住 Gitee 1MB 读取上限
      if (JSON.stringify(merged).length > 900_000) {
        return fail('TOO_LARGE', '合并后的数据超过 900KB，请清理历史记录后再同步', 413);
      }
      const revision = currentRevision + 1;

      if (isLocalStorage(storage, deps)) {
        await deps.localStore!.write(file, JSON.stringify({ revision, updatedAt, data: merged }));
        return json({ revision, updatedAt, data: merged });
      }

      await writeGiteeFile(storage, { revision, updatedAt, data: merged }, sha, `班宝数据同步 ${updatedAt}`);
      return json({ revision, updatedAt, data: merged });
    }

    /* ---------------- Gitee 存储 ---------------- */

    if (path === '/storage/test' && method === 'POST') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      if (auth.roleId !== 'monitor') return fail('FORBIDDEN', '仅班长可配置存储', 403);
      const config = sanitizeStorage(await readBody<Partial<GiteeConfig>>(request));
      if ('error' in config) return fail('BAD_REQUEST', config.error);
      if (isLocalStorage(config, deps)) return json({ ok: true, message: '本地开发存储可用' });
      const result = await testGitee(config);
      return json(result, result.ok ? 200 : 400);
    }

    if (path === '/storage' && method === 'PUT') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      if (auth.roleId !== 'monitor') return fail('FORBIDDEN', '仅班长可配置存储', 403);
      const config = sanitizeStorage(await readBody<Partial<GiteeConfig>>(request));
      if ('error' in config) return fail('BAD_REQUEST', config.error);

      if (isLocalStorage(config, deps)) {
        auth.record.storage = { ...config, token: await sealSecret(config.token, sessionSecret(deps)) };
        await saveClass(deps.registry, auth.record);
        return json({ class: publicClass(auth.record, true, auth.roleId) });
      }

      const result = await testGitee(config);
      if (!result.ok) return fail('STORAGE_TEST_FAILED', result.message, 400);

      // 首次配置时写入空数据文件，班委登录后立刻能读到一致的空状态
      const existing = await readGiteeFile(config);
      if (!existing.data) {
        await writeGiteeFile(
          config,
          { revision: 1, updatedAt: new Date().toISOString(), data: null },
          existing.sha,
          '初始化班宝数据文件',
        );
      }

      // 令牌落库前加密：注册表里看不到明文 Gitee 令牌
      auth.record.storage = { ...config, token: await sealSecret(config.token, sessionSecret(deps)) };
      await saveClass(deps.registry, auth.record);
      return json({ class: publicClass(auth.record, true, auth.roleId) });
    }

    if (path === '/storage' && method === 'DELETE') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      if (auth.roleId !== 'monitor') return fail('FORBIDDEN', '仅班长可配置存储', 403);
      auth.record.storage = null;
      await saveClass(deps.registry, auth.record);
      return json({ class: publicClass(auth.record, true, auth.roleId) });
    }

    /* ---------------- AI 代理 ---------------- */

    if (path === '/ai/chat' && method === 'POST') {
      const auth = await authenticate(request, deps);
      if (auth instanceof Response) return auth;
      // 与前端权限矩阵保持一致：普通同学没有 AI 助手
      if (auth.roleId === 'member') return fail('FORBIDDEN', '当前岗位无 AI 助手权限', 403);
      if (!auth.record.storage) return fail('STORAGE_REQUIRED', '班长尚未完成 Gitee 存储配置', 409);
      const body = await readBody<AiRequest>(request);
      if (!body) return fail('BAD_REQUEST', '参数格式错误');
      if (typeof body.apiKey !== 'string' || !body.apiKey) return fail('BAD_REQUEST', '请先填写 API Key');
      if (typeof body.model !== 'string' || !body.model) return fail('BAD_REQUEST', '请先选择模型');
      if (!Array.isArray(body.messages) || body.messages.length === 0) {
        return fail('BAD_REQUEST', '缺少对话内容');
      }
      const invalid = validateAiRequest(body);
      if (invalid) return fail('BAD_REQUEST', invalid);
      const result = await callModel(body);
      return json(result, 200);
    }

    return fail('NOT_FOUND', '接口不存在', 404);
  } catch (error) {
    const message = (error as Error).message || '服务端异常';
    return fail('SERVER_ERROR', message, 500);
  }
}

/* ---------------- AI 多厂商适配 ---------------- */

interface AiRequest {
  provider: string;
  baseUrl?: string;
  model: string;
  apiKey: string;
  thinking?: 'off' | 'low' | 'medium' | 'high';
  system?: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
}

const PROVIDER_BASE: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  claude: 'https://api.anthropic.com',
  deepseek: 'https://api.deepseek.com/v1',
  kimi: 'https://api.moonshot.cn/v1',
  mimo: 'https://api.xiaomimimo.com/v1',
  minimax: 'https://api.minimax.chat/v1',
  glm: 'https://open.bigmodel.cn/api/paas/v4',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  grok: 'https://api.x.ai/v1',
  gemini: 'https://generativelanguage.googleapis.com',
  opencode: 'https://api.opencode.ai/v1',
};

const THINKING_BUDGET: Record<string, number> = { low: 1024, medium: 4096, high: 8192 };

const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 20_000;
const MAX_TOTAL_CHARS = 80_000;

/** 自定义接口地址只能指向公网 https，避免把服务端当成任意请求的代理 */
function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '::1' || host.includes(':')) return true;
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function validateAiRequest(body: AiRequest): string | null {
  if (typeof body.provider !== 'string') return '未知的模型厂商，请填写接口地址';
  if (!PROVIDER_BASE[body.provider] && !body.baseUrl) return '未知的模型厂商，请填写接口地址';
  if (body.baseUrl !== undefined && typeof body.baseUrl !== 'string') return '接口地址格式不正确';
  if (body.baseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(body.baseUrl);
    } catch {
      return '接口地址格式不正确';
    }
    if (parsed.protocol !== 'https:') return '接口地址必须使用 https';
    if (isPrivateHost(parsed.hostname)) return '接口地址不能指向内网或本机';
  }
  if (body.apiKey.length > 400) return 'API Key 过长';
  if (body.model.length > 200) return '模型名称过长';
  if (body.system !== undefined && typeof body.system !== 'string') return '提示词格式错误';
  if (body.system && body.system.length > MAX_MESSAGE_CHARS) return '提示词过长';
  if (body.thinking !== undefined && !['off', 'low', 'medium', 'high'].includes(body.thinking)) {
    return '思考强度参数不正确';
  }
  if (body.messages.length > MAX_MESSAGES) return `对话轮次过多（上限 ${MAX_MESSAGES} 条）`;
  let total = 0;
  for (const message of body.messages) {
    if (!message || typeof message.content !== 'string') return '对话内容格式错误';
    if (message.role !== 'user' && message.role !== 'assistant') return '对话角色不正确';
    if (message.content.length > MAX_MESSAGE_CHARS) return '单条对话内容过长';
    total += message.content.length;
  }
  if (total > MAX_TOTAL_CHARS) return '本次发送的内容过长，请减少上下文';
  return null;
}

function resolveBaseUrl(body: AiRequest): string {
  const base = (body.baseUrl || PROVIDER_BASE[body.provider] || '').replace(/\/$/, '');
  if (!base) throw new Error('未知的模型厂商，请填写接口地址');
  return base;
}

async function callModel(body: AiRequest): Promise<{ text: string }> {
  const base = resolveBaseUrl(body);
  const thinking = body.thinking ?? 'off';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);

  try {
    if (body.provider === 'claude') {
      const budget = thinking === 'off' ? 0 : THINKING_BUDGET[thinking] ?? 2048;
      const response = await fetch(`${base}/v1/messages`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': body.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: body.model,
          // Anthropic 要求 max_tokens 大于 thinking budget
          max_tokens: budget ? budget + 2048 : 2048,
          ...(body.system ? { system: body.system } : {}),
          messages: body.messages,
          ...(budget ? { thinking: { type: 'enabled', budget_tokens: budget } } : {}),
        }),
      });
      return parseClaude(response);
    }

    if (body.provider === 'gemini') {
      const response = await fetch(
        `${base}/v1beta/models/${encodeURIComponent(body.model)}:generateContent?key=${encodeURIComponent(body.apiKey)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(body.system ? { systemInstruction: { parts: [{ text: body.system }] } } : {}),
            contents: body.messages.map((message) => ({
              role: message.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: message.content }],
            })),
            ...(thinking === 'off'
              ? {}
              : { generationConfig: { thinkingConfig: { thinkingBudget: THINKING_BUDGET[thinking] ?? 2048 } } }),
          }),
        },
      );
      return parseGemini(response);
    }

    const extra: Record<string, unknown> = {};
    if (thinking !== 'off') {
      if (body.provider === 'openai' || body.provider === 'grok') extra.reasoning_effort = thinking;
      if (body.provider === 'qwen') extra.enable_thinking = true;
      if (body.provider === 'glm') extra.thinking = { type: 'enabled' };
    }
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${body.apiKey}`,
      },
      body: JSON.stringify({
        model: body.model,
        messages: [
          ...(body.system ? [{ role: 'system', content: body.system }] : []),
          ...body.messages,
        ],
        temperature: 0.6,
        ...extra,
      }),
    });
    return parseOpenAi(response);
  } finally {
    clearTimeout(timer);
  }
}

async function readError(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const payload = JSON.parse(text) as { error?: { message?: string }; message?: string };
    return payload.error?.message || payload.message || text.slice(0, 200);
  } catch {
    return text.slice(0, 200) || `请求失败（${response.status}）`;
  }
}

async function parseOpenAi(response: Response): Promise<{ text: string }> {
  if (!response.ok) throw new Error(await readError(response));
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = payload.choices?.[0]?.message?.content ?? '';
  if (!text) throw new Error('模型没有返回内容');
  return { text };
}

async function parseClaude(response: Response): Promise<{ text: string }> {
  if (!response.ok) throw new Error(await readError(response));
  const payload = (await response.json()) as { content?: { type: string; text?: string }[] };
  const text = (payload.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('');
  if (!text) throw new Error('模型没有返回内容');
  return { text };
}

async function parseGemini(response: Response): Promise<{ text: string }> {
  if (!response.ok) throw new Error(await readError(response));
  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('');
  if (!text) throw new Error('模型没有返回内容');
  return { text };
}
