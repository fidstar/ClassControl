/**
 * 演示环境的岗位绑定：没有服务端，密码摘要存在本机 localStorage。
 * 结构与正式版一致（PBKDF2 摘要 + 随机盐），只是作用域仅限当前浏览器。
 */

const KEY = 'classcontrol.demo.bindings';
const ITERATIONS = 60_000;

export interface DemoBinding {
  hash: string;
  salt: string;
  boundAt: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function derive(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as unknown as BufferSource, iterations: ITERATIONS },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export function readBindings(): Record<string, DemoBinding> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, DemoBinding> = {};
    Object.entries(raw as Record<string, unknown>).forEach(([roleId, value]) => {
      if (!value || typeof value !== 'object') return;
      const item = value as Record<string, unknown>;
      if (typeof item.hash === 'string' && typeof item.salt === 'string') {
        out[roleId] = {
          hash: item.hash,
          salt: item.salt,
          boundAt: typeof item.boundAt === 'string' ? item.boundAt : new Date().toISOString(),
        };
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function demoTakenRoles(): string[] {
  return Object.keys(readBindings());
}

export async function bindDemoRole(roleId: string, password: string): Promise<void> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await derive(password, salt);
  const bindings = readBindings();
  bindings[roleId] = {
    hash: toBase64Url(hash),
    salt: toBase64Url(salt),
    boundAt: new Date().toISOString(),
  };
  localStorage.setItem(KEY, JSON.stringify(bindings));
}

export function clearDemoBinding(roleId: string): void {
  const bindings = readBindings();
  delete bindings[roleId];
  localStorage.setItem(KEY, JSON.stringify(bindings));
}

export async function verifyDemoPassword(roleId: string, password: string): Promise<boolean> {
  const binding = readBindings()[roleId];
  if (!binding) return false;
  try {
    const expected = fromBase64Url(binding.hash);
    const actual = await derive(password, fromBase64Url(binding.salt));
    if (expected.length !== actual.length) return false;
    let diff = 0;
    for (let index = 0; index < expected.length; index += 1) diff |= expected[index] ^ actual[index];
    return diff === 0;
  } catch {
    return false;
  }
}

export function demoPasswordIssue(password: string): string | null {
  if (password.length < 8) return '密码至少 8 位';
  if (password.length > 64) return '密码最长 64 位';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return '密码需同时包含字母和数字';
  return null;
}
