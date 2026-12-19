import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SlidingWindowRateLimiter,
  buildDuplicateFingerprint,
  formatVndPrice,
  generateLeadId,
  isValidVietnamPhone,
  normalizeVietnamPhone,
  sanitizeSpreadsheetCell,
  validateLeadInput,
} from './validation.ts';

test('normalizeVietnamPhone handles +84, 84, spaces and dashes', () => {
  assert.equal(normalizeVietnamPhone('+84 912 345 678'), '0912345678');
  assert.equal(normalizeVietnamPhone('84987654321'), '0987654321');
  assert.equal(normalizeVietnamPhone('035-123-4567'), '0351234567');
});

test('isValidVietnamPhone accepts valid Vietnamese mobile and landline prefixes and rejects invalid numbers', () => {
  assert.equal(isValidVietnamPhone('0912345678'), true);
  assert.equal(isValidVietnamPhone('+84 38 765 4321'), true);
  assert.equal(isValidVietnamPhone('02838221234'), true);
  assert.equal(isValidVietnamPhone('0123456789'), false);
  assert.equal(isValidVietnamPhone('091234'), false);
  assert.equal(isValidVietnamPhone('abc'), false);
});

test('validateLeadInput rejects missing consent and invalid phone', () => {
  const res = validateLeadInput({
    full_name: 'Nguyễn Văn An',
    phone: '0111222333',
    province: 'Hà Nội',
    installation_address: '123 Cầu Giấy',
    package_code: 'SAMPLE-HOME-2',
    consent: false,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.phone);
  assert.ok(res.errors.consent);
});

test('validateLeadInput passes complete valid Vietnamese customer lead', () => {
  const res = validateLeadInput({
    full_name: 'Trần Thị Bích',
    phone: '+84 912 345 678',
    province: 'TP. Hồ Chí Minh',
    ward: 'Phường Bến Nghé',
    installation_address: '45 Lê Lợi, Quận 1',
    package_code: 'SAMPLE-HOME-2',
    customer_type: 'Hộ gia đình',
    note: 'Gọi buổi chiều',
    consent: true,
  });
  assert.equal(res.valid, true);
  assert.equal(res.normalizedPhone, '0912345678');
  assert.deepEqual(res.errors, {});
});

test('sanitizeSpreadsheetCell neutralizes spreadsheet formula injection', () => {
  assert.equal(sanitizeSpreadsheetCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeSpreadsheetCell('+12345'), "'+12345");
  assert.equal(sanitizeSpreadsheetCell('@cmd'), "'@cmd");
  assert.equal(sanitizeSpreadsheetCell('Nguyễn Văn An'), 'Nguyễn Văn An');
});

test('generateLeadId formats unique VNPT-YYYYMMDD-XXXXXX identifiers', () => {
  const id = generateLeadId(new Date('2026-12-16T08:00:00Z'), 'AB12CD');
  assert.equal(id, 'VNPT-20261216-AB12CD');
});

test('buildDuplicateFingerprint normalizes phone and package code consistently', () => {
  const fp1 = buildDuplicateFingerprint('+84 912 345 678', 'sample-home-2');
  const fp2 = buildDuplicateFingerprint('0912345678', 'SAMPLE-HOME-2');
  assert.equal(fp1, fp2);
});

test('SlidingWindowRateLimiter enforces request limit and recovers after window', () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);
  assert.equal(limiter.check('1.2.3.4', 100).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 200).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 300).allowed, false);
  assert.equal(limiter.check('1.2.3.4', 1200).allowed, true);
});

test('formatVndPrice formats Vietnamese currency cleanly', () => {
  assert.match(formatVndPrice(195000), /195[.,]000 đ/);
});
