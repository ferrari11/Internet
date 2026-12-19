export interface AdminAuthStatusInfo {
  configured: boolean;
  managedByEnv: boolean;
  storage_mode: string;
  sheets_connected?: boolean;
}

export type PasscodeAuthMode = 'loading' | 'error' | 'login' | 'setup';

export type UnauthorizedKind = 'none' | 'admin_session_expired' | 'google_token_expired';

export function resolvePasscodeAuthMode(
  authStatus: AdminAuthStatusInfo | null,
  loading: boolean,
  error: string | null,
): PasscodeAuthMode {
  if (loading) return 'loading';
  if (error || !authStatus) return 'error';
  return authStatus.configured ? 'login' : 'setup';
}

export function resolvePasscodeEndpoint(
  mode: Extract<PasscodeAuthMode, 'login' | 'setup'>,
): '/api/admin/auth/login' | '/api/admin/auth/setup' {
  return mode === 'login' ? '/api/admin/auth/login' : '/api/admin/auth/setup';
}

/**
 * Distinguishes an expired/invalid admin bearer session from an expired Google
 * Workspace OAuth access token so the UI takes the exact right recovery action.
 */
export function classifyAdminUnauthorized(
  status: number,
  payload: { authErrorCode?: string } | null | undefined,
  options?: { isGoogleAction?: boolean; hasGoogleToken?: boolean },
): UnauthorizedKind {
  if (status !== 401) return 'none';
  if (payload?.authErrorCode === 'ADMIN_SESSION_EXPIRED') {
    return 'admin_session_expired';
  }
  if (options?.isGoogleAction || options?.hasGoogleToken) {
    return 'google_token_expired';
  }
  return 'admin_session_expired';
}

export function formatGoogleAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/unauthorized-domain') {
    return 'Tên miền công khai này chưa được cấp phép đăng nhập Google OAuth. Vui lòng đăng nhập bằng mật khẩu quản trị bên dưới.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép pop-up hoặc dùng mật khẩu quản trị bên dưới.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Cửa sổ đăng nhập Google đã bị đóng trước khi hoàn tất. Vui lòng thử lại hoặc dùng mật khẩu quản trị.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Không thể kết nối dịch vụ đăng nhập Google do lỗi mạng. Bạn vẫn có thể đăng nhập bằng mật khẩu quản trị.';
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại hoặc dùng mật khẩu quản trị bên dưới.';
}
