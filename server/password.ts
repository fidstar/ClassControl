const encoder = new TextEncoder();
const ITERATIONS = 120_000;
const KEY_BYTES = 32;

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
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as unknown as BufferSource, iterations: ITERATIONS },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/** 口令密码只存 PBKDF2 摘要与随机盐，服务端无法还原明文 */
export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const bits = await derive(password, salt);
  return { hash: toBase64Url(bits), salt: toBase64Url(salt) };
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  let expected: Uint8Array;
  let actual: Uint8Array;
  try {
    expected = fromBase64Url(hash);
    actual = await derive(password, fromBase64Url(salt));
  } catch {
    return false;
  }
  if (expected.length !== actual.length) return false;
  // 定长比较，避免按字节提前返回带来的时间差
  let diff = 0;
  for (let index = 0; index < expected.length; index += 1) {
    diff |= expected[index] ^ actual[index];
  }
  return diff === 0;
}

/** 密码强度：8-64 位且同时含字母与数字 */
export function passwordIssue(password: string): string | null {
  if (password.length < 8) return '密码至少 8 位';
  if (password.length > 64) return '密码最长 64 位';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return '密码需同时包含字母和数字';
  return null;
}

const RECOVERY_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 恢复码：8 位，去掉易混字符；只展示一次，服务端仅存摘要 */
export function createRecoveryCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  bytes.forEach((byte) => {
    out += RECOVERY_LETTERS[byte % RECOVERY_LETTERS.length];
  });
  return out;
}
