import type { GiteeConfig } from './types';

const API = 'https://gitee.com/api/v5';

function encodePath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function fromBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

async function giteeFetch(config: GiteeConfig, path: string, init: RequestInit = {}): Promise<Response> {
  const separator = path.includes('?') ? '&' : '?';
  const url = `${API}${path}${separator}access_token=${encodeURIComponent(config.token)}`;
  return fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

/** 校验仓库、分支与令牌权限 */
export async function testGitee(config: GiteeConfig): Promise<{ ok: boolean; message: string }> {
  try {
    const repo = await giteeFetch(config, `/repos/${config.owner}/${config.repo}`);
    if (repo.status === 401) return { ok: false, message: '令牌无效或已过期' };
    if (repo.status === 404) return { ok: false, message: '仓库不存在，或令牌无权访问' };
    if (!repo.ok) return { ok: false, message: `仓库校验失败（${repo.status}）` };

    const branch = await giteeFetch(
      config,
      `/repos/${config.owner}/${config.repo}/branches/${encodeURIComponent(config.branch)}`,
    );
    if (branch.status === 404) return { ok: false, message: `分支 ${config.branch} 不存在` };
    if (!branch.ok) return { ok: false, message: `分支校验失败（${branch.status}）` };

    return { ok: true, message: '连接成功' };
  } catch (error) {
    return { ok: false, message: (error as Error).message || '网络异常' };
  }
}

export interface GiteeFile {
  data: unknown | null;
  sha: string | null;
}

/** 读取班级数据文件；文件不存在时返回空数据 */
export async function readGiteeFile(config: GiteeConfig): Promise<GiteeFile> {
  const response = await giteeFetch(
    config,
    `/repos/${config.owner}/${config.repo}/contents/${encodePath(config.path)}?ref=${encodeURIComponent(config.branch)}`,
  );
  if (response.status === 404) return { data: null, sha: null };
  if (!response.ok) throw new Error(`读取数据失败（${response.status}）`);
  const payload = (await response.json()) as { content?: string; sha?: string };
  // Gitee contents 接口对超过 1MB 的文件不返回正文，此时必须报错而不是当成空数据
  if (!payload.content) {
    if (payload.sha) throw new Error('数据文件超过 Gitee 单次读取上限（1MB），请清理历史记录');
    return { data: null, sha: payload.sha ?? null };
  }
  try {
    return { data: JSON.parse(fromBase64(payload.content)) as unknown, sha: payload.sha ?? null };
  } catch {
    throw new Error('数据文件不是合法 JSON，请检查仓库内容');
  }
}

/** 写入班级数据文件（不存在则创建） */
export async function writeGiteeFile(
  config: GiteeConfig,
  data: unknown,
  sha: string | null,
  message: string,
): Promise<void> {
  const response = await giteeFetch(config, `/repos/${config.owner}/${config.repo}/contents/${encodePath(config.path)}`, {
    method: 'PUT',
    body: JSON.stringify({
      content: toBase64(JSON.stringify(data, null, 2)),
      message,
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`写入数据失败（${response.status}）${detail.slice(0, 120)}`);
  }
}
