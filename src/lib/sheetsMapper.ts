import type { ActivityLogRecord, LeadRecord, LeadStatus, PackageItem } from '../types/vnpt.ts';
import { isValidLeadStatus, sanitizeSpreadsheetCell } from './validation.ts';

export const SHEET_TABS = {
  PACKAGES: 'PACKAGES',
  LEADS: 'LEADS',
  ACTIVITY_LOG: 'ACTIVITY_LOG',
} as const;

export const PACKAGES_HEADERS = [
  'package_code',
  'package_name',
  'download_speed',
  'upload_speed',
  'monthly_price',
  'installation_fee',
  'equipment',
  'promotion',
  'target_customer',
  'description',
  'segment',
  'is_featured',
  'is_sample',
  'is_active',
  'display_order',
] as const;

export const LEADS_HEADERS = [
  'lead_id',
  'created_at',
  'full_name',
  'phone',
  'province',
  'ward',
  'installation_address',
  'package_code',
  'package_name',
  'customer_type',
  'note',
  'source',
  'campaign',
  'consent',
  'lead_status',
  'assigned_to',
  'last_contact_at',
  'follow_up_note',
] as const;

export const ACTIVITY_HEADERS = [
  'activity_id',
  'lead_id',
  'activity_type',
  'activity_content',
  'created_at',
  'created_by',
] as const;

const SPREADSHEET_ID_PATTERN = /^[A-Za-z0-9_-]{15,120}$/;

/**
 * Extracts and strictly validates a Google Spreadsheet ID from either a raw ID
 * or a standard docs.google.com/spreadsheets/d/<ID>/... URL.
 */
export function extractSpreadsheetId(rawInput: string): string | null {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) return null;

  if (SPREADSHEET_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
      return null;
    }
    const match = parsed.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{15,120})(?:\/|$)/);
    if (match && SPREADSHEET_ID_PATTERN.test(match[1])) {
      return match[1];
    }
  } catch {
    return null;
  }

  return null;
}

function parseBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  const str = String(value ?? '').trim().toUpperCase();
  if (str === 'TRUE' || str === '1' || str === 'YES') return true;
  if (str === 'FALSE' || str === '0' || str === 'NO') return false;
  return fallback;
}

function parsePositiveInt(value: unknown, fallback: number, min = 0): number {
  const cleaned = String(value ?? '')
    .replace(/[^\d.-]/g, '')
    .trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.round(num));
}

function buildHeaderIndex(headerRow: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = String(cell ?? '').trim().toLowerCase();
    if (key) map.set(key, idx);
  });
  return map;
}

function getCell(row: unknown[], headerMap: Map<string, number>, key: string, fallbackIndex: number): string {
  const idx = headerMap.has(key) ? headerMap.get(key)! : fallbackIndex;
  const val = row[idx];
  return val === undefined || val === null ? '' : String(val).trim();
}

export function packageToSheetRow(pkg: PackageItem): Array<string | number | boolean> {
  return [
    sanitizeSpreadsheetCell(pkg.package_code).toUpperCase(),
    sanitizeSpreadsheetCell(pkg.package_name),
    Math.max(1, Math.round(Number(pkg.download_speed) || 100)),
    Math.max(1, Math.round(Number(pkg.upload_speed) || 100)),
    Math.max(0, Math.round(Number(pkg.monthly_price) || 0)),
    sanitizeSpreadsheetCell(pkg.installation_fee || 'Theo chính sách khu vực'),
    sanitizeSpreadsheetCell(pkg.equipment || ''),
    sanitizeSpreadsheetCell(pkg.promotion || ''),
    sanitizeSpreadsheetCell(pkg.target_customer || ''),
    sanitizeSpreadsheetCell(pkg.description || ''),
    pkg.segment === 'BUSINESS' ? 'BUSINESS' : pkg.segment === 'SIM' ? 'SIM' : 'FAMILY',
    Boolean(pkg.is_featured),
    Boolean(pkg.is_sample),
    pkg.is_active !== false,
    Math.max(1, Math.round(Number(pkg.display_order) || 1)),
  ];
}

export function parsePackagesFromSheetValues(rows: unknown[][]): PackageItem[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headerMap = buildHeaderIndex(rows[0]);
  const parsed: PackageItem[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const package_code = getCell(row, headerMap, 'package_code', 0).toUpperCase();
    const package_name = getCell(row, headerMap, 'package_name', 1);
    if (!package_code || !package_name) continue;

    const rawSegment = getCell(row, headerMap, 'segment', 10).toUpperCase();
    const segment: PackageItem['segment'] =
      rawSegment === 'BUSINESS' ? 'BUSINESS' : rawSegment === 'SIM' ? 'SIM' : 'FAMILY';

    parsed.push({
      package_code,
      package_name,
      download_speed: parsePositiveInt(getCell(row, headerMap, 'download_speed', 2), 100, 1),
      upload_speed: parsePositiveInt(getCell(row, headerMap, 'upload_speed', 3), 100, 1),
      monthly_price: parsePositiveInt(getCell(row, headerMap, 'monthly_price', 4), 0, 0),
      installation_fee: getCell(row, headerMap, 'installation_fee', 5) || 'Theo chính sách khu vực',
      equipment: getCell(row, headerMap, 'equipment', 6),
      promotion: getCell(row, headerMap, 'promotion', 7),
      target_customer: getCell(row, headerMap, 'target_customer', 8),
      description: getCell(row, headerMap, 'description', 9),
      segment,
      is_featured: parseBool(getCell(row, headerMap, 'is_featured', 11), false),
      is_sample: parseBool(getCell(row, headerMap, 'is_sample', 12), false),
      is_active: parseBool(getCell(row, headerMap, 'is_active', 13), true),
      display_order: parsePositiveInt(getCell(row, headerMap, 'display_order', 14), i, 1),
    });
  }

  return parsed.sort((a, b) => a.display_order - b.display_order);
}

export function leadToSheetRow(lead: LeadRecord): Array<string | boolean> {
  return [
    sanitizeSpreadsheetCell(lead.lead_id),
    sanitizeSpreadsheetCell(lead.created_at),
    sanitizeSpreadsheetCell(lead.full_name),
    // Keep leading zero intact in Google Sheets while neutralizing formulas
    `'${sanitizeSpreadsheetCell(lead.phone).replace(/^'+/, '')}`,
    sanitizeSpreadsheetCell(lead.province),
    sanitizeSpreadsheetCell(lead.ward || ''),
    sanitizeSpreadsheetCell(lead.installation_address),
    sanitizeSpreadsheetCell(lead.package_code),
    sanitizeSpreadsheetCell(lead.package_name),
    sanitizeSpreadsheetCell(lead.customer_type || 'Hộ gia đình'),
    sanitizeSpreadsheetCell(lead.note || ''),
    sanitizeSpreadsheetCell(lead.source || 'landing_direct'),
    sanitizeSpreadsheetCell(lead.campaign || 'vnpt_fiber_organic'),
    Boolean(lead.consent),
    lead.lead_status,
    sanitizeSpreadsheetCell(lead.assigned_to || ''),
    sanitizeSpreadsheetCell(lead.last_contact_at || ''),
    sanitizeSpreadsheetCell(lead.follow_up_note || ''),
  ];
}

export function parseLeadsFromSheetValues(rows: unknown[][]): LeadRecord[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headerMap = buildHeaderIndex(rows[0]);
  const parsed: LeadRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const lead_id = getCell(row, headerMap, 'lead_id', 0);
    const full_name = getCell(row, headerMap, 'full_name', 2);
    if (!lead_id || !full_name) continue;

    const rawStatus = getCell(row, headerMap, 'lead_status', 14);
    const lead_status: LeadStatus = isValidLeadStatus(rawStatus) ? rawStatus : 'MOI_DANG_KY';

    parsed.push({
      lead_id,
      created_at: getCell(row, headerMap, 'created_at', 1) || new Date().toISOString(),
      full_name,
      phone: getCell(row, headerMap, 'phone', 3).replace(/^'+/, ''),
      province: getCell(row, headerMap, 'province', 4),
      ward: getCell(row, headerMap, 'ward', 5),
      installation_address: getCell(row, headerMap, 'installation_address', 6),
      package_code: getCell(row, headerMap, 'package_code', 7),
      package_name: getCell(row, headerMap, 'package_name', 8),
      customer_type: getCell(row, headerMap, 'customer_type', 9) || 'Hộ gia đình',
      note: getCell(row, headerMap, 'note', 10),
      source: getCell(row, headerMap, 'source', 11) || 'landing_direct',
      campaign: getCell(row, headerMap, 'campaign', 12) || 'vnpt_fiber_organic',
      consent: parseBool(getCell(row, headerMap, 'consent', 13), true),
      lead_status,
      assigned_to: getCell(row, headerMap, 'assigned_to', 15),
      last_contact_at: getCell(row, headerMap, 'last_contact_at', 16),
      follow_up_note: getCell(row, headerMap, 'follow_up_note', 17),
    });
  }

  return parsed.reverse();
}

export function activityToSheetRow(record: ActivityLogRecord): string[] {
  return [
    sanitizeSpreadsheetCell(record.activity_id),
    sanitizeSpreadsheetCell(record.lead_id),
    sanitizeSpreadsheetCell(record.activity_type),
    sanitizeSpreadsheetCell(record.activity_content),
    sanitizeSpreadsheetCell(record.created_at),
    sanitizeSpreadsheetCell(record.created_by),
  ];
}

export function parseActivityFromSheetValues(rows: unknown[][]): ActivityLogRecord[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headerMap = buildHeaderIndex(rows[0]);
  const parsed: ActivityLogRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const activity_id = getCell(row, headerMap, 'activity_id', 0);
    if (!activity_id) continue;

    parsed.push({
      activity_id,
      lead_id: getCell(row, headerMap, 'lead_id', 1),
      activity_type: getCell(row, headerMap, 'activity_type', 2),
      activity_content: getCell(row, headerMap, 'activity_content', 3),
      created_at: getCell(row, headerMap, 'created_at', 4) || new Date().toISOString(),
      created_by: getCell(row, headerMap, 'created_by', 5) || 'system',
    });
  }

  return parsed.reverse();
}
