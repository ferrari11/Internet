import type { LeadFormInput, LeadStatus } from '../types/vnpt.ts';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  normalizedPhone: string;
}

const VALID_VN_PREFIXES = new Set([
  '032', '033', '034', '035', '036', '037', '038', '039',
  '052', '055', '056', '058', '059',
  '070', '076', '077', '078', '079',
  '081', '082', '083', '084', '085', '086', '087', '088', '089',
  '090', '091', '092', '093', '094', '096', '097', '098', '099',
]);

/**
 * Normalizes a Vietnamese phone number by stripping spaces/punctuation
 * and converting +84 / 84 international prefix into leading 0.
 */
export function normalizeVietnamPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+84')) {
    return '0' + digits.slice(3).replace(/\D/g, '');
  }
  const numericOnly = digits.replace(/\D/g, '');
  if (numericOnly.startsWith('84') && numericOnly.length === 11) {
    return '0' + numericOnly.slice(2);
  }
  return numericOnly;
}

/**
 * Validates standard 10-digit Vietnamese mobile numbers (and 10-11 digit 02x landlines).
 */
export function isValidVietnamPhone(raw: string): boolean {
  const normalized = normalizeVietnamPhone(raw);
  if (normalized.length === 10 && VALID_VN_PREFIXES.has(normalized.slice(0, 3))) {
    return true;
  }
  if ((normalized.length === 10 || normalized.length === 11) && normalized.startsWith('02')) {
    return true;
  }
  return false;
}

/**
 * Neutralizes spreadsheet formula injection for Google Sheets & CSV cells.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

/**
 * Validates customer lead registration payload on both client and server.
 */
export function validateLeadInput(input: Partial<LeadFormInput>): ValidationResult {
  const errors: Record<string, string> = {};

  const fullName = String(input.full_name ?? '').trim();
  if (!fullName) {
    errors.full_name = 'Vui lòng nhập họ và tên khách hàng.';
  } else if (fullName.length < 2) {
    errors.full_name = 'Họ và tên cần tối thiểu 2 ký tự.';
  } else if (fullName.length > 100) {
    errors.full_name = 'Họ và tên không vượt quá 100 ký tự.';
  }

  const normalizedPhone = normalizeVietnamPhone(String(input.phone ?? ''));
  if (!normalizedPhone) {
    errors.phone = 'Vui lòng nhập số điện thoại liên hệ.';
  } else if (!isValidVietnamPhone(normalizedPhone)) {
    errors.phone = 'Số điện thoại Việt Nam chưa hợp lệ (VD: 0912 345 678).';
  }

  const province = String(input.province ?? '').trim();
  if (!province) {
    errors.province = 'Vui lòng chọn Tỉnh/Thành phố lắp đặt.';
  }

  const address = String(input.installation_address ?? '').trim();
  if (!address) {
    errors.installation_address = 'Vui lòng nhập địa chỉ lắp đặt chi tiết.';
  } else if (address.length < 5) {
    errors.installation_address = 'Địa chỉ lắp đặt cần chi tiết hơn (tối thiểu 5 ký tự).';
  } else if (address.length > 250) {
    errors.installation_address = 'Địa chỉ lắp đặt không vượt quá 250 ký tự.';
  }

  const packageCode = String(input.package_code ?? '').trim();
  if (!packageCode) {
    errors.package_code = 'Vui lòng chọn gói cước Internet quan tâm.';
  }

  const note = String(input.note ?? '').trim();
  if (note.length > 500) {
    errors.note = 'Ghi chú không vượt quá 500 ký tự.';
  }

  if (input.consent !== true) {
    errors.consent = 'Bạn cần đồng ý chính sách xử lý dữ liệu cá nhân để gửi đăng ký.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone,
  };
}

/**
 * Generates a unique, human-readable VNPT Lead ID: VNPT-YYYYMMDD-XXXXXX
 */
export function generateLeadId(now: Date = new Date(), randomSeed?: string): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const suffix =
    randomSeed ||
    Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
  return `VNPT-${year}${month}${day}-${suffix.slice(0, 6).toUpperCase()}`;
}

/**
 * Builds a deterministic deduplication key for a submission within a cooldown window.
 */
export function buildDuplicateFingerprint(phone: string, packageCode: string): string {
  const norm = normalizeVietnamPhone(phone);
  return `${norm}::${String(packageCode || '').trim().toUpperCase()}`;
}

/**
 * Simple in-memory sliding-window rate limiter.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs: number = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const cutoff = nowMs - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      return { allowed: false, retryAfterMs: Math.max(0, oldest + this.windowMs - nowMs) };
    }
    recent.push(nowMs);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }
}

export function formatVndPrice(price: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(price)) + ' đ';
}

export function isValidLeadStatus(status: unknown): status is LeadStatus {
  return (
    status === 'MOI_DANG_KY' ||
    status === 'DANG_TU_VAN' ||
    status === 'KIEM_TRA_HA_TANG' ||
    status === 'CHOT_LAP_DAT' ||
    status === 'HOAN_THANH' ||
    status === 'HUY'
  );
}
