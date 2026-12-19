import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  SlidingWindowRateLimiter,
  isValidLeadStatus,
  validateLeadInput,
} from './src/lib/validation.ts';
import {
  createSessionToken,
  hashPasscode,
  verifyPasscodeHash,
  verifyPlainPasscodeConstantTime,
  verifySessionToken,
} from './src/server/auth.ts';
import {
  GoogleSheetsApiError,
  verifyGoogleAccessToken,
} from './src/server/googleSheetsClient.ts';
import { createRepository } from './src/server/repository.ts';
import type { LeadFormInput, PackageItem } from './src/types/vnpt.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_ADMIN_GOOGLE_EMAIL = 'lekhiem90@gmail.com';

async function startServer() {
  const app = express();
  const repo = createRepository();

  // Rate limiters: lead registration (10 req / 10 min per IP), admin auth (15 req / 15 min per IP)
  const leadRateLimiter = new SlidingWindowRateLimiter(10, 10 * 60 * 1000);
  const authRateLimiter = new SlidingWindowRateLimiter(15, 15 * 60 * 1000);

  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  const getClientIp = (req: express.Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || 'unknown';
  };

  const extractBearerToken = (req: express.Request): string => {
    const authHeader = req.headers.authorization || '';
    return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  };

  const extractGoogleTokenFromRequest = (req: express.Request): string => {
    const dedicated = req.headers['x-google-access-token'];
    if (typeof dedicated === 'string' && dedicated.trim()) {
      return dedicated.trim();
    }
    return '';
  };

  // Never allow public CDNs, proxies, or browsers to cache admin auth or CRM responses
  app.use(['/api/admin', '/api/sheets'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Middleware for protected sales/admin endpoints
  const requireAdminAuth: express.RequestHandler = (req, res, next) => {
    const adminHeader = req.headers['x-admin-token'];
    const token =
      typeof adminHeader === 'string' && adminHeader.trim()
        ? adminHeader.trim()
        : extractBearerToken(req);

    if (!verifySessionToken(token)) {
      res.status(401).json({
        success: false,
        authErrorCode: 'ADMIN_SESSION_EXPIRED',
        message: 'Phiên quản trị không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      });
      return;
    }
    next();
  };

  // ---------------- PUBLIC API ----------------

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', storage_mode: repo.mode });
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const cfg = await repo.getConfig();
      res.json({
        website_name: cfg.website_name,
        hotline: cfg.hotline,
        business_email: cfg.business_email,
        default_lead_status: cfg.default_lead_status,
        partner_notice: cfg.partner_notice,
        storage_mode: cfg.storage_mode ?? repo.mode,
      });
    } catch {
      res.status(500).json({ message: 'Không thể tải cấu hình dịch vụ.' });
    }
  });

  app.get('/api/packages', async (_req, res) => {
    try {
      const packages = await repo.getPackages(false);
      res.json({ packages });
    } catch {
      res.status(500).json({ message: 'Không thể tải danh sách gói cước.' });
    }
  });

  app.post('/api/leads', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<LeadFormInput>;

      // Honeypot anti-spam trap
      if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
        res.status(400).json({
          success: false,
          message: 'Yêu cầu không hợp lệ.',
        });
        return;
      }

      const clientIp = getClientIp(req);
      const rateCheck = leadRateLimiter.check(clientIp);
      if (!rateCheck.allowed) {
        res.status(429).json({
          success: false,
          message:
            'Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít phút.',
        });
        return;
      }

      const validation = validateLeadInput(body);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          message: 'Vui lòng kiểm tra lại thông tin đăng ký.',
          errors: validation.errors,
        });
        return;
      }

      const result = await repo.createLead({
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
      });

      res.status(result.duplicate ? 200 : 201).json({
        success: true,
        lead_id: result.lead.lead_id,
        created_at: result.lead.created_at,
        package_name: result.lead.package_name,
        duplicate: result.duplicate,
        synced_to_sheets: result.synced_to_sheets,
        email_notified: result.email_notified,
        message: result.duplicate
          ? 'Thông tin đăng ký của bạn đã được ghi nhận trước đó. Nhân viên VNPT sẽ liên hệ sớm nhất.'
          : 'Đăng ký tư vấn thành công! Thông tin của bạn đã được tiếp nhận, chuyên viên VNPT sẽ sớm liên hệ xác nhận.',
      });
    } catch {
      res.status(502).json({
        success: false,
        message:
          'Hệ thống tạm thời chưa thể lưu thông tin đăng ký. Dữ liệu bạn đã nhập vẫn được giữ nguyên, vui lòng nhấn gửi lại hoặc gọi Hotline.',
      });
    }
  });

  // ---------------- ADMIN AUTH & CRM API ----------------

  app.get('/api/admin/auth/status', async (_req, res) => {
    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const storedHash = await repo.getAdminPasscodeHash();
      res.json({
        configured: Boolean(envPasscode || storedHash),
        managedByEnv: Boolean(envPasscode),
        storage_mode: repo.mode,
        sheets_connected: repo.getSheetsStatus().connected,
      });
    } catch {
      res.status(500).json({ message: 'Không thể kiểm tra trạng thái xác thực quản trị.' });
    }
  });

  app.post('/api/admin/auth/google', async (req, res) => {
    const rateCheck = authRateLimiter.check(`google-login:${getClientIp(req)}`);
    if (!rateCheck.allowed) {
      res
        .status(429)
        .json({ success: false, message: 'Quá nhiều lượt thử đăng nhập. Vui lòng chờ.' });
      return;
    }

    const googleToken = extractBearerToken(req);
    if (!googleToken) {
      res.status(401).json({
        success: false,
        message: 'Thiếu token xác thực Google. Vui lòng nhấn Đăng nhập bằng Google.',
      });
      return;
    }

    try {
      const identity = await verifyGoogleAccessToken(googleToken);
      const allowedEmail = (process.env.ADMIN_GOOGLE_EMAIL?.trim() || DEFAULT_ADMIN_GOOGLE_EMAIL)
        .toLowerCase();

      if (!identity.email || !identity.emailVerified) {
        res.status(401).json({
          success: false,
          message: 'Tài khoản Google chưa xác minh email hợp lệ.',
        });
        return;
      }

      if (identity.email !== allowedEmail) {
        res.status(403).json({
          success: false,
          message: `Tài khoản ${identity.email} không có quyền quản trị hệ thống này. Vui lòng dùng tài khoản quản trị hoặc đăng nhập bằng mật khẩu quản trị.`,
        });
        return;
      }

      const sheetsStatus = repo.attachGoogleSession(googleToken, identity.email);
      const emailStatus = repo.getEmailNotificationStatus();
      const adminToken = createSessionToken('admin');
      res.json({
        success: true,
        token: adminToken,
        email: identity.email,
        sheetsStatus,
        emailStatus,
      });
    } catch (err) {
      const status = err instanceof GoogleSheetsApiError ? err.status : 401;
      res.status(status).json({
        success: false,
        message:
          err instanceof Error ? err.message : 'Không thể xác thực tài khoản Google lúc này.',
      });
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    try {
      const rateCheck = authRateLimiter.check(`setup:${getClientIp(req)}`);
      if (!rateCheck.allowed) {
        res.status(429).json({ success: false, message: 'Quá nhiều lượt thử. Vui lòng thử lại sau.' });
        return;
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const existingHash = await repo.getAdminPasscodeHash();
      if (envPasscode || existingHash) {
        res.status(409).json({
          success: false,
          alreadyConfigured: true,
          message: 'Mật khẩu quản trị đã được thiết lập. Vui lòng đăng nhập.',
        });
        return;
      }

      const passcode = String(req.body?.passcode ?? '').trim();
      if (passcode.length < 6 || passcode.length > 64) {
        res.status(400).json({
          success: false,
          message: 'Mật khẩu quản trị cần từ 6 đến 64 ký tự.',
        });
        return;
      }

      await repo.setAdminPasscodeHash(hashPasscode(passcode));
      const token = createSessionToken('admin');
      res.status(201).json({ success: true, token });
    } catch {
      res.status(500).json({
        success: false,
        message: 'Không thể thiết lập mật khẩu quản trị lúc này. Vui lòng thử lại.',
      });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const rateCheck = authRateLimiter.check(`login:${getClientIp(req)}`);
      if (!rateCheck.allowed) {
        res
          .status(429)
          .json({ success: false, message: 'Quá nhiều lượt đăng nhập sai. Vui lòng chờ.' });
        return;
      }

      const passcode = String(req.body?.passcode ?? '').trim();
      if (!passcode) {
        res.status(400).json({ success: false, message: 'Vui lòng nhập mật khẩu quản trị.' });
        return;
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        if (!verifyPlainPasscodeConstantTime(passcode, envPasscode)) {
          res.status(401).json({ success: false, message: 'Mật khẩu quản trị không chính xác.' });
          return;
        }
        res.json({ success: true, token: createSessionToken('admin') });
        return;
      }

      const storedHash = await repo.getAdminPasscodeHash();
      if (!storedHash) {
        res.status(400).json({
          success: false,
          needsSetup: true,
          message: 'Chưa thiết lập mật khẩu quản trị lần đầu.',
        });
        return;
      }

      if (!verifyPasscodeHash(passcode, storedHash)) {
        res.status(401).json({ success: false, message: 'Mật khẩu quản trị không chính xác.' });
        return;
      }

      res.json({ success: true, token: createSessionToken('admin') });
    } catch {
      res.status(500).json({
        success: false,
        message: 'Không thể xác thực mật khẩu quản trị lúc này. Vui lòng thử lại.',
      });
    }
  });

  app.get('/api/admin/leads', requireAdminAuth, async (_req, res) => {
    try {
      const leads = await repo.listLeads();
      res.json({ leads });
    } catch {
      res.status(500).json({ message: 'Không thể tải danh sách khách hàng.' });
    }
  });

  app.patch('/api/admin/leads/:leadId', requireAdminAuth, async (req, res) => {
    try {
      const leadId = String(req.params.leadId || '').trim();
      const { lead_status, assigned_to, follow_up_note } = req.body ?? {};
      if (lead_status !== undefined && !isValidLeadStatus(lead_status)) {
        res.status(400).json({ message: 'Trạng thái khách hàng không hợp lệ.' });
        return;
      }

      const googleToken = extractGoogleTokenFromRequest(req);
      const updated = await repo.updateLead(
        leadId,
        {
          lead_status,
          assigned_to: typeof assigned_to === 'string' ? assigned_to.slice(0, 80) : undefined,
          follow_up_note:
            typeof follow_up_note === 'string' ? follow_up_note.slice(0, 400) : undefined,
          actor: 'sales_admin',
        },
        googleToken || undefined,
      );

      if (!updated) {
        res.status(404).json({ message: 'Không tìm thấy mã đăng ký.' });
        return;
      }
      res.json({ lead: updated, sheetsStatus: repo.getSheetsStatus() });
    } catch (err) {
      if (err instanceof GoogleSheetsApiError) {
        res.status(err.status).json({
          message: err.message,
          sheetsStatus: repo.getSheetsStatus(),
        });
        return;
      }
      res.status(500).json({ message: 'Không thể cập nhật thông tin khách hàng.' });
    }
  });

  app.get('/api/admin/packages', requireAdminAuth, async (_req, res) => {
    try {
      const packages = await repo.getPackages(true);
      res.json({ packages });
    } catch {
      res.status(500).json({ message: 'Không thể tải cấu hình gói cước.' });
    }
  });

  app.put('/api/admin/packages', requireAdminAuth, async (req, res) => {
    try {
      const pkg = req.body as Partial<PackageItem>;
      if (!pkg?.package_code || !pkg?.package_name) {
        res.status(400).json({ message: 'Mã gói và tên gói cước là bắt buộc.' });
        return;
      }

      const googleToken = extractGoogleTokenFromRequest(req);
      const saved = await repo.savePackage(
        {
          package_code: String(pkg.package_code),
          package_name: String(pkg.package_name),
          download_speed: Number(pkg.download_speed) || 100,
          upload_speed: Number(pkg.upload_speed) || 100,
          monthly_price: Number(pkg.monthly_price) || 0,
          installation_fee: String(pkg.installation_fee || 'Theo chính sách khu vực'),
          equipment: String(pkg.equipment || ''),
          promotion: String(pkg.promotion || ''),
          target_customer: String(pkg.target_customer || ''),
          description: String(pkg.description || ''),
          segment:
            pkg.segment === 'BUSINESS' ? 'BUSINESS' : pkg.segment === 'SIM' ? 'SIM' : 'FAMILY',
          is_featured: Boolean(pkg.is_featured),
          is_sample: Boolean(pkg.is_sample),
          is_active: pkg.is_active !== false,
          display_order: Number(pkg.display_order) || 1,
        },
        'sales_admin',
        googleToken || undefined,
      );
      res.json({ package: saved, sheetsStatus: repo.getSheetsStatus() });
    } catch (err) {
      if (err instanceof GoogleSheetsApiError) {
        res.status(err.status).json({
          message: err.message,
          sheetsStatus: repo.getSheetsStatus(),
        });
        return;
      }
      res.status(500).json({ message: 'Không thể lưu thay đổi gói cước.' });
    }
  });

  app.get('/api/admin/activity', requireAdminAuth, async (_req, res) => {
    try {
      const logs = await repo.listActivityLogs(120);
      res.json({ logs });
    } catch {
      res.status(500).json({ message: 'Không thể tải nhật ký hoạt động.' });
    }
  });

  app.get('/api/admin/apps-script-source', requireAdminAuth, (_req, res) => {
    try {
      const scriptPath = path.resolve(__dirname, 'google-apps-script', 'Code.gs');
      const content = fs.readFileSync(scriptPath, 'utf8');
      res.json({ source: content });
    } catch {
      res.status(404).json({ message: 'Không tìm thấy tệp Google Apps Script.' });
    }
  });

  // ---------------- LIVE GOOGLE SHEETS OAUTH BACKEND API ----------------

  app.get('/api/sheets/status', requireAdminAuth, (_req, res) => {
    res.json({
      status: repo.getSheetsStatus(),
      emailStatus: repo.getEmailNotificationStatus(),
    });
  });

  app.get('/api/admin/email-settings', requireAdminAuth, (_req, res) => {
    res.json({ emailStatus: repo.getEmailNotificationStatus() });
  });

  app.put('/api/admin/email-settings', requireAdminAuth, (req, res) => {
    try {
      const enabled =
        typeof req.body?.enabled === 'boolean' ? Boolean(req.body.enabled) : undefined;
      const recipientEmail =
        typeof req.body?.recipientEmail === 'string'
          ? req.body.recipientEmail.trim()
          : undefined;
      const emailStatus = repo.updateEmailNotificationSettings(
        { enabled, recipientEmail },
        'admin',
      );
      res.json({
        emailStatus,
        message: emailStatus.enabled
          ? `Đã lưu cấu hình gửi email tự động đến ${emailStatus.recipientEmail}.`
          : 'Đã tạm tắt gửi email thông báo tự động cho quản trị viên.',
      });
    } catch (err) {
      res.status(400).json({
        message: err instanceof Error ? err.message : 'Không thể lưu cấu hình email quản trị.',
      });
    }
  });

  app.post('/api/admin/email-test', requireAdminAuth, async (req, res) => {
    const googleToken =
      extractGoogleTokenFromRequest(req) || extractBearerToken(req) || undefined;
    try {
      const result = await repo.sendTestAdminEmail(googleToken);
      res.json({
        emailStatus: result.status,
        messageId: result.messageId,
        message: `Đã gửi email kiểm tra thành công tới ${result.status.recipientEmail}.`,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 500;
      res.status(statusCode).json({
        message:
          err instanceof Error ? err.message : 'Không thể gửi email kiểm tra qua Gmail lúc này.',
        emailStatus: repo.getEmailNotificationStatus(),
      });
    }
  });

  app.post('/api/sheets/session', requireAdminAuth, async (req, res) => {
    const googleToken = extractBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ message: 'Thiếu token xác thực Google.' });
      return;
    }

    try {
      const identity = await verifyGoogleAccessToken(googleToken);
      const status = repo.attachGoogleSession(googleToken, identity.email || null);
      res.json({
        status,
        emailStatus: repo.getEmailNotificationStatus(),
        email: identity.email,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 401;
      res.status(statusCode).json({
        message:
          err instanceof Error ? err.message : 'Không thể xác thực phiên Google.',
      });
    }
  });

  app.post('/api/sheets/create', requireAdminAuth, async (req, res) => {
    const googleToken = extractBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ message: 'Vui lòng đăng nhập Google trước khi tạo Google Sheet.' });
      return;
    }

    try {
      const identity = await verifyGoogleAccessToken(googleToken);
      const title = String(
        req.body?.title ?? 'VNPT Fiber Internet – Quản trị Gói cước & Khách hàng',
      ).trim();
      const status = await repo.createAndLinkGoogleSheet(
        googleToken,
        title,
        identity.email || null,
      );
      res.status(201).json({
        status,
        message: `Đã tạo và kết nối Google Sheet "${status.spreadsheetTitle}" thành công.`,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 500;
      res.status(statusCode).json({
        message: err instanceof Error ? err.message : 'Không thể tạo Google Sheet mới.',
        status: repo.getSheetsStatus(),
      });
    }
  });

  app.post('/api/sheets/connect', requireAdminAuth, async (req, res) => {
    const googleToken = extractBearerToken(req);
    if (!googleToken) {
      res.status(401).json({ message: 'Vui lòng đăng nhập Google trước khi liên kết Sheet.' });
      return;
    }

    const spreadsheetInput = String(req.body?.spreadsheetIdOrUrl ?? '').trim();
    if (!spreadsheetInput) {
      res.status(400).json({ message: 'Vui lòng dán đường dẫn hoặc ID của Google Sheet.' });
      return;
    }

    try {
      const identity = await verifyGoogleAccessToken(googleToken);
      const result = await repo.connectExistingGoogleSheet(
        googleToken,
        spreadsheetInput,
        identity.email || null,
      );
      res.json({
        ...result,
        message: `Đã liên kết Google Sheet "${result.status.spreadsheetTitle}" (${result.pulledPackages} gói cước, ${result.pulledLeads} đơn đăng ký).`,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 500;
      res.status(statusCode).json({
        message: err instanceof Error ? err.message : 'Không thể kết nối Google Sheet.',
        status: repo.getSheetsStatus(),
      });
    }
  });

  app.post('/api/sheets/pull', requireAdminAuth, async (req, res) => {
    const googleToken = extractBearerToken(req) || undefined;
    try {
      const result = await repo.pullFromGoogleSheet(googleToken);
      res.json({
        ...result,
        message: `Đã đồng bộ từ Google Sheet (${result.packagesCount} gói cước, ${result.leadsCount} đơn đăng ký).`,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 500;
      res.status(statusCode).json({
        message: err instanceof Error ? err.message : 'Không thể tải dữ liệu từ Google Sheet.',
        status: repo.getSheetsStatus(),
      });
    }
  });

  app.post('/api/sheets/push', requireAdminAuth, async (req, res) => {
    const googleToken = extractBearerToken(req) || undefined;
    try {
      const result = await repo.pushToGoogleSheet(googleToken);
      res.json({
        ...result,
        message: `Đã đẩy ${result.pushedPackages} gói cước và ${result.pushedLeads} đơn đăng ký chờ đồng bộ lên Google Sheet.`,
      });
    } catch (err) {
      const statusCode = err instanceof GoogleSheetsApiError ? err.status : 500;
      res.status(statusCode).json({
        message: err instanceof Error ? err.message : 'Không thể đẩy dữ liệu lên Google Sheet.',
        status: repo.getSheetsStatus(),
      });
    }
  });

  app.post('/api/sheets/disconnect', requireAdminAuth, (_req, res) => {
    const status = repo.disconnectGoogleSheet();
    res.json({
      status,
      message: 'Đã ngắt kết nối Google Sheet khỏi hệ thống.',
    });
  });

  // ---------------- FRONTEND SERVING ----------------

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ success: false, message: 'Không tìm thấy endpoint API.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VNPT Fiber server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
