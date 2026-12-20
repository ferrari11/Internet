/**
 * Cloudflare Worker – backend API cho landing page VNPT Fiber.
 *
 * Thay thế phần API công khai của server.ts (Express) khi chạy trên Cloudflare:
 *   GET  /api/health
 *   GET  /api/config
 *   GET  /api/packages
 *   POST /api/leads
 *
 * Nguồn dữ liệu (giống GoogleAppsScriptBridgeRepository trong src/server/repository.ts):
 *   - Nếu có GOOGLE_APPS_SCRIPT_URL + GOOGLE_APPS_SCRIPT_SECRET: đọc/ghi qua Google Apps Script (Google Sheet).
 *   - Nếu không: gói cước & cấu hình lấy từ dữ liệu mẫu src/server/seedData.ts;
 *     đăng ký (lead) trả lỗi 503 vì không có nơi lưu – không giả vờ thành công.
 *
 * Cổng quản trị (/api/admin/*, /api/sheets/*) phụ thuộc file cục bộ và phiên trong bộ nhớ
 * của Express nên CHƯA được hỗ trợ trên Workers – trả 503 kèm thông báo rõ ràng.
 */
import { DEFAULT_SITE_CONFIG, SAMPLE_PACKAGES } from '../src/server/seedData.ts';
import { SlidingWindowRateLimiter, validateLeadInput } from '../src/lib/validation.ts';
import type { LeadFormInput, PackageItem, SiteConfig } from '../src/types/vnpt.ts';

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
  GOOGLE_APPS_SCRIPT_URL?: string;
  GOOGLE_APPS_SCRIPT_SECRET?: string;
}

interface CreateLeadResult {
  duplicate?: boolean;
  lead: {
    lead_id: string;
    created_at: string;
    package_name?: string;
  };
}

const ALLOWED_APPS_SCRIPT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

// Giới hạn tần suất theo từng isolate (best-effort, giống server.ts: 10 lượt / 10 phút / IP).
const leadRateLimiter = new SlidingWindowRateLimiter(10, 10 * 60 * 1000);

const NO_STORE = { 'Cache-Control': 'no-store' };

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers });
}

function getAppsScript(env: Env): { url: string; secret: string } | null {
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

async function callAppsScript<T>(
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

function activeSamplePackages(): PackageItem[] {
  return SAMPLE_PACKAGES.filter((p) => p.is_active !== false).sort(
    (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0),
  );
}

async function getPackages(env: Env): Promise<PackageItem[]> {
  if (getAppsScript(env)) {
    try {
      const remote = await callAppsScript<PackageItem[]>(env, 'getPackages', {
        includeInactive: false,
      });
      if (Array.isArray(remote) && remote.length > 0) return remote;
    } catch (err) {
      console.error('getPackages qua Apps Script lỗi, dùng dữ liệu mẫu:', err);
    }
  }
  return activeSamplePackages();
}

async function getConfig(env: Env): Promise<SiteConfig & { storage_mode: string }> {
  const mode = getAppsScript(env) ? 'google_sheets' : 'seed_data';
  if (mode === 'google_sheets') {
    try {
      const remote = await callAppsScript<SiteConfig>(env, 'getConfig');
      if (remote && remote.website_name) {
        return { ...DEFAULT_SITE_CONFIG, ...remote, storage_mode: mode };
      }
    } catch (err) {
      console.error('getConfig qua Apps Script lỗi, dùng cấu hình mặc định:', err);
    }
  }
  return { ...DEFAULT_SITE_CONFIG, storage_mode: mode };
}

async function handleCreateLead(req: Request, env: Env): Promise<Response> {
  let body: Partial<LeadFormInput> & { honeypot?: string; idempotency_key?: string };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return json({ success: false, message: 'Yêu cầu không hợp lệ.' }, 400);
  }

  // Bẫy chống spam
  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    return json({ success: false, message: 'Yêu cầu không hợp lệ.' }, 400);
  }

  const clientIp = req.headers.get('CF-Connecting-IP') || 'unknown';
  if (!leadRateLimiter.check(clientIp).allowed) {
    return json(
      {
        success: false,
        message: 'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít phút.',
      },
      429,
    );
  }

  const validation = validateLeadInput(body);
  if (!validation.valid) {
    return json(
      {
        success: false,
        message: 'Vui lòng kiểm tra lại thông tin đăng ký.',
        errors: validation.errors,
      },
      400,
    );
  }

  if (!getAppsScript(env)) {
    return json(
      {
        success: false,
        message:
          'Hệ thống tạm thời chưa thể lưu thông tin đăng ký. Vui lòng gọi Hotline để được hỗ trợ.',
      },
      503,
    );
  }

  const lead = {
    full_name: String(body.full_name).trim(),
    phone: validation.normalizedPhone,
    province: String(body.province).trim(),
    ward: String(body.ward ?? '').trim(),
    installation_address: String(body.installation_address).trim(),
    package_code: String(body.package_code).trim(),
    customer_type: String(body.customer_type ?? 'Hộ gia đình').trim(),
    note: String(body.note ?? '').trim(),
    consent: true,
    source: String(body.source ?? 'landing_direct').trim().slice(0, 80),
    campaign: String(body.campaign ?? 'vnpt_fiber_organic').trim().slice(0, 80),
    idempotency_key: String(body.idempotency_key ?? '').trim().slice(0, 80),
  };

  try {
    const result = await callAppsScript<CreateLeadResult>(env, 'createLead', { lead });
    const duplicate = Boolean(result.duplicate);
    return json(
      {
        success: true,
        lead_id: result.lead.lead_id,
        created_at: result.lead.created_at,
        package_name: result.lead.package_name,
        duplicate,
        synced_to_sheets: true,
        email_notified: false,
        message: duplicate
          ? 'Thông tin đăng ký của bạn đã được ghi nhận trước đó. Nhân viên VNPT sẽ liên hệ sớm nhất.'
          : 'Đăng ký tư vấn thành công! Thông tin của bạn đã được tiếp nhận, chuyên viên VNPT sẽ sớm liên hệ xác nhận.',
      },
      duplicate ? 200 : 201,
    );
  } catch (err) {
    console.error('createLead qua Apps Script lỗi:', err);
    return json(
      {
        success: false,
        message:
          'Hệ thống tạm thời chưa thể lưu thông tin đăng ký. Dữ liệu bạn đã nhập vẫn được giữ nguyên, vui lòng nhấn gửi lại hoặc gọi Hotline.',
      },
      502,
    );
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(req);
    }

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        return json({ status: 'ok', storage_mode: getAppsScript(env) ? 'google_sheets' : 'seed_data' });
      }

      if (pathname === '/api/config' && req.method === 'GET') {
        const cfg = await getConfig(env);
        return json({
          website_name: cfg.website_name,
          hotline: cfg.hotline,
          business_email: cfg.business_email,
          default_lead_status: cfg.default_lead_status,
          partner_notice: cfg.partner_notice,
          storage_mode: cfg.storage_mode,
        });
      }

      if (pathname === '/api/packages' && req.method === 'GET') {
        return json({ packages: await getPackages(env) });
      }

      if (pathname === '/api/leads' && req.method === 'POST') {
        return await handleCreateLead(req, env);
      }

      if (pathname.startsWith('/api/admin') || pathname.startsWith('/api/sheets')) {
        return json(
          {
            success: false,
            message:
              'Cổng quản trị chưa được hỗ trợ trên bản triển khai Cloudflare. Vui lòng quản lý dữ liệu trực tiếp trên Google Sheet.',
          },
          503,
          NO_STORE,
        );
      }

      return json({ success: false, message: 'Không tìm thấy endpoint API.' }, 404);
    } catch (err) {
      console.error('Lỗi xử lý API:', err);
      return json({ success: false, message: 'Lỗi máy chủ.' }, 500);
    }
  },
};