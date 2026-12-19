import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAdminUnauthorized,
  formatGoogleAuthErrorMessage,
  resolvePasscodeAuthMode,
  resolvePasscodeEndpoint,
} from './adminAuthFlow.ts';

test('resolvePasscodeAuthMode prevents submitting into setup mode while loading or on fetch error', () => {
  assert.equal(resolvePasscodeAuthMode(null, true, null), 'loading');
  assert.equal(resolvePasscodeAuthMode(null, false, 'Network error'), 'error');
  assert.equal(resolvePasscodeAuthMode(null, false, null), 'error');
  assert.equal(
    resolvePasscodeAuthMode(
      { configured: false, managedByEnv: false, storage_mode: 'local_sheets_mirror' },
      false,
      null,
    ),
    'setup',
  );
  assert.equal(
    resolvePasscodeAuthMode(
      { configured: true, managedByEnv: true, storage_mode: 'local_sheets_mirror' },
      false,
      null,
    ),
    'login',
  );
});

test('resolvePasscodeEndpoint maps login and setup modes accurately', () => {
  assert.equal(resolvePasscodeEndpoint('login'), '/api/admin/auth/login');
  assert.equal(resolvePasscodeEndpoint('setup'), '/api/admin/auth/setup');
});

test('classifyAdminUnauthorized cleanly separates admin session expiry from Google token expiry', () => {
  assert.equal(classifyAdminUnauthorized(200, {}), 'none');
  assert.equal(
    classifyAdminUnauthorized(
      401,
      { authErrorCode: 'ADMIN_SESSION_EXPIRED' },
      { isGoogleAction: true, hasGoogleToken: true },
    ),
    'admin_session_expired',
  );
  assert.equal(
    classifyAdminUnauthorized(401, {}, { isGoogleAction: true, hasGoogleToken: true }),
    'google_token_expired',
  );
  assert.equal(
    classifyAdminUnauthorized(401, {}, { isGoogleAction: false, hasGoogleToken: false }),
    'admin_session_expired',
  );
});

test('formatGoogleAuthErrorMessage explains unauthorized public domains and guides passcode login', () => {
  const domainMsg = formatGoogleAuthErrorMessage({ code: 'auth/unauthorized-domain' });
  assert.match(domainMsg, /Tên miền công khai/i);
  assert.match(domainMsg, /mật khẩu quản trị/i);

  const popupMsg = formatGoogleAuthErrorMessage({ code: 'auth/popup-blocked' });
  assert.match(popupMsg, /pop-up/i);
});
