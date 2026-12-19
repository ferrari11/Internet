import { GoogleSheetsApiError } from './googleSheetsClient.ts';

const GMAIL_SEND_ENDPOINT = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

export interface GmailSendResult {
  messageId: string;
}

/**
 * Sends a pre-built RFC 2822 base64url-encoded email using the authenticated
 * admin's Gmail API access token (`https://www.googleapis.com/auth/gmail.send`).
 */
export async function sendViaGmailApi(
  accessToken: string,
  rawBase64Url: string,
): Promise<GmailSendResult> {
  if (!accessToken) {
    throw new GoogleSheetsApiError(
      401,
      'Chưa có phiên đăng nhập Google để gửi email qua Gmail.',
    );
  }

  const response = await fetch(GMAIL_SEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: rawBase64Url }),
  });

  if (response.status === 401) {
    throw new GoogleSheetsApiError(
      401,
      'Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại bằng Google trong mục Quản trị để tiếp tục gửi email tự động.',
    );
  }

  if (response.status === 403) {
    throw new GoogleSheetsApiError(
      403,
      'Tài khoản Google chưa cấp quyền gửi email (Gmail). Vui lòng đăng xuất và đăng nhập lại bằng Google để chấp thuận quyền gửi Gmail.',
    );
  }

  if (!response.ok) {
    let detail = `Gmail API HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // Ignore unparseable body
    }
    throw new GoogleSheetsApiError(response.status, `Không thể gửi email qua Gmail: ${detail}`);
  }

  const data = (await response.json()) as { id?: string };
  return {
    messageId: String(data.id ?? ''),
  };
}
