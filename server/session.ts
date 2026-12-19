import type { SessionPayload } from './types';

const encoder = new TextEncoder();
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

async function key(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

/** 签发会话令牌：payload 明文 + HMAC 签名，服务端无状态校验 */
export async function signSession(payload: SessionPayload, secret: string): Promise<string> {
  const body = base64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(body));
  return `${body}.${base64Url(new Uint8Array(signature))}`;
}

export async function verifySession(token: string, secret: string): Promise<SessionPayload | null> {
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await key(secret),
      decodeBase64Url(signature),
      encoder.encode(body),
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(body))) as SessionPayload;
    if (!payload.classId || !payload.roleId) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    // 畸形 token（非法 base64 / 签名 buffer 异常 / JSON 损坏）一律视为无效会话，返回 401 而非 500
    return null;
  }
}

export function sessionExpiry(): number {
  return Date.now() + SESSION_TTL;
}

/** 岗位口令指纹：口令被重置后，旧会话的指纹对不上，会话自动失效 */
export async function codeFingerprint(classId: string, roleId: string, code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${classId}:${roleId}:${code}`));
  return base64Url(new Uint8Array(digest).slice(0, 12));
}
