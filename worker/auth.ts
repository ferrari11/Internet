/**
 * Xác thực quản trị trên Cloudflare Workers (Web Crypto, không dùng node:crypto).
 * Định dạng token giống src/server/auth.ts: base64url(payload).base64url(HMAC-SHA256).
 */

const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 giờ
const encoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(data)));
}

async function sha256(data: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(data)));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** So sánh mật khẩu với thời gian không đổi (băm SHA-256 trước để cùng độ dài). */
export async function verifyPasscode(input: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(input), sha256(expected)]);
  return constantTimeEqual(a, b);
}

export async function createSessionToken(secret: string): Promise<string> {
  const payload = base64UrlEncode(
    encoder.encode(JSON.stringify({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS })),
  );
  const sig = base64UrlEncode(await hmac(secret, payload));
  return `${payload}.${sig}`;
}

export async function verifySessionToken(secret: string, token: string | null | undefined): Promise<boolean> {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const expected = await hmac(secret, payload);
  let given: Uint8Array;
  try {
    given = base64UrlDecode(sig);
  } catch {
    return false;
  }
  if (!constantTimeEqual(given, expected)) return false;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export interface GoogleIdentity {
  email: string;
  emailVerified: boolean;
}

/** Xác minh Google access token qua endpoint tokeninfo của Google. */
export async function verifyGoogleAccessToken(accessToken: string): Promise<GoogleIdentity> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/tokeninfo', {
    headers: { Authorization: `Bearer ${accessToken.trim()}` },
  });
  if (!res.ok) throw new Error('Token Google không hợp lệ hoặc đã hết hạn.');
  const data = (await res.json()) as { email?: string; email_verified?: string | boolean };
  return {
    email: String(data.email ?? '').trim().toLowerCase(),
    emailVerified: data.email_verified === true || data.email_verified === 'true',
  };
}
