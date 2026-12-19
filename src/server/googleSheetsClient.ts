import type { ActivityLogRecord, LeadRecord, PackageItem } from '../types/vnpt.ts';
import {
  ACTIVITY_HEADERS,
  LEADS_HEADERS,
  PACKAGES_HEADERS,
  SHEET_TABS,
  activityToSheetRow,
  extractSpreadsheetId,
  leadToSheetRow,
  packageToSheetRow,
  parseActivityFromSheetValues,
  parseLeadsFromSheetValues,
  parsePackagesFromSheetValues,
} from '../lib/sheetsMapper.ts';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const TOKENINFO_URL = 'https://www.googleapis.com/oauth2/v3/tokeninfo';

export class GoogleSheetsApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleSheetsApiError';
    this.status = status;
  }
}

export interface VerifiedGoogleIdentity {
  email: string;
  emailVerified: boolean;
  scopes: string[];
}

export interface SpreadsheetSummary {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
}

function assertSafeSpreadsheetId(id: string): string {
  const safe = extractSpreadsheetId(id);
  if (!safe) {
    throw new GoogleSheetsApiError(400, 'ID hoặc đường dẫn Google Sheet không hợp lệ.');
  }
  return safe;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  if (!accessToken || !accessToken.trim()) {
    throw new GoogleSheetsApiError(401, 'Thiếu phiên xác thực Google Sheets. Vui lòng đăng nhập lại.');
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken.trim()}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new GoogleSheetsApiError(
      401,
      'Phiên kết nối Google Sheets đã hết hạn. Vui lòng đăng nhập lại bằng Google.',
    );
  }

  if (res.status === 403) {
    throw new GoogleSheetsApiError(
      403,
      'Tài khoản Google chưa có quyền chỉnh sửa Google Sheet này.',
    );
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new GoogleSheetsApiError(
      res.status,
      `Google Sheets API lỗi (${res.status})${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`,
    );
  }

  return (await res.json()) as T;
}

export async function verifyGoogleAccessToken(accessToken: string): Promise<VerifiedGoogleIdentity> {
  const res = await fetch(TOKENINFO_URL, {
    headers: {
      Authorization: `Bearer ${accessToken.trim()}`,
    },
  });

  if (!res.ok) {
    throw new GoogleSheetsApiError(401, 'Token Google không hợp lệ hoặc đã hết hạn.');
  }

  const data = (await res.json()) as {
    email?: string;
    email_verified?: string | boolean;
    scope?: string;
  };

  return {
    email: String(data.email ?? '').trim().toLowerCase(),
    emailVerified: data.email_verified === true || data.email_verified === 'true',
    scopes: String(data.scope ?? '')
      .split(/\s+/)
      .filter(Boolean),
  };
}

export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetSummary> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`;

  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(url, accessToken);

  return {
    spreadsheetId: data.spreadsheetId || safeId,
    title: data.properties?.title || 'Google Sheet VNPT',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${safeId}/edit`,
    sheetTitles: (data.sheets ?? [])
      .map((s) => s.properties?.title ?? '')
      .filter(Boolean),
  };
}

export async function createVnptSpreadsheet(
  accessToken: string,
  title: string,
  initialPackages: PackageItem[],
  initialLeads: LeadRecord[],
  initialLogs: ActivityLogRecord[],
): Promise<SpreadsheetSummary> {
  const cleanTitle = title.trim().slice(0, 120) || 'VNPT Fiber Internet – Gói cước & Khách hàng';

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: cleanTitle },
      sheets: [
        { properties: { title: SHEET_TABS.PACKAGES, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.LEADS, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.ACTIVITY_LOG, gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  const summary: SpreadsheetSummary = {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || cleanTitle,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheetTitles: (created.sheets ?? [])
      .map((s) => s.properties?.title ?? '')
      .filter(Boolean),
  };

  await seedMissingTabHeadersAndData(accessToken, summary.spreadsheetId, {
    packages: initialPackages,
    leads: initialLeads,
    logs: initialLogs,
    forceWriteAll: true,
  });

  return summary;
}

export async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string,
  seedData?: {
    packages: PackageItem[];
    leads: LeadRecord[];
    logs: ActivityLogRecord[];
  },
): Promise<SpreadsheetSummary> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const summary = await inspectSpreadsheet(accessToken, safeId);
  const existing = new Set(summary.sheetTitles);

  const required = [SHEET_TABS.PACKAGES, SHEET_TABS.LEADS, SHEET_TABS.ACTIVITY_LOG];
  const missing = required.filter((tab) => !existing.has(tab));

  if (missing.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missing.map((title) => ({
            addSheet: {
              properties: {
                title,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      },
    );
  }

  await seedMissingTabHeadersAndData(accessToken, safeId, {
    packages: seedData?.packages ?? [],
    leads: seedData?.leads ?? [],
    logs: seedData?.logs ?? [],
    forceWriteAll: false,
  });

  return inspectSpreadsheet(accessToken, safeId);
}

async function readRangeValues(
  accessToken: string,
  spreadsheetId: string,
  range: string,
): Promise<unknown[][]> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`;
  const data = await sheetsFetch<{ values?: unknown[][] }>(url, accessToken);
  return Array.isArray(data.values) ? data.values : [];
}

async function seedMissingTabHeadersAndData(
  accessToken: string,
  spreadsheetId: string,
  options: {
    packages: PackageItem[];
    leads: LeadRecord[];
    logs: ActivityLogRecord[];
    forceWriteAll: boolean;
  },
): Promise<void> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);

  const batchData: Array<{ range: string; values: Array<Array<string | number | boolean>> }> = [];

  if (options.forceWriteAll) {
    batchData.push({
      range: `${SHEET_TABS.PACKAGES}!A1`,
      values: [[...PACKAGES_HEADERS], ...options.packages.map(packageToSheetRow)],
    });
    batchData.push({
      range: `${SHEET_TABS.LEADS}!A1`,
      values: [[...LEADS_HEADERS], ...[...options.leads].reverse().map(leadToSheetRow)],
    });
    batchData.push({
      range: `${SHEET_TABS.ACTIVITY_LOG}!A1`,
      values: [[...ACTIVITY_HEADERS], ...[...options.logs].reverse().map(activityToSheetRow)],
    });
  } else {
    const [pkgHeader, leadHeader, actHeader] = await Promise.all([
      readRangeValues(accessToken, safeId, `${SHEET_TABS.PACKAGES}!A1:O2`),
      readRangeValues(accessToken, safeId, `${SHEET_TABS.LEADS}!A1:R2`),
      readRangeValues(accessToken, safeId, `${SHEET_TABS.ACTIVITY_LOG}!A1:F2`),
    ]);

    if (pkgHeader.length === 0) {
      batchData.push({
        range: `${SHEET_TABS.PACKAGES}!A1`,
        values: [[...PACKAGES_HEADERS], ...options.packages.map(packageToSheetRow)],
      });
    }
    if (leadHeader.length === 0) {
      batchData.push({
        range: `${SHEET_TABS.LEADS}!A1`,
        values: [[...LEADS_HEADERS], ...[...options.leads].reverse().map(leadToSheetRow)],
      });
    }
    if (actHeader.length === 0) {
      batchData.push({
        range: `${SHEET_TABS.ACTIVITY_LOG}!A1`,
        values: [[...ACTIVITY_HEADERS], ...[...options.logs].reverse().map(activityToSheetRow)],
      });
    }
  }

  if (batchData.length === 0) return;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: batchData,
      }),
    },
  );
}

export async function readPackagesFromSheet(
  accessToken: string,
  spreadsheetId: string,
): Promise<PackageItem[]> {
  const rows = await readRangeValues(accessToken, spreadsheetId, `${SHEET_TABS.PACKAGES}!A1:O500`);
  return parsePackagesFromSheetValues(rows);
}

export async function upsertPackageInSheet(
  accessToken: string,
  spreadsheetId: string,
  pkg: PackageItem,
): Promise<void> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const rows = await readRangeValues(accessToken, safeId, `${SHEET_TABS.PACKAGES}!A1:O500`);
  const targetCode = pkg.package_code.trim().toUpperCase();
  const serializedRow = packageToSheetRow(pkg);

  if (rows.length === 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(`${SHEET_TABS.PACKAGES}!A1`)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          values: [[...PACKAGES_HEADERS], serializedRow],
        }),
      },
    );
    return;
  }

  let matchRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    const code = String(rows[i]?.[0] ?? '').trim().toUpperCase();
    if (code === targetCode) {
      matchRowNumber = i + 1; // 1-indexed sheet row
      break;
    }
  }

  if (matchRowNumber > 0) {
    const range = `${SHEET_TABS.PACKAGES}!A${matchRowNumber}:O${matchRowNumber}`;
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [serializedRow] }),
      },
    );
  } else {
    const range = `${SHEET_TABS.PACKAGES}!A:O`;
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ values: [serializedRow] }),
      },
    );
  }
}

export async function writeAllPackagesToSheet(
  accessToken: string,
  spreadsheetId: string,
  packages: PackageItem[],
): Promise<void> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const clearRange = `${SHEET_TABS.PACKAGES}!A1:O500`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(clearRange)}:clear`,
    accessToken,
    { method: 'POST', body: JSON.stringify({}) },
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(`${SHEET_TABS.PACKAGES}!A1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[...PACKAGES_HEADERS], ...packages.map(packageToSheetRow)],
      }),
    },
  );
}

export async function readLeadsFromSheet(
  accessToken: string,
  spreadsheetId: string,
): Promise<LeadRecord[]> {
  const rows = await readRangeValues(accessToken, spreadsheetId, `${SHEET_TABS.LEADS}!A1:R2000`);
  return parseLeadsFromSheetValues(rows);
}

export async function appendLeadToSheet(
  accessToken: string,
  spreadsheetId: string,
  lead: LeadRecord,
): Promise<void> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const range = `${SHEET_TABS.LEADS}!A:R`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [leadToSheetRow(lead)],
      }),
    },
  );
}

export async function updateLeadInSheet(
  accessToken: string,
  spreadsheetId: string,
  lead: LeadRecord,
): Promise<boolean> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const rows = await readRangeValues(accessToken, safeId, `${SHEET_TABS.LEADS}!A1:R2000`);
  let matchRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i]?.[0] ?? '').trim() === lead.lead_id) {
      matchRowNumber = i + 1;
      break;
    }
  }

  if (matchRowNumber < 0) {
    await appendLeadToSheet(accessToken, safeId, lead);
    return true;
  }

  const range = `${SHEET_TABS.LEADS}!A${matchRowNumber}:R${matchRowNumber}`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [leadToSheetRow(lead)],
      }),
    },
  );
  return true;
}

export async function appendActivityToSheet(
  accessToken: string,
  spreadsheetId: string,
  record: ActivityLogRecord,
): Promise<void> {
  const safeId = assertSafeSpreadsheetId(spreadsheetId);
  const range = `${SHEET_TABS.ACTIVITY_LOG}!A:F`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(safeId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [activityToSheetRow(record)],
      }),
    },
  );
}

export async function readActivityFromSheet(
  accessToken: string,
  spreadsheetId: string,
): Promise<ActivityLogRecord[]> {
  const rows = await readRangeValues(accessToken, spreadsheetId, `${SHEET_TABS.ACTIVITY_LOG}!A1:F500`);
  return parseActivityFromSheetValues(rows);
}
