/**
 * Cầu nối tới Google Apps Script Web App (google-apps-script/Code.gs).
 * Mọi đọc/ghi Google Sheet trên Cloudflare đều đi qua đây.
 */

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBinding;
  /** URL Web App Apps Script: https://script.google.com/macros/s/.../exec */
  GOOGLE_APPS_SCRIPT_URL?: string;
  /** Trùng với Script Property VNPT_API_SECRET */
  GOOGLE_APPS_SCRIPT_SECRET?: string;
  /** Mật khẩu đăng nhập cổng quản trị */
  ADMIN_PASSCODE?: string;
  /** Khóa ký phiên đăng nhập quản trị (chuỗi ngẫu nhiên dài) */
  SESSION_SECRET?: string;
  /** Email Google được phép đăng nhập quản trị (mặc định lekhiem90@gmail.com) */
  ADMIN_GOOGLE_EMAIL?: string;
}

const ALLOWED_APPS_SCRIPT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

export function getAppsScript(env: Env): { url: string; secret: string } | null {
  const url = env.GOOGLE_APPS_SCRIPT_URL?.trim();
  const secret = env.GOOGLE_APPS_SCRIPT_SECRET?.trim() || '';
  if (!url || !secret) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !ALLOWED_APPS_SCRIPT_HOSTS.has(parsed.hostname)) return null;
  } catch {
    return null;
  }
  return { url, secret };
}

export async function callAppsScript<T>(
  env: Env,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const cfg = getAppsScript(env);
  if (!cfg) throw new Error('Apps Script chưa được cấu hình.');

  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, secret: cfg.secret, payload }),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);

  const data = (await res.json()) as { ok?: boolean; error?: string; data?: T };
  if (!data.ok) throw new Error(data.error || 'Apps Script trả về lỗi.');
  return data.data as T;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers });
}
