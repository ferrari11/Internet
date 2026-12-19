import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEADS_HEADERS,
  PACKAGES_HEADERS,
  extractSpreadsheetId,
  leadToSheetRow,
  packageToSheetRow,
  parseLeadsFromSheetValues,
  parsePackagesFromSheetValues,
} from './sheetsMapper.ts';
import type { LeadRecord, PackageItem } from '../types/vnpt.ts';

test('extractSpreadsheetId accepts valid raw IDs and docs.google.com URLs and rejects unsafe URLs', () => {
  const validId = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';
  assert.equal(extractSpreadsheetId(validId), validId);
  assert.equal(
    extractSpreadsheetId(`https://docs.google.com/spreadsheets/d/${validId}/edit#gid=0`),
    validId,
  );
  assert.equal(
    extractSpreadsheetId(`https://docs.google.com/spreadsheets/d/${validId}/edit?usp=sharing`),
    validId,
  );

  // Reject non-Google hosts, HTTP, path traversal, or short garbage
  assert.equal(extractSpreadsheetId('http://docs.google.com/spreadsheets/d/' + validId), null);
  assert.equal(extractSpreadsheetId('https://evil.example/spreadsheets/d/' + validId), null);
  assert.equal(extractSpreadsheetId('https://127.0.0.1/spreadsheets/d/' + validId), null);
  assert.equal(extractSpreadsheetId('../etc/passwd'), null);
  assert.equal(extractSpreadsheetId('short'), null);
});

test('packageToSheetRow and parsePackagesFromSheetValues round-trip cleanly and defend against formulas', () => {
  const samplePkg: PackageItem = {
    package_code: 'home-net-6',
    package_name: '=CMD() Home Net 6',
    download_speed: 350,
    upload_speed: 350,
    monthly_price: 265000,
    installation_fee: '300.000đ',
    equipment: 'Modem Wi-Fi 6 + 1 Mesh',
    promotion: 'Tặng 1 tháng khi đóng 12 tháng',
    target_customer: 'Nhà nhiều tầng',
    description: 'Băng thông cao',
    segment: 'FAMILY',
    is_featured: true,
    is_sample: false,
    is_active: true,
    display_order: 5,
  };

  const row = packageToSheetRow(samplePkg);
  assert.equal(row[0], 'HOME-NET-6');
  assert.ok(String(row[1]).startsWith("'=CMD()"));

  const parsed = parsePackagesFromSheetValues([[...PACKAGES_HEADERS], row]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].package_code, 'HOME-NET-6');
  assert.equal(parsed[0].download_speed, 350);
  assert.equal(parsed[0].monthly_price, 265000);
  assert.equal(parsed[0].segment, 'FAMILY');
  assert.equal(parsed[0].is_featured, true);
  assert.equal(parsed[0].is_active, true);
});

test('leadToSheetRow and parseLeadsFromSheetValues preserve leading zero in Vietnamese phone numbers', () => {
  const lead: LeadRecord = {
    lead_id: 'VNPT-20261217-ABCDEF',
    created_at: '2026-12-17T08:00:00.000Z',
    full_name: 'Nguyễn Văn An',
    phone: '0912345678',
    province: 'TP. Hồ Chí Minh',
    ward: 'Phường Bến Nghé, Quận 1',
    installation_address: '12 Lê Lợi',
    package_code: 'HOME-NET-2',
    package_name: 'Home Net 2',
    customer_type: 'Hộ gia đình',
    note: '+Gọi sau 18h',
    source: 'landing_direct',
    campaign: 'vnpt_fiber_organic',
    consent: true,
    lead_status: 'MOI_DANG_KY',
    assigned_to: 'Trần Minh',
    last_contact_at: '',
    follow_up_note: '',
  };

  const row = leadToSheetRow(lead);
  assert.equal(row[3], "'0912345678");
  assert.equal(row[10], "'+Gọi sau 18h");

  const parsed = parseLeadsFromSheetValues([[...LEADS_HEADERS], row]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].phone, '0912345678');
  assert.equal(parsed[0].lead_id, 'VNPT-20261217-ABCDEF');
  assert.equal(parsed[0].lead_status, 'MOI_DANG_KY');
});
