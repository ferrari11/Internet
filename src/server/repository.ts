import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityLogRecord,
  AdminEmailNotificationStatus,
  GoogleSheetsConnectionStatus,
  LeadFormInput,
  LeadRecord,
  LeadStatus,
  PackageItem,
  SiteConfig,
} from '../types/vnpt.ts';
import {
  buildDuplicateFingerprint,
  generateLeadId,
  normalizeVietnamPhone,
  sanitizeSpreadsheetCell,
} from '../lib/validation.ts';
import {
  buildLeadNotificationEmail,
  buildTestNotificationEmail,
  isValidEmailAddress,
} from '../lib/adminEmailBuilder.ts';
import { DEFAULT_SITE_CONFIG, SAMPLE_PACKAGES } from './seedData.ts';
import {
  GoogleSheetsApiError,
  appendActivityToSheet,
  appendLeadToSheet,
  createVnptSpreadsheet,
  ensureRequiredTabs,
  readActivityFromSheet,
  readLeadsFromSheet,
  readPackagesFromSheet,
  updateLeadInSheet,
  upsertPackageInSheet,
  writeAllPackagesToSheet,
} from './googleSheetsClient.ts';
import { sendViaGmailApi } from './gmailClient.ts';

export interface CreateLeadResult {
  lead: LeadRecord;
  duplicate: boolean;
  synced_to_sheets: boolean;
  email_notified: boolean;
}

export interface LeadUpdateInput {
  lead_status?: LeadStatus;
  assigned_to?: string;
  follow_up_note?: string;
  actor?: string;
}

export interface PersistedSheetsConnection {
  spreadsheetId: string | null;
  spreadsheetTitle: string | null;
  spreadsheetUrl: string | null;
  connectedEmail: string | null;
  lastSyncedAt: string | null;
  syncedLeadIds: string[];
}

export interface PersistedEmailNotifications {
  enabled: boolean;
  recipientEmail: string;
  lastSentAt: string | null;
  lastError: string | null;
  sentCount: number;
}

export interface LeadDatabaseRepository {
  readonly mode: 'google_sheets_oauth' | 'google_sheets' | 'local_sheets_mirror';
  getPackages(includeInactive?: boolean): Promise<PackageItem[]>;
  savePackage(pkg: PackageItem, actor?: string, googleAccessToken?: string): Promise<PackageItem>;
  getConfig(): Promise<SiteConfig>;
  createLead(input: LeadFormInput): Promise<CreateLeadResult>;
  listLeads(): Promise<LeadRecord[]>;
  updateLead(
    leadId: string,
    patch: LeadUpdateInput,
    googleAccessToken?: string,
  ): Promise<LeadRecord | null>;
  listActivityLogs(limit?: number): Promise<ActivityLogRecord[]>;
  getAdminPasscodeHash(): Promise<string | null>;
  setAdminPasscodeHash(hash: string): Promise<void>;
  // Live Google Sheets OAuth Backend Controls
  getSheetsStatus(): GoogleSheetsConnectionStatus;
  attachGoogleSession(accessToken: string, email?: string | null): GoogleSheetsConnectionStatus;
  clearGoogleSession(): void;
  createAndLinkGoogleSheet(
    accessToken: string,
    title: string,
    email: string | null,
  ): Promise<GoogleSheetsConnectionStatus>;
  connectExistingGoogleSheet(
    accessToken: string,
    spreadsheetIdOrUrl: string,
    email: string | null,
  ): Promise<{
    status: GoogleSheetsConnectionStatus;
    pulledPackages: number;
    pulledLeads: number;
  }>;
  pullFromGoogleSheet(accessToken?: string): Promise<{
    status: GoogleSheetsConnectionStatus;
    packagesCount: number;
    leadsCount: number;
  }>;
  pushToGoogleSheet(accessToken?: string): Promise<{
    status: GoogleSheetsConnectionStatus;
    pushedPackages: number;
    pushedLeads: number;
  }>;
  disconnectGoogleSheet(): GoogleSheetsConnectionStatus;
  // Admin Email Notifications (Gmail API)
  getEmailNotificationStatus(): AdminEmailNotificationStatus;
  updateEmailNotificationSettings(
    patch: { enabled?: boolean; recipientEmail?: string },
    actor?: string,
  ): AdminEmailNotificationStatus;
  sendTestAdminEmail(
    googleAccessToken?: string,
  ): Promise<{ status: AdminEmailNotificationStatus; messageId: string }>;
}

interface LocalStoreSchema {
  packages: PackageItem[];
  leads: LeadRecord[];
  config: SiteConfig;
  activity_log: ActivityLogRecord[];
  idempotency_index: Record<string, string>;
  admin_passcode_hash?: string | null;
  sheets_connection?: PersistedSheetsConnection;
  email_notifications?: PersistedEmailNotifications;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'vnpt-sheets-db.json');
const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const LIVE_PACKAGES_TTL_MS = 15 * 1000; // 15 seconds

function getDefaultAdminNotificationEmail(): string {
  return (
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    process.env.ADMIN_GOOGLE_EMAIL?.trim() ||
    'lekhiem90@gmail.com'
  );
}

function createDefaultEmailNotifications(): PersistedEmailNotifications {
  return {
    enabled: true,
    recipientEmail: getDefaultAdminNotificationEmail(),
    lastSentAt: null,
    lastError: null,
    sentCount: 0,
  };
}

const EMPTY_SHEETS_CONNECTION: PersistedSheetsConnection = {
  spreadsheetId: null,
  spreadsheetTitle: null,
  spreadsheetUrl: null,
  connectedEmail: null,
  lastSyncedAt: null,
  syncedLeadIds: [],
};

function ensureSafeDataPath(target: string): string {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path outside data directory.');
  }
  return resolved;
}

export class LocalSheetsMirrorRepository implements LeadDatabaseRepository {
  private store: LocalStoreSchema;
  // Strictly in-memory Google OAuth access token (never written to disk)
  private liveGoogleToken: string | null = null;
  private tokenExpired = false;
  private lastSyncError: string | null = null;
  private lastPackagesFetchAt = 0;

  constructor() {
    this.store = this.loadStore();
  }

  get mode(): 'google_sheets_oauth' | 'local_sheets_mirror' {
    return this.store.sheets_connection?.spreadsheetId
      ? 'google_sheets_oauth'
      : 'local_sheets_mirror';
  }

  private get sheetsConn(): PersistedSheetsConnection {
    if (!this.store.sheets_connection) {
      this.store.sheets_connection = { ...EMPTY_SHEETS_CONNECTION, syncedLeadIds: [] };
    }
    return this.store.sheets_connection;
  }

  private get emailNotif(): PersistedEmailNotifications {
    if (!this.store.email_notifications) {
      this.store.email_notifications = createDefaultEmailNotifications();
    }
    return this.store.email_notifications;
  }

  private loadStore(): LocalStoreSchema {
    try {
      const safeFile = ensureSafeDataPath(DATA_FILE);
      if (fs.existsSync(safeFile)) {
        const raw = fs.readFileSync(safeFile, 'utf8');
        const parsed = JSON.parse(raw) as Partial<LocalStoreSchema>;
        const legacySamplePresent =
          !parsed.sheets_connection?.spreadsheetId &&
          Array.isArray(parsed.packages) &&
          parsed.packages.some(
            (p) =>
              p.package_code.startsWith('SAMPLE-') ||
              /\(mẫu\)/i.test(p.package_name || ''),
          );
        let loadedPackages =
          !legacySamplePresent && Array.isArray(parsed.packages) && parsed.packages.length > 0
            ? parsed.packages
            : [...SAMPLE_PACKAGES];
        const existingCodes = new Set(loadedPackages.map((p) => p.package_code));
        const missingDefaults = SAMPLE_PACKAGES.filter((p) => !existingCodes.has(p.package_code));
        if (missingDefaults.length > 0 && !parsed.sheets_connection?.spreadsheetId) {
          loadedPackages = [...loadedPackages, ...missingDefaults];
        }
        const cleanedPartnerNotice =
          parsed.config?.partner_notice &&
          !/dữ liệu mẫu tham khảo/i.test(parsed.config.partner_notice)
            ? parsed.config.partner_notice
            : DEFAULT_SITE_CONFIG.partner_notice;
        return {
          packages: loadedPackages,
          leads: Array.isArray(parsed.leads) ? parsed.leads : [],
          config: parsed.config
            ? {
                ...DEFAULT_SITE_CONFIG,
                ...parsed.config,
                hotline:
                  parsed.config.hotline &&
                  parsed.config.hotline.replace(/\s+/g, '') !== '18001166'
                    ? parsed.config.hotline
                    : DEFAULT_SITE_CONFIG.hotline,
                partner_notice: cleanedPartnerNotice,
              }
            : { ...DEFAULT_SITE_CONFIG },
          activity_log: Array.isArray(parsed.activity_log) ? parsed.activity_log : [],
          idempotency_index: parsed.idempotency_index ?? {},
          admin_passcode_hash: parsed.admin_passcode_hash ?? null,
          sheets_connection: parsed.sheets_connection
            ? {
                ...EMPTY_SHEETS_CONNECTION,
                ...parsed.sheets_connection,
                syncedLeadIds: Array.isArray(parsed.sheets_connection.syncedLeadIds)
                  ? parsed.sheets_connection.syncedLeadIds
                  : [],
              }
            : { ...EMPTY_SHEETS_CONNECTION, syncedLeadIds: [] },
          email_notifications: parsed.email_notifications
            ? {
                ...createDefaultEmailNotifications(),
                ...parsed.email_notifications,
              }
            : createDefaultEmailNotifications(),
        };
      }
    } catch {
      // Fallback to fresh seed store if file is unreadable
    }

    const initial: LocalStoreSchema = {
      packages: [...SAMPLE_PACKAGES],
      leads: [],
      config: { ...DEFAULT_SITE_CONFIG },
      activity_log: [],
      idempotency_index: {},
      admin_passcode_hash: null,
      sheets_connection: { ...EMPTY_SHEETS_CONNECTION, syncedLeadIds: [] },
      email_notifications: createDefaultEmailNotifications(),
    };
    this.persistStore(initial);
    return initial;
  }

  private persistStore(nextStore: LocalStoreSchema): void {
    try {
      const safeFile = ensureSafeDataPath(DATA_FILE);
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(safeFile, JSON.stringify(nextStore, null, 2), 'utf8');
    } catch (err) {
      console.warn(
        'Warning: Could not persist local store to disk:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  private appendActivity(
    leadId: string,
    type: string,
    content: string,
    createdBy: string,
  ): ActivityLogRecord {
    const record: ActivityLogRecord = {
      activity_id: `ACT-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      lead_id: leadId,
      activity_type: type,
      activity_content: sanitizeSpreadsheetCell(content),
      created_at: new Date().toISOString(),
      created_by: sanitizeSpreadsheetCell(createdBy),
    };
    this.store.activity_log.unshift(record);
    if (this.store.activity_log.length > 500) {
      this.store.activity_log = this.store.activity_log.slice(0, 500);
    }
    return record;
  }

  private resolveToken(explicitToken?: string): string | null {
    const cleaned = explicitToken?.trim();
    if (cleaned) {
      this.liveGoogleToken = cleaned;
      this.tokenExpired = false;
      return cleaned;
    }
    return this.liveGoogleToken;
  }

  private handleSheetsError(err: unknown): void {
    if (err instanceof GoogleSheetsApiError && err.status === 401) {
      this.tokenExpired = true;
      this.liveGoogleToken = null;
      this.lastSyncError =
        'Phiên Google Sheets đã hết hạn. Hãy đăng nhập lại Google để tiếp tục đồng bộ.';
    } else {
      this.lastSyncError =
        err instanceof Error ? err.message : 'Không thể đồng bộ Google Sheets lúc này.';
    }
  }

  getSheetsStatus(): GoogleSheetsConnectionStatus {
    const conn = this.sheetsConn;
    const syncedSet = new Set(conn.syncedLeadIds);
    const pendingLeadsCount = conn.spreadsheetId
      ? this.store.leads.filter((lead) => !syncedSet.has(lead.lead_id)).length
      : 0;

    return {
      connected: Boolean(conn.spreadsheetId),
      hasLiveToken: Boolean(this.liveGoogleToken),
      tokenExpired: this.tokenExpired,
      spreadsheetId: conn.spreadsheetId,
      spreadsheetTitle: conn.spreadsheetTitle,
      spreadsheetUrl: conn.spreadsheetUrl,
      connectedEmail: conn.connectedEmail,
      lastSyncedAt: conn.lastSyncedAt,
      lastSyncError: this.lastSyncError,
      pendingLeadsCount,
    };
  }

  attachGoogleSession(accessToken: string, email?: string | null): GoogleSheetsConnectionStatus {
    this.liveGoogleToken = accessToken.trim();
    this.tokenExpired = false;
    this.lastSyncError = null;
    this.emailNotif.lastError = null;
    if (email) {
      this.sheetsConn.connectedEmail = email;
      if (!this.emailNotif.recipientEmail) {
        this.emailNotif.recipientEmail = email;
      }
    }
    this.persistStore(this.store);
    return this.getSheetsStatus();
  }

  clearGoogleSession(): void {
    this.liveGoogleToken = null;
  }

  getEmailNotificationStatus(): AdminEmailNotificationStatus {
    const cfg = this.emailNotif;
    return {
      enabled: Boolean(cfg.enabled),
      recipientEmail: cfg.recipientEmail || getDefaultAdminNotificationEmail(),
      gmailReady: Boolean(this.liveGoogleToken && !this.tokenExpired),
      connectedEmail: this.sheetsConn.connectedEmail,
      tokenExpired: this.tokenExpired,
      lastSentAt: cfg.lastSentAt,
      lastError: cfg.lastError,
      sentCount: cfg.sentCount || 0,
    };
  }

  updateEmailNotificationSettings(
    patch: { enabled?: boolean; recipientEmail?: string },
    actor = 'admin',
  ): AdminEmailNotificationStatus {
    const cfg = this.emailNotif;
    if (typeof patch.enabled === 'boolean') {
      cfg.enabled = patch.enabled;
    }
    if (typeof patch.recipientEmail === 'string') {
      const trimmed = patch.recipientEmail.trim();
      if (!isValidEmailAddress(trimmed)) {
        throw new Error('Địa chỉ email quản trị không hợp lệ. Vui lòng kiểm tra lại.');
      }
      cfg.recipientEmail = trimmed;
    }
    cfg.lastError = null;
    this.appendActivity(
      'EMAIL_CONFIG',
      'EMAIL_SETTINGS_UPDATED',
      `Cập nhật thông báo email quản trị: ${cfg.enabled ? 'Bật' : 'Tắt'} (${cfg.recipientEmail})`,
      actor,
    );
    this.persistStore(this.store);
    return this.getEmailNotificationStatus();
  }

  async sendTestAdminEmail(
    googleAccessToken?: string,
  ): Promise<{ status: AdminEmailNotificationStatus; messageId: string }> {
    const cfg = this.emailNotif;
    if (!isValidEmailAddress(cfg.recipientEmail)) {
      throw new Error('Vui lòng nhập và lưu địa chỉ email quản trị hợp lệ trước khi gửi thử.');
    }
    const token = this.resolveToken(googleAccessToken);
    if (!token) {
      throw new GoogleSheetsApiError(
        401,
        'Vui lòng đăng nhập bằng Google trong mục Quản trị để cấp quyền gửi email qua Gmail.',
      );
    }

    try {
      const built = buildTestNotificationEmail({
        recipientEmail: cfg.recipientEmail,
        websiteName: this.store.config.website_name,
        hotline: this.store.config.hotline,
      });
      const result = await sendViaGmailApi(token, built.rawBase64Url);
      cfg.lastSentAt = new Date().toISOString();
      cfg.lastError = null;
      cfg.sentCount = (cfg.sentCount || 0) + 1;
      this.appendActivity(
        'EMAIL_TEST',
        'EMAIL_TEST_SENT',
        `Đã gửi email kiểm tra thành công tới ${cfg.recipientEmail}`,
        this.sheetsConn.connectedEmail || 'admin',
      );
      this.persistStore(this.store);
      return {
        status: this.getEmailNotificationStatus(),
        messageId: result.messageId,
      };
    } catch (err) {
      if (err instanceof GoogleSheetsApiError && err.status === 401) {
        this.tokenExpired = true;
        this.liveGoogleToken = null;
      }
      cfg.lastError =
        err instanceof Error ? err.message : 'Không thể gửi email kiểm tra qua Gmail.';
      this.persistStore(this.store);
      throw err;
    }
  }

  async createAndLinkGoogleSheet(
    accessToken: string,
    title: string,
    email: string | null,
  ): Promise<GoogleSheetsConnectionStatus> {
    const token = this.resolveToken(accessToken);
    if (!token) {
      throw new GoogleSheetsApiError(401, 'Vui lòng đăng nhập Google trước khi tạo Google Sheet.');
    }

    const summary = await createVnptSpreadsheet(
      token,
      title,
      this.store.packages,
      this.store.leads,
      this.store.activity_log,
    );

    const nowIso = new Date().toISOString();
    this.store.sheets_connection = {
      spreadsheetId: summary.spreadsheetId,
      spreadsheetTitle: summary.title,
      spreadsheetUrl: summary.spreadsheetUrl,
      connectedEmail: email || this.sheetsConn.connectedEmail,
      lastSyncedAt: nowIso,
      syncedLeadIds: this.store.leads.map((l) => l.lead_id),
    };
    this.lastSyncError = null;
    this.tokenExpired = false;
    this.lastPackagesFetchAt = Date.now();
    this.appendActivity(
      summary.spreadsheetId,
      'GOOGLE_SHEET_CREATED',
      `Tạo và kết nối Google Sheet "${summary.title}" (${this.store.packages.length} gói cước, ${this.store.leads.length} khách hàng)`,
      email || 'admin',
    );
    this.persistStore(this.store);
    return this.getSheetsStatus();
  }

  async connectExistingGoogleSheet(
    accessToken: string,
    spreadsheetIdOrUrl: string,
    email: string | null,
  ): Promise<{
    status: GoogleSheetsConnectionStatus;
    pulledPackages: number;
    pulledLeads: number;
  }> {
    const token = this.resolveToken(accessToken);
    if (!token) {
      throw new GoogleSheetsApiError(401, 'Vui lòng đăng nhập Google trước khi kết nối.');
    }

    const summary = await ensureRequiredTabs(token, spreadsheetIdOrUrl, {
      packages: this.store.packages,
      leads: this.store.leads,
      logs: this.store.activity_log,
    });

    const [remotePackages, remoteLeads, remoteLogs] = await Promise.all([
      readPackagesFromSheet(token, summary.spreadsheetId),
      readLeadsFromSheet(token, summary.spreadsheetId),
      readActivityFromSheet(token, summary.spreadsheetId).catch(() => [] as ActivityLogRecord[]),
    ]);

    if (remotePackages.length > 0) {
      this.store.packages = remotePackages;
    }

    // Merge remote leads with any local-only leads so nothing is ever lost
    const remoteLeadMap = new Map(remoteLeads.map((l) => [l.lead_id, l]));
    const localOnlyLeads = this.store.leads.filter((l) => !remoteLeadMap.has(l.lead_id));
    this.store.leads = [...localOnlyLeads, ...remoteLeads];

    if (remoteLogs.length > 0) {
      const existingActIds = new Set(this.store.activity_log.map((a) => a.activity_id));
      const mergedLogs = [
        ...this.store.activity_log,
        ...remoteLogs.filter((r) => !existingActIds.has(r.activity_id)),
      ].slice(0, 500);
      this.store.activity_log = mergedLogs;
    }

    const nowIso = new Date().toISOString();
    this.store.sheets_connection = {
      spreadsheetId: summary.spreadsheetId,
      spreadsheetTitle: summary.title,
      spreadsheetUrl: summary.spreadsheetUrl,
      connectedEmail: email || this.sheetsConn.connectedEmail,
      lastSyncedAt: nowIso,
      syncedLeadIds: remoteLeads.map((l) => l.lead_id),
    };
    this.lastSyncError = null;
    this.tokenExpired = false;
    this.lastPackagesFetchAt = Date.now();
    this.appendActivity(
      summary.spreadsheetId,
      'GOOGLE_SHEET_CONNECTED',
      `Kết nối Google Sheet "${summary.title}" (${remotePackages.length} gói cước, ${remoteLeads.length} đăng ký)`,
      email || 'admin',
    );
    this.persistStore(this.store);

    return {
      status: this.getSheetsStatus(),
      pulledPackages: remotePackages.length,
      pulledLeads: remoteLeads.length,
    };
  }

  async pullFromGoogleSheet(accessToken?: string): Promise<{
    status: GoogleSheetsConnectionStatus;
    packagesCount: number;
    leadsCount: number;
  }> {
    const conn = this.sheetsConn;
    const token = this.resolveToken(accessToken);
    if (!conn.spreadsheetId || !token) {
      throw new GoogleSheetsApiError(
        401,
        'Chưa kết nối Google Sheet hoặc phiên đăng nhập Google đã hết hạn.',
      );
    }

    try {
      const [remotePackages, remoteLeads, remoteLogs] = await Promise.all([
        readPackagesFromSheet(token, conn.spreadsheetId),
        readLeadsFromSheet(token, conn.spreadsheetId),
        readActivityFromSheet(token, conn.spreadsheetId).catch(() => [] as ActivityLogRecord[]),
      ]);

      if (remotePackages.length > 0) {
        this.store.packages = remotePackages;
      }

      const remoteLeadIds = new Set(remoteLeads.map((l) => l.lead_id));
      const unsyncedLocalLeads = this.store.leads.filter((l) => !remoteLeadIds.has(l.lead_id));
      this.store.leads = [...unsyncedLocalLeads, ...remoteLeads];

      if (remoteLogs.length > 0) {
        this.store.activity_log = remoteLogs.slice(0, 500);
      }

      conn.lastSyncedAt = new Date().toISOString();
      conn.syncedLeadIds = Array.from(remoteLeadIds);
      this.lastSyncError = null;
      this.tokenExpired = false;
      this.lastPackagesFetchAt = Date.now();
      this.persistStore(this.store);

      return {
        status: this.getSheetsStatus(),
        packagesCount: this.store.packages.length,
        leadsCount: remoteLeads.length,
      };
    } catch (err) {
      this.handleSheetsError(err);
      throw err;
    }
  }

  async pushToGoogleSheet(accessToken?: string): Promise<{
    status: GoogleSheetsConnectionStatus;
    pushedPackages: number;
    pushedLeads: number;
  }> {
    const conn = this.sheetsConn;
    const token = this.resolveToken(accessToken);
    if (!conn.spreadsheetId || !token) {
      throw new GoogleSheetsApiError(
        401,
        'Chưa kết nối Google Sheet hoặc phiên đăng nhập Google đã hết hạn.',
      );
    }

    try {
      await writeAllPackagesToSheet(token, conn.spreadsheetId, this.store.packages);

      const syncedSet = new Set(conn.syncedLeadIds);
      const pendingLeads = [...this.store.leads]
        .reverse()
        .filter((lead) => !syncedSet.has(lead.lead_id));

      for (const lead of pendingLeads) {
        await appendLeadToSheet(token, conn.spreadsheetId, lead);
        syncedSet.add(lead.lead_id);
      }

      conn.syncedLeadIds = Array.from(syncedSet);
      conn.lastSyncedAt = new Date().toISOString();
      this.lastSyncError = null;
      this.tokenExpired = false;
      this.lastPackagesFetchAt = Date.now();
      this.persistStore(this.store);

      return {
        status: this.getSheetsStatus(),
        pushedPackages: this.store.packages.length,
        pushedLeads: pendingLeads.length,
      };
    } catch (err) {
      this.handleSheetsError(err);
      throw err;
    }
  }

  disconnectGoogleSheet(): GoogleSheetsConnectionStatus {
    this.store.sheets_connection = { ...EMPTY_SHEETS_CONNECTION, syncedLeadIds: [] };
    this.liveGoogleToken = null;
    this.tokenExpired = false;
    this.lastSyncError = null;
    this.lastPackagesFetchAt = 0;
    this.persistStore(this.store);
    return this.getSheetsStatus();
  }

  async getPackages(includeInactive = false): Promise<PackageItem[]> {
    const conn = this.sheetsConn;
    const now = Date.now();
    if (
      conn.spreadsheetId &&
      this.liveGoogleToken &&
      now - this.lastPackagesFetchAt > LIVE_PACKAGES_TTL_MS
    ) {
      try {
        const remote = await readPackagesFromSheet(this.liveGoogleToken, conn.spreadsheetId);
        if (remote.length > 0) {
          this.store.packages = remote;
          conn.lastSyncedAt = new Date().toISOString();
          this.lastSyncError = null;
          this.lastPackagesFetchAt = now;
          this.persistStore(this.store);
        }
      } catch (err) {
        this.handleSheetsError(err);
      }
    }

    return this.store.packages
      .filter((pkg) => includeInactive || pkg.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }

  async savePackage(
    pkg: PackageItem,
    actor = 'admin',
    googleAccessToken?: string,
  ): Promise<PackageItem> {
    const sanitized: PackageItem = {
      ...pkg,
      package_code: sanitizeSpreadsheetCell(pkg.package_code).toUpperCase(),
      package_name: sanitizeSpreadsheetCell(pkg.package_name),
      installation_fee: sanitizeSpreadsheetCell(pkg.installation_fee),
      equipment: sanitizeSpreadsheetCell(pkg.equipment),
      promotion: sanitizeSpreadsheetCell(pkg.promotion),
      target_customer: sanitizeSpreadsheetCell(pkg.target_customer),
      description: sanitizeSpreadsheetCell(pkg.description),
      download_speed: Math.max(1, Math.round(Number(pkg.download_speed) || 100)),
      upload_speed: Math.max(1, Math.round(Number(pkg.upload_speed) || 100)),
      monthly_price: Math.max(0, Math.round(Number(pkg.monthly_price) || 0)),
      display_order: Math.max(1, Math.round(Number(pkg.display_order) || 1)),
    };

    const idx = this.store.packages.findIndex((p) => p.package_code === sanitized.package_code);
    if (idx >= 0) {
      this.store.packages[idx] = sanitized;
    } else {
      this.store.packages.push(sanitized);
    }

    const actRecord = this.appendActivity(
      sanitized.package_code,
      'PACKAGE_UPDATED',
      `Cập nhật gói cước ${sanitized.package_name} (${sanitized.monthly_price} đ/tháng)`,
      actor,
    );

    const conn = this.sheetsConn;
    const token = this.resolveToken(googleAccessToken);
    if (conn.spreadsheetId && token) {
      try {
        await upsertPackageInSheet(token, conn.spreadsheetId, sanitized);
        await appendActivityToSheet(token, conn.spreadsheetId, actRecord).catch(() => undefined);
        conn.lastSyncedAt = new Date().toISOString();
        this.lastSyncError = null;
        this.lastPackagesFetchAt = Date.now();
      } catch (err) {
        this.handleSheetsError(err);
        this.persistStore(this.store);
        throw err;
      }
    }

    this.persistStore(this.store);
    return sanitized;
  }

  async getConfig(): Promise<SiteConfig> {
    const conn = this.sheetsConn;
    return {
      ...this.store.config,
      storage_mode: this.mode,
      sheets_connected: Boolean(conn.spreadsheetId),
      sheets_title: conn.spreadsheetTitle,
    };
  }

  async createLead(input: LeadFormInput): Promise<CreateLeadResult> {
    const normalizedPhone = normalizeVietnamPhone(input.phone);
    const idempotencyKey = String(input.idempotency_key ?? '').trim();

    if (idempotencyKey && this.store.idempotency_index[idempotencyKey]) {
      const existingId = this.store.idempotency_index[idempotencyKey];
      const existing = this.store.leads.find((l) => l.lead_id === existingId);
      if (existing) {
        return {
          lead: existing,
          duplicate: true,
          synced_to_sheets: this.sheetsConn.syncedLeadIds.includes(existing.lead_id),
          email_notified: false,
        };
      }
    }

    const fingerprint = buildDuplicateFingerprint(normalizedPhone, input.package_code);
    const nowMs = Date.now();
    const recentDuplicate = this.store.leads.find((lead) => {
      const leadFp = buildDuplicateFingerprint(lead.phone, lead.package_code);
      if (leadFp !== fingerprint) return false;
      const createdMs = Date.parse(lead.created_at);
      return Number.isFinite(createdMs) && nowMs - createdMs <= DUPLICATE_COOLDOWN_MS;
    });

    if (recentDuplicate) {
      return {
        lead: recentDuplicate,
        duplicate: true,
        synced_to_sheets: this.sheetsConn.syncedLeadIds.includes(recentDuplicate.lead_id),
        email_notified: false,
      };
    }

    const IT_SERVICE_LABELS: Record<string, string> = {
      CNTT_VNPT_INVOICE: 'Hóa đơn điện tử VNPT Invoice',
      CNTT_VNPT_CA: 'Chữ ký số VNPT-CA / SmartCA',
      CNTT_COMBO_DN: 'Combo Doanh nghiệp (Fiber + Hóa đơn điện tử + Chữ ký số)',
      CNTT_COMBO_HKD: 'Combo Hộ kinh doanh (Hóa đơn điện tử + SmartCA)',
      TU_VAN_THEM: 'Chưa rõ – Nhờ nhân viên tư vấn gói phù hợp',
    };

    const matchedPkg = this.store.packages.find((p) => p.package_code === input.package_code);
    const resolvedPackageName =
      matchedPkg?.package_name || IT_SERVICE_LABELS[input.package_code] || input.package_code;
    const randomSeed = crypto.randomBytes(3).toString('hex').toUpperCase();
    const leadId = generateLeadId(new Date(nowMs), randomSeed);

    const record: LeadRecord = {
      lead_id: leadId,
      created_at: new Date(nowMs).toISOString(),
      full_name: sanitizeSpreadsheetCell(input.full_name),
      phone: normalizedPhone,
      province: sanitizeSpreadsheetCell(input.province),
      ward: sanitizeSpreadsheetCell(input.ward || ''),
      installation_address: sanitizeSpreadsheetCell(input.installation_address),
      package_code: sanitizeSpreadsheetCell(input.package_code),
      package_name: sanitizeSpreadsheetCell(resolvedPackageName),
      customer_type: sanitizeSpreadsheetCell(input.customer_type || 'Hộ gia đình'),
      note: sanitizeSpreadsheetCell(input.note || ''),
      source: sanitizeSpreadsheetCell(input.source || 'landing_direct'),
      campaign: sanitizeSpreadsheetCell(input.campaign || 'vnpt_fiber_organic'),
      consent: Boolean(input.consent),
      lead_status: this.store.config.default_lead_status || 'MOI_DANG_KY',
      assigned_to: '',
      last_contact_at: '',
      follow_up_note: '',
    };

    this.store.leads.unshift(record);
    if (idempotencyKey) {
      this.store.idempotency_index[idempotencyKey] = leadId;
    }

    const actRecord = this.appendActivity(
      leadId,
      'LEAD_CREATED',
      `Đăng ký mới gói ${record.package_name} tại ${record.province} (nguồn: ${record.source})`,
      'landing_page',
    );

    let syncedToSheets = false;
    const conn = this.sheetsConn;
    if (conn.spreadsheetId && this.liveGoogleToken) {
      try {
        await appendLeadToSheet(this.liveGoogleToken, conn.spreadsheetId, record);
        await appendActivityToSheet(this.liveGoogleToken, conn.spreadsheetId, actRecord).catch(
          () => undefined,
        );
        conn.syncedLeadIds = Array.from(new Set([...conn.syncedLeadIds, leadId]));
        conn.lastSyncedAt = new Date().toISOString();
        this.lastSyncError = null;
        syncedToSheets = true;
      } catch (err) {
        // Keep customer lead safely persisted locally even if Google token expired
        this.handleSheetsError(err);
      }
    }

    let emailNotified = false;
    const emailCfg = this.emailNotif;
    if (emailCfg.enabled && isValidEmailAddress(emailCfg.recipientEmail)) {
      if (this.liveGoogleToken) {
        try {
          const builtEmail = buildLeadNotificationEmail(record, {
            recipientEmail: emailCfg.recipientEmail,
            websiteName: this.store.config.website_name,
            hotline: this.store.config.hotline,
          });
          await sendViaGmailApi(this.liveGoogleToken, builtEmail.rawBase64Url);
          emailCfg.lastSentAt = new Date().toISOString();
          emailCfg.lastError = null;
          emailCfg.sentCount = (emailCfg.sentCount || 0) + 1;
          emailNotified = true;
          this.appendActivity(
            leadId,
            'EMAIL_SENT',
            `Đã gửi email thông báo đơn ${leadId} tới quản trị (${emailCfg.recipientEmail})`,
            'gmail_notifier',
          );
        } catch (err) {
          if (err instanceof GoogleSheetsApiError && err.status === 401) {
            this.tokenExpired = true;
            this.liveGoogleToken = null;
          }
          emailCfg.lastError =
            err instanceof Error
              ? err.message
              : 'Không thể gửi email thông báo tự động qua Gmail.';
          this.appendActivity(
            leadId,
            'EMAIL_FAILED',
            `Chưa gửi được email thông báo tới ${emailCfg.recipientEmail}: ${emailCfg.lastError}`,
            'gmail_notifier',
          );
        }
      } else {
        emailCfg.lastError =
          'Quản trị viên cần đăng nhập Google trong mục Quản trị để kích hoạt phiên gửi email tự động qua Gmail.';
      }
    }

    this.persistStore(this.store);
    return {
      lead: record,
      duplicate: false,
      synced_to_sheets: syncedToSheets,
      email_notified: emailNotified,
    };
  }

  async listLeads(): Promise<LeadRecord[]> {
    return [...this.store.leads];
  }

  async updateLead(
    leadId: string,
    patch: LeadUpdateInput,
    googleAccessToken?: string,
  ): Promise<LeadRecord | null> {
    const idx = this.store.leads.findIndex((l) => l.lead_id === leadId);
    if (idx < 0) return null;

    const current = this.store.leads[idx];
    const updated: LeadRecord = {
      ...current,
      lead_status: patch.lead_status ?? current.lead_status,
      assigned_to:
        patch.assigned_to !== undefined
          ? sanitizeSpreadsheetCell(patch.assigned_to)
          : current.assigned_to,
      follow_up_note:
        patch.follow_up_note !== undefined
          ? sanitizeSpreadsheetCell(patch.follow_up_note)
          : current.follow_up_note,
      last_contact_at: new Date().toISOString(),
    };
    this.store.leads[idx] = updated;

    const actRecord = this.appendActivity(
      leadId,
      'LEAD_UPDATED',
      `Trạng thái: ${updated.lead_status}${updated.assigned_to ? ` · Phụ trách: ${updated.assigned_to}` : ''}${
        updated.follow_up_note ? ` · Ghi chú: ${updated.follow_up_note}` : ''
      }`,
      patch.actor || 'sales_staff',
    );

    const conn = this.sheetsConn;
    const token = this.resolveToken(googleAccessToken);
    if (conn.spreadsheetId && token) {
      try {
        await updateLeadInSheet(token, conn.spreadsheetId, updated);
        await appendActivityToSheet(token, conn.spreadsheetId, actRecord).catch(() => undefined);
        conn.syncedLeadIds = Array.from(new Set([...conn.syncedLeadIds, updated.lead_id]));
        conn.lastSyncedAt = new Date().toISOString();
        this.lastSyncError = null;
      } catch (err) {
        this.handleSheetsError(err);
        this.persistStore(this.store);
        throw err;
      }
    }

    this.persistStore(this.store);
    return updated;
  }

  async listActivityLogs(limit = 100): Promise<ActivityLogRecord[]> {
    return this.store.activity_log.slice(0, limit);
  }

  async getAdminPasscodeHash(): Promise<string | null> {
    return this.store.admin_passcode_hash ?? null;
  }

  async setAdminPasscodeHash(hash: string): Promise<void> {
    this.store.admin_passcode_hash = hash;
    this.persistStore(this.store);
  }
}

const ALLOWED_APPS_SCRIPT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

function isAllowedAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_APPS_SCRIPT_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Bridge repository that proxies securely to a private Google Apps Script Web App
 * using server-only environment secrets (`GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SECRET`).
 */
export class GoogleAppsScriptBridgeRepository implements LeadDatabaseRepository {
  readonly mode = 'google_sheets' as const;
  private readonly endpointUrl: string;
  private readonly apiSecret: string;
  private readonly localShadow: LocalSheetsMirrorRepository;

  constructor(endpointUrl: string, apiSecret: string, localShadow: LocalSheetsMirrorRepository) {
    if (!isAllowedAppsScriptUrl(endpointUrl)) {
      throw new Error('GOOGLE_APPS_SCRIPT_URL must be an https://script.google.com URL.');
    }
    this.endpointUrl = endpointUrl;
    this.apiSecret = apiSecret;
    this.localShadow = localShadow;
  }

  private async callAppsScript<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
    const res = await fetch(this.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action,
        secret: this.apiSecret,
        payload: payload ?? {},
      }),
    });
    if (!res.ok) {
      throw new Error(`Apps Script HTTP ${res.status}`);
    }
    const data = (await res.json()) as { ok?: boolean; error?: string; data?: T };
    if (!data.ok) {
      throw new Error(data.error || 'Apps Script returned an error.');
    }
    return data.data as T;
  }

  async getPackages(includeInactive = false): Promise<PackageItem[]> {
    try {
      const remote = await this.callAppsScript<PackageItem[]>('getPackages', { includeInactive });
      if (Array.isArray(remote) && remote.length > 0) return remote;
    } catch {
      // Fallback to cached local sheet mirror so landing page stays online
    }
    return this.localShadow.getPackages(includeInactive);
  }

  async savePackage(
    pkg: PackageItem,
    actor = 'admin',
    googleAccessToken?: string,
  ): Promise<PackageItem> {
    await this.callAppsScript<PackageItem>('savePackage', { pkg, actor });
    return this.localShadow.savePackage(pkg, actor, googleAccessToken);
  }

  async getConfig(): Promise<SiteConfig> {
    try {
      const remote = await this.callAppsScript<SiteConfig>('getConfig');
      if (remote && remote.website_name) {
        return {
          ...DEFAULT_SITE_CONFIG,
          ...remote,
          storage_mode: 'google_sheets',
          sheets_connected: true,
        };
      }
    } catch {
      // Fallback to default safe config
    }
    const local = await this.localShadow.getConfig();
    return { ...local, storage_mode: 'google_sheets', sheets_connected: true };
  }

  async createLead(input: LeadFormInput): Promise<CreateLeadResult> {
    const remote = await this.callAppsScript<CreateLeadResult>('createLead', {
      lead: input,
    });
    const shadow = await this.localShadow.createLead(input).catch(() => null);
    return {
      ...remote,
      synced_to_sheets: true,
      email_notified: Boolean(shadow?.email_notified),
    };
  }

  async listLeads(): Promise<LeadRecord[]> {
    return this.callAppsScript<LeadRecord[]>('listLeads');
  }

  async updateLead(
    leadId: string,
    patch: LeadUpdateInput,
    googleAccessToken?: string,
  ): Promise<LeadRecord | null> {
    const remote = await this.callAppsScript<LeadRecord | null>('updateLead', { leadId, patch });
    await this.localShadow.updateLead(leadId, patch, googleAccessToken).catch(() => undefined);
    return remote;
  }

  async listActivityLogs(limit = 100): Promise<ActivityLogRecord[]> {
    return this.callAppsScript<ActivityLogRecord[]>('listActivityLogs', { limit });
  }

  async getAdminPasscodeHash(): Promise<string | null> {
    return this.localShadow.getAdminPasscodeHash();
  }

  async setAdminPasscodeHash(hash: string): Promise<void> {
    return this.localShadow.setAdminPasscodeHash(hash);
  }

  getSheetsStatus(): GoogleSheetsConnectionStatus {
    return this.localShadow.getSheetsStatus();
  }

  attachGoogleSession(accessToken: string, email?: string | null): GoogleSheetsConnectionStatus {
    return this.localShadow.attachGoogleSession(accessToken, email);
  }

  clearGoogleSession(): void {
    this.localShadow.clearGoogleSession();
  }

  createAndLinkGoogleSheet(accessToken: string, title: string, email: string | null) {
    return this.localShadow.createAndLinkGoogleSheet(accessToken, title, email);
  }

  connectExistingGoogleSheet(
    accessToken: string,
    spreadsheetIdOrUrl: string,
    email: string | null,
  ) {
    return this.localShadow.connectExistingGoogleSheet(accessToken, spreadsheetIdOrUrl, email);
  }

  pullFromGoogleSheet(accessToken?: string) {
    return this.localShadow.pullFromGoogleSheet(accessToken);
  }

  pushToGoogleSheet(accessToken?: string) {
    return this.localShadow.pushToGoogleSheet(accessToken);
  }

  disconnectGoogleSheet() {
    return this.localShadow.disconnectGoogleSheet();
  }

  getEmailNotificationStatus(): AdminEmailNotificationStatus {
    return this.localShadow.getEmailNotificationStatus();
  }

  updateEmailNotificationSettings(
    patch: { enabled?: boolean; recipientEmail?: string },
    actor?: string,
  ): AdminEmailNotificationStatus {
    return this.localShadow.updateEmailNotificationSettings(patch, actor);
  }

  sendTestAdminEmail(googleAccessToken?: string) {
    return this.localShadow.sendTestAdminEmail(googleAccessToken);
  }
}

export function createRepository(): LeadDatabaseRepository {
  const localRepo = new LocalSheetsMirrorRepository();
  const scriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  const scriptSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim() || '';

  if (scriptUrl && isAllowedAppsScriptUrl(scriptUrl)) {
    return new GoogleAppsScriptBridgeRepository(scriptUrl, scriptSecret, localRepo);
  }
  return localRepo;
}
