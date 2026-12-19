import type { LeadRecord } from '../types/vnpt.ts';

const EMAIL_PATTERN = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export function isValidEmailAddress(email: string): boolean {
  const trimmed = String(email ?? '').trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (/[\r\n]/.test(trimmed)) return false;
  return EMAIL_PATTERN.test(trimmed);
}

/**
 * Removes CR/LF and ASCII control characters to prevent RFC 2822 header injection.
 */
export function sanitizeEmailHeader(value: string): string {
  return String(value ?? '')
    .replace(/[\r\n\0-\x1f\x7f]+/g, ' ')
    .trim();
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Encodes a UTF-8 email subject using RFC 2047 Base64 encoding so Vietnamese
 * characters display accurately across Gmail and mail clients.
 */
export function encodeMimeSubject(subject: string): string {
  const clean = sanitizeEmailHeader(subject);
  const b64 = Buffer.from(clean, 'utf8').toString('base64');
  return `=?UTF-8?B?${b64}?=`;
}

export function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export interface BuiltAdminEmail {
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  rawBase64Url: string;
}

function buildMultipartMimeMessage(params: {
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
}): string {
  const boundary = `vnpt_boundary_${Date.now().toString(36)}`;
  const safeTo = sanitizeEmailHeader(params.to);
  const encodedSubject = encodeMimeSubject(params.subject);

  return [
    `To: ${safeTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.textBody, 'utf8').toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.htmlBody, 'utf8').toString('base64'),
    '',
    `--${boundary}--`,
  ].join('\r\n');
}

export function buildLeadNotificationEmail(
  lead: LeadRecord,
  options: {
    recipientEmail: string;
    websiteName: string;
    hotline: string;
  },
): BuiltAdminEmail {
  const to = sanitizeEmailHeader(options.recipientEmail);
  if (!isValidEmailAddress(to)) {
    throw new Error('Địa chỉ email nhận thông báo không hợp lệ.');
  }

  const websiteName = sanitizeEmailHeader(options.websiteName || 'VNPT Fiber Internet');
  const hotline = sanitizeEmailHeader(options.hotline || '');
  const formattedTime = (() => {
    try {
      return new Date(lead.created_at).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
      });
    } catch {
      return lead.created_at;
    }
  })();

  const fullAddress = [lead.installation_address, lead.ward, lead.province]
    .filter((part) => Boolean(part && part.trim()))
    .join(', ');

  const subject = `[${websiteName}] Đăng ký mới: ${sanitizeEmailHeader(lead.full_name)} - ${sanitizeEmailHeader(lead.package_name)} (${sanitizeEmailHeader(lead.lead_id)})`;

  const textLines = [
    `KHÁCH HÀNG ĐĂNG KÝ TƯ VẤN MỚI - ${websiteName}`,
    '--------------------------------------------------',
    `Mã đăng ký: ${lead.lead_id}`,
    `Thời gian: ${formattedTime}`,
    `Họ và tên: ${lead.full_name}`,
    `Số điện thoại: ${lead.phone}`,
    `Gói cước quan tâm: ${lead.package_name} (${lead.package_code})`,
    `Loại khách hàng: ${lead.customer_type || 'Hộ gia đình'}`,
    `Địa chỉ lắp đặt: ${fullAddress}`,
    lead.note ? `Ghi chú: ${lead.note}` : 'Ghi chú: (Không có)',
    `Nguồn: ${lead.source || 'landing_direct'}`,
    '--------------------------------------------------',
    hotline ? `Hotline hỗ trợ: ${hotline}` : '',
  ].filter(Boolean);

  const textBody = textLines.join('\n');

  const safeTel = lead.phone.replace(/[^\d+]/g, '');
  const htmlBody = `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:24px;background-color:#F5F9FC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0B1F3A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dbe4ee;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#003B71;padding:20px 24px;color:#ffffff;">
        <div style="font-size:12px;letter-spacing:0.4px;color:#7DD3FC;font-weight:600;text-transform:uppercase;">${escapeHtml(websiteName)}</div>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:700;">Có khách hàng đăng ký tư vấn mới</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;">
        <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">
          Hệ thống vừa tiếp nhận một yêu cầu đăng ký mới từ trang landing page. Vui lòng liên hệ sớm để tư vấn gói cước và kiểm tra hạ tầng.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;width:36%;font-weight:600;">Mã đăng ký</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#0066B3;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(lead.lead_id)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Họ và tên</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#0B1F3A;font-weight:700;">${escapeHtml(lead.full_name)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Số điện thoại</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;">
              <a href="tel:${escapeHtml(safeTel)}" style="color:#0066B3;font-weight:700;text-decoration:none;">${escapeHtml(lead.phone)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Gói cước quan tâm</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#003B71;font-weight:600;">${escapeHtml(lead.package_name)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Loại khách hàng</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#0B1F3A;">${escapeHtml(lead.customer_type || 'Hộ gia đình')}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Địa chỉ lắp đặt</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#0B1F3A;">${escapeHtml(fullAddress)}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Ghi chú</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#334155;">${escapeHtml(lead.note || 'Không có')}</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;font-weight:600;">Thời gian gửi</td>
            <td style="padding:10px 12px;border:1px solid #e2e8f0;color:#334155;">${escapeHtml(formattedTime)}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        Email thông báo tự động từ hệ thống quản trị ${escapeHtml(websiteName)}${hotline ? ` · Hotline: ${escapeHtml(hotline)}` : ''}.
      </td>
    </tr>
  </table>
</body>
</html>`;

  const mime = buildMultipartMimeMessage({ to, subject, textBody, htmlBody });
  return {
    to,
    subject,
    textBody,
    htmlBody,
    rawBase64Url: toBase64Url(mime),
  };
}

export function buildTestNotificationEmail(options: {
  recipientEmail: string;
  websiteName: string;
  hotline: string;
}): BuiltAdminEmail {
  const to = sanitizeEmailHeader(options.recipientEmail);
  if (!isValidEmailAddress(to)) {
    throw new Error('Địa chỉ email nhận thông báo không hợp lệ.');
  }

  const websiteName = sanitizeEmailHeader(options.websiteName || 'VNPT Fiber Internet');
  const hotline = sanitizeEmailHeader(options.hotline || '');
  const nowStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

  const subject = `[${websiteName}] Email kiểm tra thông báo quản trị`;
  const textBody = [
    `Xin chào quản trị viên ${websiteName},`,
    '',
    'Kết nối gửi email thông báo qua Gmail đã hoạt động thành công.',
    'Từ bây giờ, mỗi khi khách hàng gửi yêu cầu tư vấn trên website, hệ thống sẽ tự động gửi email chi tiết đến địa chỉ này.',
    '',
    `Thời gian kiểm tra: ${nowStr}`,
    hotline ? `Hotline hiển thị: ${hotline}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:24px;background-color:#F5F9FC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0B1F3A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dbe4ee;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#0066B3;padding:18px 24px;color:#ffffff;">
        <h1 style="margin:0;font-size:18px;font-weight:700;">Kiểm tra gửi email thông báo thành công</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0 0 12px;">Xin chào quản trị viên <strong>${escapeHtml(websiteName)}</strong>,</p>
        <p style="margin:0 0 12px;">Chức năng gửi email thông báo tự động qua <strong>Gmail</strong> đã được kết nối thành công. Khi có khách hàng đăng ký tư vấn mới, hệ thống sẽ gửi đầy đủ thông tin khách hàng về hộp thư này.</p>
        <p style="margin:0;font-size:12px;color:#64748b;">Thời gian kiểm tra: ${escapeHtml(nowStr)}${hotline ? ` · Hotline: ${escapeHtml(hotline)}` : ''}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const mime = buildMultipartMimeMessage({ to, subject, textBody, htmlBody });
  return {
    to,
    subject,
    textBody,
    htmlBody,
    rawBase64Url: toBase64Url(mime),
  };
}
