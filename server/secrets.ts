/** 服务端密钥封装：Gitee 令牌落库前用 SESSION_SECRET 派生的 AES-GCM 密钥加密 */

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function fromBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

async function deriveKey(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest('SHA-256', encoder.encode(`classcontrol-storage:${secret}`));
  return crypto.subtle.importKey('raw', material, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/** 加密：返回 enc:<iv>:<cipher> 字符串 */
export async function sealSecret(plain: string, secret: string): Promise<string> {
  if (!plain || plain.startsWith('enc:')) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(secret), encoder.encode(plain));
  return `enc:${toBase64(iv)}:${toBase64(new Uint8Array(cipher))}`;
}

/** 解密：兼容历史明文（没有 enc: 前缀时原样返回） */
export async function openSecret(value: string, secret: string): Promise<string> {
  if (!value.startsWith('enc:')) return value;
  const [, ivPart, cipherPart] = value.split(':');
  if (!ivPart || !cipherPart) throw new Error('存储令牌格式损坏，请重新填写');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(ivPart) },
    await deriveKey(secret),
    fromBase64(cipherPart),
  );
  return new TextDecoder().decode(plain);
}
