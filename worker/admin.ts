/**
 * API cổng quản trị (CRM) trên Cloudflare Workers.
 * Dữ liệu lead, gói cước, nhật ký đọc/ghi trực tiếp vào Google Sheet qua Apps Script.
 *
 * Biến môi trường cần có (Settings → Variables and Secrets):
 *   ADMIN_PASSCODE, SESSION_SECRET, GOOGLE_APPS_SCRIPT_URL, GOOGLE_APPS_SCRIPT_SECRET
 *   (tùy chọn) ADMIN_GOOGLE_EMAIL
 */
import appsScriptSource from '../google-apps-script/Code.gs';
import { SlidingWindowRateLimiter, isValidLeadStatus } from '../src/lib/validation.ts';
import type {
  ActivityLogRecord,
  AdminEmailNotificationStatus,
  GoogleSheetsConnectionStatus,
  LeadRecord,
  PackageItem,
} from '../src/types/vnpt.ts';
import { callAppsScript, getAppsScript, json, type Env } from './appsScript.ts';
import {
  createSessionToken,
  verifyGoogleAccessToken,
  verifyPasscode,
  verifySessionToken,
} from './auth.ts';

const DEFAULT_ADMIN_GOOGLE_EMAIL = 'lekhiem90@gmail.com';

// Giới hạn đăng nhập theo từng isolate (best-effort): 15 lượt / 15 phút / IP.
const authRateLimiter = new SlidingWindowRateLimiter(15, 15 * 60 * 1000);

const NO_STORE: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

function respond(data: unknown, status = 200): Response {
  return json(data, status, NO_STORE);
}

function clientIp(req: Request): string {
  return req.headers.get('CF-Connecting-IP') || 'unknown';
}

function bearer(req: Request): string {
  const h = req.headers.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

function sheetsStatus(env: Env, connectedEmail: string | null = null): GoogleSheetsConnectionStatus {
  const connected = Boolean(getAppsScript(env));
  return {
    connected,
    hasLiveToken: false,
    tokenExpired: false,
    spreadsheetId: null,
    spreadsheetTitle: connected ? 'Google Sheet (qua Apps Script)' : null,
    spreadsheetUrl: null,
    connectedEmail,
    lastSyncedAt: null,
    lastSyncError: connected ? null : 'Chưa cấu hình GOOGLE_APPS_SCRIPT_URL / GOOGLE_APPS_SCRIPT_SECRET.',
    pendingLeadsCount: 0,
  };
}

function emailStatusFallback(lastError: string): AdminEmailNotificationStatus {
  return {
    enabled: false,
    recipientEmail: '',
    gmailReady: false,
    connectedEmail: null,
    tokenExpired: false,
    lastSentAt: null,
    lastError,
    sentCount: 0,
  };
}

/** Trạng thái email thông báo lấy từ Apps Script (MailApp); không ném lỗi. */
async function emailStatus(env: Env): Promise<AdminEmailNotificationStatus> {
  if (!getAppsScript(env)) {
    return emailStatusFallback('Chưa kết nối Apps Script nên chưa gửi được email thông báo.');
  }
  try {
    return await callAppsScript<AdminEmailNotificationStatus>(env, 'getEmailStatus');
  } catch (err) {
    console.error('getEmailStatus lỗi:', err);
    return emailStatusFallback(
      'Không đọc được cấu hình email từ Apps Script. Hãy cập nhật Code.gs mới nhất và deploy phiên bản mới.',
    );
  }
}

function missingSessionSecret(): Response {
  return respond(
    {
      success: false,
      message: 'Máy chủ chưa cấu hình SESSION_SECRET nên chưa thể đăng nhập quản trị.',
    },
    503,
  );
}

function requireAppsScript(env: Env): Response | null {
  if (getAppsScript(env)) return null;
  return respond(
    {
      success: false,
      message:
        'Chưa kết nối Google Sheet. Cần cấu hình GOOGLE_APPS_SCRIPT_URL và GOOGLE_APPS_SCRIPT_SECRET trên Cloudflare.',
    },
    503,
  );
}

function appsScriptError(err: unknown, fallback: string): Response {
  console.error(fallback, err);
  return respond(
    { success: false, message: err instanceof Error ? `${fallback} (${err.message})` : fallback },
    502,
  );
}

async function isAdmin(req: Request, env: Env): Promise<boolean> {
  const secret = env.SESSION_SECRET?.trim();
  if (!secret) return false;
  const adminHeader = req.headers.get('X-Admin-Token')?.trim();
  return verifySessionToken(secret, adminHeader || bearer(req));
}

// ---------------- Đăng nhập ----------------

async function handleAuthStatus(env: Env): Promise<Response> {
  return respond({
    configured: Boolean(env.ADMIN_PASSCODE?.trim()),
    managedByEnv: true,
    storage_mode: getAppsScript(env) ? 'google_sheets' : 'seed_data',
    sheets_connected: Boolean(getAppsScript(env)),
  });
}

async function handleSetup(): Promise<Response> {
  // Workers không có nơi lưu mật khẩu do người dùng tự tạo → bắt buộc đặt qua biến môi trường.
  return respond(
    {
      success: false,
      message:
        'Trên Cloudflare, mật khẩu quản trị được đặt bằng biến môi trường ADMIN_PASSCODE (Settings → Variables and Secrets).',
    },
    409,
  );
}

async function handleLogin(req: Request, env: Env): Promise<Response> {
  if (!authRateLimiter.check(`login:${clientIp(req)}`).allowed) {
    return respond({ success: false, message: 'Quá nhiều lượt đăng nhập sai. Vui lòng chờ.' }, 429);
  }
  const secret = env.SESSION_SECRET?.trim();
  if (!secret) return missingSessionSecret();

  const expected = env.ADMIN_PASSCODE?.trim();
  if (!expected) {
    return respond(
      { success: false, message: 'Máy chủ chưa cấu hình ADMIN_PASSCODE.' },
      503,
    );
  }

  let passcode = '';
  try {
    const body = (await req.json()) as { passcode?: unknown };
    passcode = String(body?.passcode ?? '').trim();
  } catch {
    /* body rỗng */
  }
  if (!passcode) {
    return respond({ success: false, message: 'Vui lòng nhập mật khẩu quản trị.' }, 400);
  }
  if (!(await verifyPasscode(passcode, expected))) {
    return respond({ success: false, message: 'Mật khẩu quản trị không chính xác.' }, 401);
  }
  return respond({ success: true, token: await createSessionToken(secret) });
}

async function handleGoogleLogin(req: Request, env: Env): Promise<Response> {
  if (!authRateLimiter.check(`google-login:${clientIp(req)}`).allowed) {
    return respond({ success: false, message: 'Quá nhiều lượt thử đăng nhập. Vui lòng chờ.' }, 429);
  }
  const secret = env.SESSION_SECRET?.trim();
  if (!secret) return missingSessionSecret();

  const googleToken = bearer(req);
  if (!googleToken) {
    return respond(
      { success: false, message: 'Thiếu token xác thực Google. Vui lòng nhấn Đăng nhập bằng Google.' },
      401,
    );
  }

  try {
    const identity = await verifyGoogleAccessToken(googleToken);
    const allowed = (env.ADMIN_GOOGLE_EMAIL?.trim() || DEFAULT_ADMIN_GOOGLE_EMAIL).toLowerCase();
    if (!identity.email || !identity.emailVerified) {
      return respond({ success: false, message: 'Tài khoản Google chưa xác minh email hợp lệ.' }, 401);
    }
    if (identity.email !== allowed) {
      return respond(
        {
          success: false,
          message: `Tài khoản ${identity.email} không có quyền quản trị hệ thống này. Vui lòng dùng tài khoản quản trị hoặc đăng nhập bằng mật khẩu quản trị.`,
        },
        403,
      );
    }
    return respond({
      success: true,
      token: await createSessionToken(secret),
      email: identity.email,
      sheetsStatus: sheetsStatus(env, identity.email),
      emailStatus: await emailStatus(env),
    });
  } catch (err) {
    return respond(
      { success: false, message: err instanceof Error ? err.message : 'Không thể xác thực tài khoản Google.' },
      401,
    );
  }
}

// ---------------- Dữ liệu CRM ----------------

async function handleListLeads(env: Env): Promise<Response> {
  const blocked = requireAppsScript(env);
  if (blocked) return blocked;
  try {
    const leads = await callAppsScript<LeadRecord[]>(env, 'listLeads');
    return respond({ leads: Array.isArray(leads) ? leads : [] });
  } catch (err) {
    return appsScriptError(err, 'Không thể tải danh sách khách hàng.');
  }
}

async function handleUpdateLead(req: Request, env: Env, leadId: string): Promise<Response> {
  const blocked = requireAppsScript(env);
  if (blocked) return blocked;

  let body: { lead_status?: unknown; assigned_to?: unknown; follow_up_note?: unknown } = {};
  try {
    body = (await req.json()) ?? {};
  } catch {
    return respond({ message: 'Dữ liệu cập nhật không hợp lệ.' }, 400);
  }
  if (body.lead_status !== undefined && !isValidLeadStatus(body.lead_status)) {
    return respond({ message: 'Trạng thái khách hàng không hợp lệ.' }, 400);
  }

  const patch = {
    lead_status: body.lead_status,
    assigned_to: typeof body.assigned_to === 'string' ? body.assigned_to.slice(0, 80) : undefined,
    follow_up_note:
      typeof body.follow_up_note === 'string' ? body.follow_up_note.slice(0, 400) : undefined,
    actor: 'sales_admin',
  };

  try {
    const updated = await callAppsScript<unknown>(env, 'updateLead', { leadId, patch });
    if (!updated) return respond({ message: 'Không tìm thấy mã đăng ký.' }, 404);
    return respond({ lead: updated, sheetsStatus: sheetsStatus(env) });
  } catch (err) {
    return appsScriptError(err, 'Không thể cập nhật thông tin khách hàng.');
  }
}

async function handleListPackages(env: Env): Promise<Response> {
  const blocked = requireAppsScript(env);
  if (blocked) return blocked;
  try {
    const packages = await callAppsScript<PackageItem[]>(env, 'getPackages', { includeInactive: true });
    return respond({ packages: Array.isArray(packages) ? packages : [] });
  } catch (err) {
    return appsScriptError(err, 'Không thể tải cấu hình gói cước.');
  }
}

async function handleSavePackage(req: Request, env: Env): Promise<Response> {
  const blocked = requireAppsScript(env);
  if (blocked) return blocked;

  let p: Partial<PackageItem>;
  try {
    p = ((await req.json()) ?? {}) as Partial<PackageItem>;
  } catch {
    return respond({ message: 'Dữ liệu gói cước không hợp lệ.' }, 400);
  }
  if (!p.package_code || !p.package_name) {
    return respond({ message: 'Mã gói và tên gói cước là bắt buộc.' }, 400);
  }

  const pkg: PackageItem = {
    package_code: String(p.package_code),
    package_name: String(p.package_name),
    download_speed: Number(p.download_speed) || 100,
    upload_speed: Number(p.upload_speed) || 100,
    monthly_price: Number(p.monthly_price) || 0,
    installation_fee: String(p.installation_fee || 'Theo chính sách khu vực'),
    equipment: String(p.equipment || ''),
    promotion: String(p.promotion || ''),
    target_customer: String(p.target_customer || ''),
    description: String(p.description || ''),
    segment: p.segment === 'BUSINESS' ? 'BUSINESS' : p.segment === 'SIM' ? 'SIM' : 'FAMILY',
    is_featured: Boolean(p.is_featured),
    is_sample: Boolean(p.is_sample),
    is_active: p.is_active !== false,
    display_order: Number(p.display_order) || 1,
  };

  try {
    const saved = await callAppsScript<PackageItem>(env, 'savePackage', { pkg, actor: 'sales_admin' });
    return respond({ package: saved || pkg, sheetsStatus: sheetsStatus(env) });
  } catch (err) {
    return appsScriptError(err, 'Không thể lưu thay đổi gói cước.');
  }
}

async function handleActivity(env: Env): Promise<Response> {
  const blocked = requireAppsScript(env);
  if (blocked) return blocked;
  try {
    const logs = await callAppsScript<ActivityLogRecord[]>(env, 'listActivityLogs', { limit: 120 });
    return respond({ logs: Array.isArray(logs) ? logs : [] });
  } catch (err) {
    return appsScriptError(err, 'Không thể tải nhật ký hoạt động.');
  }
}

// ---------------- Router ----------------

const NOT_ON_CLOUDFLARE =
  'Chức năng này không cần trên Cloudflare: dữ liệu đã được đọc/ghi trực tiếp vào Google Sheet qua Apps Script.';

export async function handleAdminApi(req: Request, env: Env, pathname: string): Promise<Response> {
  const method = req.method;

  // Các endpoint không cần đăng nhập
  if (pathname === '/api/admin/auth/status' && method === 'GET') return handleAuthStatus(env);
  if (pathname === '/api/admin/auth/setup' && method === 'POST') return handleSetup();
  if (pathname === '/api/admin/auth/login' && method === 'POST') return handleLogin(req, env);
  if (pathname === '/api/admin/auth/google' && method === 'POST') return handleGoogleLogin(req, env);

  // Từ đây trở xuống bắt buộc đăng nhập
  if (!env.SESSION_SECRET?.trim()) return missingSessionSecret();
  if (!(await isAdmin(req, env))) {
    return respond(
      {
        success: false,
        authErrorCode: 'ADMIN_SESSION_EXPIRED',
        message: 'Phiên quản trị không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      },
      401,
    );
  }

  if (pathname === '/api/admin/leads' && method === 'GET') return handleListLeads(env);

  const leadMatch = pathname.match(/^\/api\/admin\/leads\/([^/]+)$/);
  if (leadMatch && method === 'PATCH') {
    return handleUpdateLead(req, env, decodeURIComponent(leadMatch[1]).trim());
  }

  if (pathname === '/api/admin/packages' && method === 'GET') return handleListPackages(env);
  if (pathname === '/api/admin/packages' && method === 'PUT') return handleSavePackage(req, env);
  if (pathname === '/api/admin/activity' && method === 'GET') return handleActivity(env);

  if (pathname === '/api/admin/apps-script-source' && method === 'GET') {
    return respond({ source: appsScriptSource });
  }

  if (pathname === '/api/sheets/status' && method === 'GET') {
    return respond({ status: sheetsStatus(env), emailStatus: await emailStatus(env) });
  }

  if (pathname === '/api/sheets/session' && method === 'POST') {
    const googleToken = bearer(req);
    if (!googleToken) return respond({ message: 'Thiếu token xác thực Google.' }, 401);
    try {
      const identity = await verifyGoogleAccessToken(googleToken);
      return respond({
        status: sheetsStatus(env, identity.email || null),
        emailStatus: await emailStatus(env),
        email: identity.email,
      });
    } catch (err) {
      return respond(
        { message: err instanceof Error ? err.message : 'Không thể xác thực phiên Google.' },
        401,
      );
    }
  }

  if (pathname === '/api/admin/email-settings' && method === 'GET') {
    return respond({ emailStatus: await emailStatus(env) });
  }

  if (pathname === '/api/admin/email-settings' && method === 'PUT') {
    const blocked = requireAppsScript(env);
    if (blocked) return blocked;
    let body: { enabled?: unknown; recipientEmail?: unknown } = {};
    try {
      body = (await req.json()) ?? {};
    } catch {
      return respond({ message: 'Dữ liệu cài đặt email không hợp lệ.' }, 400);
    }
    const payload: Record<string, unknown> = {};
    if (typeof body.enabled === 'boolean') payload.enabled = body.enabled;
    if (typeof body.recipientEmail === 'string') payload.recipientEmail = body.recipientEmail.trim().slice(0, 300);
    try {
      const status = await callAppsScript<AdminEmailNotificationStatus>(env, 'updateEmailSettings', payload);
      return respond({
        emailStatus: status,
        message: status.enabled
          ? `Đã lưu cấu hình gửi email tự động đến ${status.recipientEmail}.`
          : 'Đã tạm tắt gửi email thông báo tự động cho quản trị viên.',
      });
    } catch (err) {
      return respond(
        {
          message: err instanceof Error ? err.message : 'Không thể lưu cấu hình email quản trị.',
          emailStatus: await emailStatus(env),
        },
        400,
      );
    }
  }

  if (pathname === '/api/admin/email-test' && method === 'POST') {
    const blocked = requireAppsScript(env);
    if (blocked) return blocked;
    try {
      const status = await callAppsScript<AdminEmailNotificationStatus>(env, 'sendTestEmail');
      return respond({
        emailStatus: status,
        message: `Đã gửi email kiểm tra thành công tới ${status.recipientEmail}.`,
      });
    } catch (err) {
      return respond(
        {
          message: err instanceof Error ? `Không thể gửi email kiểm tra: ${err.message}` : 'Không thể gửi email kiểm tra.',
          emailStatus: await emailStatus(env),
        },
        502,
      );
    }
  }

  if (
    method === 'POST' &&
    ['/api/sheets/create', '/api/sheets/connect', '/api/sheets/pull', '/api/sheets/push', '/api/sheets/disconnect'].includes(
      pathname,
    )
  ) {
    return respond({ message: NOT_ON_CLOUDFLARE, status: sheetsStatus(env) }, 501);
  }

  return respond({ success: false, message: 'Không tìm thấy endpoint API.' }, 404);
}
