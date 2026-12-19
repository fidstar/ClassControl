import type { Registry } from './types';

/**
 * Upstash Redis REST 适配。
 *
 * 只负责存放「班级注册表」（班级名 / 口令 / Gitee 配置），
 * 真正的班级业务数据在班长的 Gitee 仓库里。
 */
export function upstashRegistry(url: string, token: string): Registry {
  const endpoint = url.replace(/\/$/, '');

  async function command<T>(args: (string | number)[]): Promise<T> {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!response.ok) {
      throw new Error(`注册表写入失败（${response.status}）`);
    }
    const payload = (await response.json()) as { result?: T; error?: string };
    if (payload.error) throw new Error(payload.error);
    return payload.result as T;
  }

  return {
    get: (key) => command<string | null>(['GET', key]),
    set: async (key, value) => {
      await command(['SET', key, value]);
    },
    del: async (key) => {
      await command(['DEL', key]);
    },
  };
}
