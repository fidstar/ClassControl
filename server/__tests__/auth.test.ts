import { describe, expect, it } from 'vitest';
import { handleApi } from '../app';
import type { Deps } from '../app';
import { sealSecret } from '../secrets';
import { CLASS_KEY } from '../types';
import type { ClassRecord, Registry } from '../types';

const SECRET = 'test-session-secret';

function memoryDeps(): Deps & { files: Map<string, string> } {
  const kv = new Map<string, string>();
  const files = new Map<string, string>();
  const registry: Registry = {
    get: async (key) => kv.get(key) ?? null,
    set: async (key, value) => {
      kv.set(key, value);
    },
    del: async (key) => {
      kv.delete(key);
    },
  };
  return {
    registry,
    env: { SESSION_SECRET: SECRET },
    localStore: {
      read: async (name) => files.get(name) ?? null,
      write: async (name, content) => {
        files.set(name, content);
      },
    },
    files,
  };
}

async function call(
  deps: Deps,
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const response = await handleApi(
    new Request(`http://localhost/api${path}`, {
      method,
      headers,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    }),
    deps,
  );
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

/** 直接给班级挂上「本地存储」，跳过需要真实 Gitee 令牌的 /storage 接口 */
async function attachLocalStorage(deps: Deps, classId: string): Promise<void> {
  const raw = await deps.registry.get(CLASS_KEY(classId));
  const record = JSON.parse(raw ?? '{}') as ClassRecord;
  record.storage = {
    owner: 'local',
    repo: 'local',
    branch: 'main',
    path: 'data.json',
    token: await sealSecret('local-token', SECRET),
  };
  await deps.registry.set(CLASS_KEY(classId), JSON.stringify(record));
}

async function createClass(deps: Deps) {
  const { json } = await call(deps, '/class/create', { body: { className: '测试班', term: '本学期' } });
  return json as {
    classId: string;
    monitorCode: string;
    bindTicket: string;
    roleCodes: Record<string, string>;
  };
}

describe('岗位绑定与密码登录', () => {
  it('口令首次登录只能设置密码，绑定后口令即不可再变更', async () => {
    const deps = memoryDeps();
    const created = await createClass(deps);
    const code = created.monitorCode;

    // 1. 仅口令：返回绑定凭证，不给会话
    const first = await call(deps, '/auth/login', { body: { code } });
    expect(first.status).toBe(200);
    expect(first.json.needBind).toBe(true);
    expect(first.json.bindTicket).toBeTypeOf('string');
    expect(first.json.token).toBeUndefined();

    // 2. 弱密码被拒绝
    const weak = await call(deps, '/auth/bind', { body: { ticket: created.bindTicket, password: 'abc' } });
    expect(weak.status).toBe(400);

    // 3. 设置密码成功，拿到会话与一次性恢复码
    const bound = await call(deps, '/auth/bind', {
      body: { ticket: created.bindTicket, password: 'class2026' },
    });
    expect(bound.status).toBe(200);
    expect(bound.json.token).toBeTypeOf('string');
    expect(String(bound.json.recoveryCode)).toHaveLength(8);
    const token = String(bound.json.token);

    // 3.1 绑定凭证不能当作会话访问数据
    const asSession = await call(deps, '/class', { token: created.bindTicket });
    expect(asSession.status).toBe(401);

    // 3.2 凭证明未过期，也不能覆盖已设置的密码
    const replay = await call(deps, '/auth/bind', {
      body: { ticket: created.bindTicket, password: 'attacker2026' },
    });
    expect(replay.status).toBe(409);
    expect(replay.json.code).toBe('PASSWORD_EXISTS');

    // 4. 已绑定后，仅口令不能再进
    const noPassword = await call(deps, '/auth/login', { body: { code } });
    expect(noPassword.status).toBe(401);
    expect(noPassword.json.code).toBe('PASSWORD_REQUIRED');

    // 5. 密码错误拒绝，密码正确放行
    const wrong = await call(deps, '/auth/login', { body: { code, password: 'wrong-pass1' } });
    expect(wrong.status).toBe(401);
    const ok = await call(deps, '/auth/login', { body: { code, password: 'class2026' } });
    expect(ok.status).toBe(200);
    expect(ok.json.token).toBeTypeOf('string');

    // 6. 已绑定岗位不允许改口令
    const rotate = await call(deps, '/class', {
      method: 'PATCH',
      token,
      body: { rotateRole: 'monitor' },
    });
    expect(rotate.status).toBe(409);
    expect(rotate.json.code).toBe('ROLE_BOUND');

    // 7. 注销岗位：清密码 + 换口令，旧口令立即失效
    const unbind = await call(deps, '/class', {
      method: 'PATCH',
      token,
      body: { unbindRole: 'monitor' },
    });
    expect(unbind.status).toBe(200);
    const classInfo = unbind.json.class as { boundRoles: string[]; roleCodes: Record<string, string>; prefix: string };
    expect(classInfo.boundRoles).toEqual([]);
    expect(classInfo.roleCodes.monitor).not.toBe(created.roleCodes.monitor);

    const oldCode = await call(deps, '/auth/login', { body: { code } });
    expect(oldCode.status).toBe(401);
    const newCode = `${classInfo.prefix}${classInfo.roleCodes.monitor}`;
    const rebound = await call(deps, '/auth/login', { body: { code: newCode } });
    expect(rebound.json.needBind).toBe(true);
  });

  it('恢复码可重设密码，且旧恢复码立即作废', async () => {
    const deps = memoryDeps();
    const created = await createClass(deps);
    const bound = await call(deps, '/auth/bind', {
      body: { ticket: created.bindTicket, password: 'class2026' },
    });
    const recovery = String(bound.json.recoveryCode);

    const wrongRecovery = await call(deps, '/auth/recover', {
      body: { code: created.monitorCode, recoveryCode: 'AAAAAAAA', password: 'next2026x' },
    });
    expect(wrongRecovery.status).toBe(401);

    const recovered = await call(deps, '/auth/recover', {
      body: { code: created.monitorCode, recoveryCode: recovery, password: 'next2026x' },
    });
    expect(recovered.status).toBe(200);
    expect(recovered.json.token).toBeTypeOf('string');
    const nextRecovery = String(recovered.json.recoveryCode);
    expect(nextRecovery).not.toBe(recovery);

    const oldRecoveryAgain = await call(deps, '/auth/recover', {
      body: { code: created.monitorCode, recoveryCode: recovery, password: 'third2026' },
    });
    expect(oldRecoveryAgain.status).toBe(401);

    const login = await call(deps, '/auth/login', {
      body: { code: created.monitorCode, password: 'next2026x' },
    });
    expect(login.status).toBe(200);
  });
});

describe('匿名评价不可追溯', () => {
  it('匿名通道写入不含任何身份字段，且客户端整包覆盖不会丢条目', async () => {
    const deps = memoryDeps();
    const created = await createClass(deps);
    await attachLocalStorage(deps, created.classId);

    const submit = await call(deps, '/tickets', {
      body: { classId: created.classId, target: '整体', category: '沟通时效', content: '通知发布时间总是很晚，希望提前一天。' },
    });
    expect(submit.status).toBe(200);
    expect(submit.json.ok).toBe(true);

    const file = `class-${created.classId}.json`;
    const snapshot = JSON.parse(deps.files.get(file) ?? '{}') as {
      revision: number;
      data: { data: { tickets: Record<string, unknown>[] } };
    };
    const tickets = snapshot.data.data.tickets;
    expect(tickets).toHaveLength(1);
    // 条目里不允许出现任何能指向提交人的字段
    expect(Object.keys(tickets[0]).sort()).toEqual(
      ['category', 'content', 'createdAt', 'escalated', 'id', 'status', 'target'].sort(),
    );

    // 班长登录后整包提交（tickets 传空数组）：服务端按 id 合并，匿名条目不会被覆盖
    const bound = await call(deps, '/auth/bind', {
      body: { ticket: created.bindTicket, password: 'class2026' },
    });
    const token = String(bound.json.token);
    const put = await call(deps, '/state', {
      method: 'PUT',
      token,
      body: { revision: snapshot.revision, changed: ['data.tickets'], data: { data: { tickets: [] } } },
    });
    expect(put.status).toBe(200);
    const merged = put.json.data as { data: { tickets: unknown[] } };
    expect(merged.data.tickets).toHaveLength(1);
  });

  it('按班级限流，超过上限返回 429', async () => {
    const deps = memoryDeps();
    const created = await createClass(deps);
    await attachLocalStorage(deps, created.classId);
    const body = {
      classId: created.classId,
      target: '整体',
      category: '其他',
      content: '这是一条用于压测限流的匿名评价内容。',
    };
    for (let index = 0; index < 20; index += 1) {
      const ok = await call(deps, '/tickets', { body });
      expect(ok.status).toBe(200);
    }
    const limited = await call(deps, '/tickets', { body });
    expect(limited.status).toBe(429);
    expect(limited.json.code).toBe('RATE_LIMITED');
  });
});
