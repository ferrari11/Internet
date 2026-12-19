import type { ActivityLogRecord, LeadRecord, PackageItem, SiteConfig } from '../types/vnpt.ts';
import { sanitizeSpreadsheetCell } from './validation.ts';

function escapeCsvCell(value: unknown): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildLeadsCsv(leads: LeadRecord[]): string {
  const headers = [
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
  ];
  const rows = leads.map((l) => [
    l.lead_id,
    l.created_at,
    l.full_name,
    l.phone,
    l.province,
    l.ward,
    l.installation_address,
    l.package_code,
    l.package_name,
    l.customer_type,
    l.note,
    l.source,
    l.campaign,
    l.consent ? 'TRUE' : 'FALSE',
    l.lead_status,
    l.assigned_to,
    l.last_contact_at,
    l.follow_up_note,
  ]);
  return buildCsvContent(headers, rows);
}

export function buildPackagesCsv(packages: PackageItem[]): string {
  const headers = [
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
    'is_active',
    'display_order',
  ];
  const rows = packages.map((p) => [
    p.package_code,
    p.package_name,
    p.download_speed,
    p.upload_speed,
    p.monthly_price,
    p.installation_fee,
    p.equipment,
    p.promotion,
    p.target_customer,
    p.description,
    p.is_active ? 'TRUE' : 'FALSE',
    p.display_order,
  ]);
  return buildCsvContent(headers, rows);
}

export function buildConfigCsv(config: SiteConfig): string {
  const headers = [
    'website_name',
    'hotline',
    'business_email',
    'google_sheet_id',
    'notification_settings',
    'default_lead_status',
  ];
  const rows = [
    [
      config.website_name,
      config.hotline,
      config.business_email,
      'NHAP_GOOGLE_SHEET_ID_TRONG_APPS_SCRIPT',
      'email_admin_enabled',
      config.default_lead_status,
    ],
  ];
  return buildCsvContent(headers, rows);
}

export function buildActivityLogCsv(logs: ActivityLogRecord[]): string {
  const headers = [
    'activity_id',
    'lead_id',
    'activity_type',
    'activity_content',
    'created_at',
    'created_by',
  ];
  const rows = logs.map((a) => [
    a.activity_id,
    a.lead_id,
    a.activity_type,
    a.activity_content,
    a.created_at,
    a.created_by,
  ]);
  return buildCsvContent(headers, rows);
}
