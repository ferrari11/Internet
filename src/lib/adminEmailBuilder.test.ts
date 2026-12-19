import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeadNotificationEmail,
  buildTestNotificationEmail,
  encodeMimeSubject,
  escapeHtml,
  isValidEmailAddress,
  sanitizeEmailHeader,
} from './adminEmailBuilder.ts';
import type { LeadRecord } from '../types/vnpt.ts';

const SAMPLE_LEAD: LeadRecord = {
  lead_id: 'VNPT-20261217-AB12CD',
  created_at: '2026-12-17T12:00:00.000Z',
  full_name: 'Nguyễn Văn An',
  phone: '0912345678',
  province: 'TP. Hồ Chí Minh',
  ward: 'Phường Bến Nghé, Quận 1',
  installation_address: '123 Lê Lợi',
  package_code: 'HOME-NET-2',
  package_name: 'Home Net 2+',
  customer_type: 'Hộ gia đình',
  note: 'Gọi buổi chiều <script>alert(1)</script>',
  source: 'landing_direct',
  campaign: 'vnpt_fiber_organic',
  consent: true,
  lead_status: 'MOI_DANG_KY',
  assigned_to: '',
  last_contact_at: '',
  follow_up_note: '',
};

test('isValidEmailAddress validates standard emails and rejects CRLF injection', () => {
  assert.equal(isValidEmailAddress('lekhiem90@gmail.com'), true);
  assert.equal(isValidEmailAddress('admin@vnpt-partner.vn'), true);
  assert.equal(isValidEmailAddress('not-an-email'), false);
  assert.equal(isValidEmailAddress('bad@example.com\r\nBcc: evil@attacker.com'), false);
  assert.equal(isValidEmailAddress(''), false);
});

test('sanitizeEmailHeader strips CR/LF and control characters', () => {
  assert.equal(sanitizeEmailHeader('Hello\r\nBcc: evil@x.com'), 'Hello Bcc: evil@x.com');
  assert.equal(sanitizeEmailHeader('  VNPT\tFiber  '), 'VNPT Fiber');
});

test('escapeHtml neutralizes untrusted HTML tags in lead fields', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;',
  );
});

test('encodeMimeSubject produces RFC 2047 UTF-8 Base64 header', () => {
  const encoded = encodeMimeSubject('Đăng ký mới VNPT');
  assert.ok(encoded.startsWith('=?UTF-8?B?'));
  assert.ok(encoded.endsWith('?='));
  const inner = encoded.slice('=?UTF-8?B?'.length, -2);
  assert.equal(Buffer.from(inner, 'base64').toString('utf8'), 'Đăng ký mới VNPT');
});

test('buildLeadNotificationEmail encodes MIME message safely and escapes XSS in HTML body', () => {
  const email = buildLeadNotificationEmail(SAMPLE_LEAD, {
    recipientEmail: 'lekhiem90@gmail.com',
    websiteName: 'VNPT Fiber Internet',
    hotline: '0944116667',
  });

  assert.equal(email.to, 'lekhiem90@gmail.com');
  assert.ok(email.subject.includes('VNPT-20261217-AB12CD'));
  assert.ok(email.subject.includes('Nguyễn Văn An'));
  assert.ok(email.htmlBody.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(email.htmlBody.includes('<script>'), false);
  assert.ok(email.htmlBody.includes('tel:0912345678'));
  assert.ok(email.rawBase64Url.length > 100);
  assert.equal(/[+/=]/.test(email.rawBase64Url), false);

  const decodedMime = Buffer.from(
    email.rawBase64Url.replace(/-/g, '+').replace(/_/g, '/'),
    'base64',
  ).toString('utf8');
  assert.ok(decodedMime.includes('To: lekhiem90@gmail.com\r\n'));
  assert.ok(decodedMime.includes('Subject: =?UTF-8?B?'));
});

test('buildTestNotificationEmail rejects invalid email and builds valid test payload', () => {
  assert.throws(() =>
    buildTestNotificationEmail({
      recipientEmail: 'invalid-email',
      websiteName: 'VNPT Fiber Internet',
      hotline: '0944116667',
    }),
  );

  const email = buildTestNotificationEmail({
    recipientEmail: 'lekhiem90@gmail.com',
    websiteName: 'VNPT Fiber Internet',
    hotline: '0944116667',
  });
  assert.equal(email.to, 'lekhiem90@gmail.com');
  assert.ok(email.htmlBody.includes('0944116667'));
  assert.ok(email.rawBase64Url.length > 50);
});
