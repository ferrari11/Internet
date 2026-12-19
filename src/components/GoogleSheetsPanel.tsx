import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Send,
  Unlink,
  UploadCloud,
} from 'lucide-react';
import type {
  ActivityLogRecord,
  AdminEmailNotificationStatus,
  GoogleSheetsConnectionStatus,
  LeadRecord,
  PackageItem,
  SiteConfig,
} from '../types/vnpt.ts';
import {
  buildActivityLogCsv,
  buildConfigCsv,
  buildLeadsCsv,
  buildPackagesCsv,
  downloadCsvFile,
} from '../lib/csvExport.ts';
import { extractSpreadsheetId } from '../lib/sheetsMapper.ts';
import { classifyAdminUnauthorized } from '../lib/adminAuthFlow.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import type { SheetConfirmRequest } from './SheetConfirmDialog.tsx';

interface GoogleSheetsPanelProps {
  adminToken: string;
  googleToken: string | null;
  googleEmail: string | null;
  isCheckingGoogleAuth: boolean;
  isSigningInGoogle: boolean;
  googleAuthNotice: string | null;
  sheetsStatus: GoogleSheetsConnectionStatus | null;
  emailStatus: AdminEmailNotificationStatus | null;
  packages: PackageItem[];
  leads: LeadRecord[];
  logs: ActivityLogRecord[];
  config: SiteConfig;
  appsScriptCode: string;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onRequestConfirm: (req: SheetConfirmRequest) => void;
  onSheetsDataChanged: (message: string, nextStatus?: GoogleSheetsConnectionStatus) => Promise<void>;
  onEmailStatusChanged: (message: string, nextStatus: AdminEmailNotificationStatus) => void;
  onTokenExpired: () => void;
  onAdminSessionExpired: (message?: string) => void;
}

export function GoogleSheetsPanel({
  adminToken,
  googleToken,
  googleEmail,
  isCheckingGoogleAuth,
  isSigningInGoogle,
  googleAuthNotice,
  sheetsStatus,
  emailStatus,
  packages,
  leads,
  logs,
  config,
  appsScriptCode,
  onGoogleSignIn,
  onGoogleSignOut,
  onRequestConfirm,
  onSheetsDataChanged,
  onEmailStatusChanged,
  onTokenExpired,
  onAdminSessionExpired,
}: GoogleSheetsPanelProps) {
  const [newSheetTitle, setNewSheetTitle] = useState(
    'VNPT Fiber Internet – Quản trị Gói cước & Khách hàng',
  );
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [panelError, setPanelError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showAdvancedScript, setShowAdvancedScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const [emailEnabled, setEmailEnabled] = useState<boolean>(emailStatus?.enabled ?? true);
  const [recipientEmailInput, setRecipientEmailInput] = useState<string>(
    emailStatus?.recipientEmail ?? '',
  );

  useEffect(() => {
    if (emailStatus) {
      setEmailEnabled(emailStatus.enabled);
      setRecipientEmailInput(emailStatus.recipientEmail);
    }
  }, [emailStatus]);

  const needsGoogleAuth = !googleToken;

  const callSheetsApi = async <T,>(
    endpoint: string,
    body?: Record<string, unknown>,
  ): Promise<T | null> => {
    setPanelError(null);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken,
    };
    if (googleToken) {
      headers.Authorization = `Bearer ${googleToken}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify(body ?? {}),
    });

    const data = (await res.json().catch(() => ({}))) as T & {
      message?: string;
      authErrorCode?: string;
      status?: GoogleSheetsConnectionStatus;
    };

    const unauthKind = classifyAdminUnauthorized(res.status, data, {
      isGoogleAction: true,
      hasGoogleToken: Boolean(googleToken),
    });
    if (unauthKind === 'admin_session_expired') {
      onAdminSessionExpired(data.message);
      return null;
    }
    if (unauthKind === 'google_token_expired') {
      onTokenExpired();
      setPanelError(
        data.message || 'Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại bằng Google.',
      );
      return null;
    }

    if (!res.ok) {
      setPanelError(data.message || 'Không thể thực hiện thao tác với Google Sheets.');
      return null;
    }

    return data;
  };

  const handleCreateNewSheet = () => {
    const title = newSheetTitle.trim() || 'VNPT Fiber Internet – Quản trị Gói cước & Khách hàng';
    onRequestConfirm({
      title: 'Tạo Google Sheet mới trên tài khoản Google?',
      description: `Ứng dụng sẽ tạo một Google Sheet mới tên "${title}" gồm 3 trang tính (PACKAGES, LEADS, ACTIVITY_LOG) và ghi sẵn dữ liệu hiện có.`,
      details: [
        `Tab PACKAGES: ${packages.length} gói cước hiện hành`,
        `Tab LEADS: ${leads.length} thông tin khách hàng đăng ký`,
        `Tab ACTIVITY_LOG: ${logs.length} dòng nhật ký hoạt động`,
      ],
      confirmLabel: 'Xác nhận tạo Google Sheet',
      onConfirm: async () => {
        setBusyAction('create');
        try {
          const data = await callSheetsApi<{
            status: GoogleSheetsConnectionStatus;
            message: string;
          }>('/api/sheets/create', { title });
          if (data?.status) {
            await onSheetsDataChanged(data.message, data.status);
          }
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleConnectExistingSheet = () => {
    const parsedId = extractSpreadsheetId(sheetUrlInput);
    if (!parsedId) {
      setPanelError(
        'Đường dẫn hoặc ID Google Sheet chưa đúng định dạng. Ví dụ: https://docs.google.com/spreadsheets/d/1BxiMVs0.../edit',
      );
      return;
    }

    onRequestConfirm({
      title: 'Liên kết với Google Sheet có sẵn?',
      description:
        'Ứng dụng sẽ đọc dữ liệu từ các tab PACKAGES, LEADS, ACTIVITY_LOG (và chỉ tự động tạo thêm tab nào còn thiếu, không ghi đè dữ liệu sẵn có).',
      details: [`Mã Google Sheet: ${parsedId}`],
      confirmLabel: 'Xác nhận liên kết',
      onConfirm: async () => {
        setBusyAction('connect');
        try {
          const data = await callSheetsApi<{
            status: GoogleSheetsConnectionStatus;
            message: string;
          }>('/api/sheets/connect', { spreadsheetIdOrUrl: sheetUrlInput.trim() });
          if (data?.status) {
            setSheetUrlInput('');
            await onSheetsDataChanged(data.message, data.status);
          }
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handlePullFromSheet = async () => {
    setBusyAction('pull');
    try {
      const data = await callSheetsApi<{
        status: GoogleSheetsConnectionStatus;
        message: string;
      }>('/api/sheets/pull');
      if (data?.status) {
        await onSheetsDataChanged(data.message, data.status);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushToSheet = () => {
    const pendingCount = sheetsStatus?.pendingLeadsCount ?? 0;
    onRequestConfirm({
      title: 'Đồng bộ dữ liệu lên Google Sheet?',
      description: `Thao tác này sẽ cập nhật lại danh sách gói cước trong tab PACKAGES và ghi bổ sung các đơn đăng ký chưa đồng bộ vào tab LEADS của "${sheetsStatus?.spreadsheetTitle || 'Google Sheet'}".`,
      details: [
        `Ghi cập nhật ${packages.length} gói cước vào tab PACKAGES`,
        pendingCount > 0
          ? `Ghi bổ sung ${pendingCount} đơn đăng ký đang chờ vào tab LEADS`
          : 'Tất cả đơn đăng ký hiện có đã được ghi trên Google Sheet',
      ],
      confirmLabel: 'Xác nhận đẩy dữ liệu',
      onConfirm: async () => {
        setBusyAction('push');
        try {
          const data = await callSheetsApi<{
            status: GoogleSheetsConnectionStatus;
            message: string;
          }>('/api/sheets/push');
          if (data?.status) {
            await onSheetsDataChanged(data.message, data.status);
          }
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleDisconnectSheet = () => {
    onRequestConfirm({
      title: 'Ngắt liên kết Google Sheet hiện tại?',
      description:
        'Trang web sẽ ngừng đồng bộ tự động với Google Sheet này (dữ liệu trên file Google Sheet của bạn vẫn được giữ nguyên, không bị xóa).',
      confirmLabel: 'Ngắt liên kết',
      tone: 'danger',
      onConfirm: async () => {
        setBusyAction('disconnect');
        try {
          const data = await callSheetsApi<{
            status: GoogleSheetsConnectionStatus;
            message: string;
          }>('/api/sheets/disconnect');
          if (data?.status) {
            await onSheetsDataChanged(data.message, data.status);
          }
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleSaveEmailSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setBusyAction('email-save');
    try {
      const res = await fetch('/api/admin/email-settings', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': adminToken,
        },
        body: JSON.stringify({
          enabled: emailEnabled,
          recipientEmail: recipientEmailInput.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        emailStatus?: AdminEmailNotificationStatus;
        message?: string;
        authErrorCode?: string;
      };
      if (classifyAdminUnauthorized(res.status, data) === 'admin_session_expired') {
        onAdminSessionExpired(data.message);
        return;
      }
      if (!res.ok || !data.emailStatus) {
        setEmailError(data.message || 'Không thể lưu cài đặt email thông báo.');
        return;
      }
      onEmailStatusChanged(
        data.message || 'Đã lưu cài đặt gửi email thông báo quản trị.',
        data.emailStatus,
      );
    } catch {
      setEmailError('Mất kết nối khi lưu cài đặt email quản trị.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTestEmail = () => {
    const targetEmail = recipientEmailInput.trim() || emailStatus?.recipientEmail || '';
    if (!targetEmail) {
      setEmailError('Vui lòng nhập địa chỉ email nhận thông báo trước khi gửi thử.');
      return;
    }

    onRequestConfirm({
      title: 'Gửi email kiểm tra qua Gmail?',
      description: `Ứng dụng sẽ gửi 01 email kiểm tra đến hộp thư quản trị "${targetEmail}" thông qua tài khoản Gmail đã kết nối.`,
      details: [
        `Người nhận: ${targetEmail}`,
        `Tài khoản gửi: ${googleEmail || emailStatus?.connectedEmail || 'Tài khoản Google đã đăng nhập'}`,
      ],
      confirmLabel: 'Xác nhận gửi email thử',
      onConfirm: async () => {
        setEmailError(null);
        setBusyAction('email-test');
        try {
          // Ensure latest recipient/toggle is persisted before sending test email
          const saveRes = await fetch('/api/admin/email-settings', {
            method: 'PUT',
            cache: 'no-store',
            headers: {
              'Content-Type': 'application/json',
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({
              enabled: emailEnabled,
              recipientEmail: targetEmail,
            }),
          });
          if (!saveRes.ok) {
            const errData = (await saveRes.json().catch(() => ({}))) as {
              message?: string;
              authErrorCode?: string;
            };
            if (classifyAdminUnauthorized(saveRes.status, errData) === 'admin_session_expired') {
              onAdminSessionExpired(errData.message);
              return;
            }
            setEmailError(errData.message || 'Địa chỉ email quản trị không hợp lệ.');
            return;
          }

          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Admin-Token': adminToken,
          };
          if (googleToken) {
            headers.Authorization = `Bearer ${googleToken}`;
          }

          const res = await fetch('/api/admin/email-test', {
            method: 'POST',
            cache: 'no-store',
            headers,
          });
          const data = (await res.json().catch(() => ({}))) as {
            emailStatus?: AdminEmailNotificationStatus;
            message?: string;
            authErrorCode?: string;
          };

          const unauthKind = classifyAdminUnauthorized(res.status, data, {
            isGoogleAction: true,
            hasGoogleToken: Boolean(googleToken),
          });
          if (unauthKind === 'admin_session_expired') {
            onAdminSessionExpired(data.message);
            return;
          }
          if (unauthKind === 'google_token_expired') {
            onTokenExpired();
            setEmailError(
              data.message ||
                'Phiên đăng nhập Google đã hết hạn. Vui lòng nhấn Sign in with Google để cấp quyền gửi Gmail.',
            );
            return;
          }

          if (!res.ok || !data.emailStatus) {
            setEmailError(data.message || 'Không thể gửi email kiểm tra qua Gmail.');
            return;
          }

          onEmailStatusChanged(
            data.message || `Đã gửi email kiểm tra thành công tới ${targetEmail}.`,
            data.emailStatus,
          );
        } catch {
          setEmailError('Không thể kết nối máy chủ khi gửi email kiểm tra.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleCopyScript = async () => {
    if (!appsScriptCode) return;
    await navigator.clipboard.writeText(appsScriptCode);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const gmailActive = Boolean(googleToken || emailStatus?.gmailReady);

  return (
    <div className="space-y-6">
      {/* Admin Email Notification Card (Gmail API) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F9FC] border border-slate-200 text-[#0066B3] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#003B71]">
                  Thông báo Email cho Quản trị viên (Gmail)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    gmailActive && emailEnabled ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {gmailActive && emailEnabled ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sẵn sàng gửi tự động</span>
                    </>
                  ) : !emailEnabled ? (
                    <span>Đang tạm tắt</span>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cần đăng nhập Google để gửi qua Gmail</span>
                    </>
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Tự động gửi email chi tiết (mã đăng ký, họ tên, SĐT, gói cước, địa chỉ lắp đặt) về
                hộp thư quản trị ngay khi khách hàng gửi yêu cầu tư vấn thành công.
              </p>
            </div>
          </div>

          {emailStatus && (emailStatus.sentCount > 0 || emailStatus.lastSentAt) && (
            <div className="text-right text-xs text-slate-500 tabular-nums">
              <p className="font-semibold text-[#003B71]">Đã gửi: {emailStatus.sentCount} email</p>
              {emailStatus.lastSentAt && (
                <p>Gần nhất: {new Date(emailStatus.lastSentAt).toLocaleString('vi-VN')}</p>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSaveEmailSettings} className="mt-4 pt-4 border-t border-slate-100 space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="admin-notification-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email quản trị nhận thông báo
              </label>
              <input
                id="admin-notification-email"
                type="email"
                required
                value={recipientEmailInput}
                onChange={(e) => setRecipientEmailInput(e.target.value)}
                placeholder="Ví dụ: quan-tri@gmail.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-[#0B1F3A] bg-white focus:border-[#0066B3]"
              />
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'email-save' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Lưu cài đặt email</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null || !gmailActive}
                onClick={handleSendTestEmail}
                title={
                  gmailActive
                    ? 'Gửi thử 1 email thông báo tới hộp thư quản trị'
                    : 'Hãy đăng nhập Google bên dưới trước khi gửi email thử'
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] hover:bg-sky-100 border border-[#0066B3]/30 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busyAction === 'email-test' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Gửi email thử nghiệm</span>
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0066B3]"
            />
            <span>Tự động gửi email thông báo cho quản trị viên ngay khi có khách đăng ký mới</span>
          </label>

          {(emailError || emailStatus?.lastError) && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{emailError || emailStatus?.lastError}</span>
            </div>
          )}
        </form>
      </div>
      {/* Live Status Banner if a spreadsheet is already linked */}
      {sheetsStatus?.connected && (
        <div className="rounded-xl border border-slate-200 bg-[#F5F9FC] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    sheetsStatus.hasLiveToken && !sheetsStatus.tokenExpired
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {sheetsStatus.hasLiveToken && !sheetsStatus.tokenExpired ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Đang đồng bộ trực tiếp với Google Sheets</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Cần đăng nhập lại Google để tiếp tục ghi/đọc tự động</span>
                    </>
                  )}
                </span>
              </div>

              <h3 className="text-base font-bold text-[#003B71]">
                {sheetsStatus.spreadsheetTitle || 'Google Sheet VNPT'}
              </h3>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                {sheetsStatus.connectedEmail && (
                  <span>Tài khoản: {sheetsStatus.connectedEmail}</span>
                )}
                {sheetsStatus.lastSyncedAt && (
                  <span className="tabular-nums">
                    Đồng bộ gần nhất:{' '}
                    {new Date(sheetsStatus.lastSyncedAt).toLocaleString('vi-VN')}
                  </span>
                )}
                {sheetsStatus.pendingLeadsCount > 0 && (
                  <span className="font-semibold text-amber-700">
                    {sheetsStatus.pendingLeadsCount} đơn đăng ký đang chờ đẩy lên Sheet
                  </span>
                )}
              </div>
            </div>

            {sheetsStatus.spreadsheetUrl && (
              <a
                href={sheetsStatus.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0066B3] bg-white hover:bg-sky-50 border border-[#0066B3]/30 rounded-lg"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>Mở file Google Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {sheetsStatus.lastSyncError && (
            <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{sheetsStatus.lastSyncError}</span>
            </div>
          )}

          {!needsGoogleAuth && (
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handlePullFromSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'pull' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Tải gói cước &amp; đơn từ Google Sheet</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handlePushToSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#003B71] bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'push' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  Đẩy dữ liệu lên Google Sheet
                  {sheetsStatus.pendingLeadsCount > 0
                    ? ` (${sheetsStatus.pendingLeadsCount} đơn chờ)`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleDisconnectSheet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer disabled:opacity-60 ml-auto"
              >
                <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ngắt liên kết</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Auth Gate for Google Sheets Workspace API */}
      {isCheckingGoogleAuth ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 flex items-center justify-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0066B3]" />
          <span>Đang kiểm tra phiên kết nối Google Sheets...</span>
        </div>
      ) : needsGoogleAuth ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="max-w-xl">
            <div className="w-11 h-11 rounded-xl bg-[#F5F9FC] border border-slate-200 text-[#0066B3] flex items-center justify-center mb-4">
              <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold text-[#003B71]">
              {sheetsStatus?.connected
                ? 'Đăng nhập lại Google để tiếp tục đồng bộ Google Sheets'
                : 'Kết nối tài khoản Google Sheets làm Backend dữ liệu'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Kết nối Google Sheets cho phép ứng dụng đọc và cập nhật bảng gói cước từ tab{' '}
              <span className="font-semibold text-xs text-[#003B71]">PACKAGES</span>, đồng thời tự động
              ghi mọi thông tin khách hàng đăng ký mới vào tab{' '}
              <span className="font-semibold text-xs text-[#003B71]">LEADS</span> ngay lập tức.
            </p>

            <ul className="mt-4 space-y-1.5 text-xs sm:text-sm text-slate-600">
              <li>• Tự động tạo file Google Sheet chuẩn hoặc liên kết với bảng tính có sẵn</li>
              <li>• Thêm/sửa gói cước trên web hoặc trực tiếp trên Google Sheet đều đồng bộ</li>
              <li>• Mọi yêu cầu đăng ký từ biểu mẫu trên trang tự động lưu thành dòng mới</li>
            </ul>

            {(googleAuthNotice || panelError) && (
              <div className="mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {googleAuthNotice || panelError}
              </div>
            )}

            <div className="mt-5">
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={isSigningInGoogle}
                label="Sign in with Google"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Signed-in Google Account Strip */}
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Đã kết nối Google Sheets &amp; Gmail với tài khoản{' '}
                <strong className="text-[#003B71]">{googleEmail || 'Google'}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onGoogleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#003B71] hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ngắt phiên Google</span>
            </button>
          </div>

          {panelError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{panelError}</span>
            </div>
          )}

          {/* Create New or Link Existing Google Sheet */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Option A: Auto-create a ready-to-use Google Sheet */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#003B71] font-bold text-sm sm:text-base">
                  <FilePlus2 className="w-4 h-4 text-[#0066B3]" aria-hidden="true" />
                  <span>Tạo Google Sheet mới tự động</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Tạo ngay 1 bảng tính mới trên Google Drive của bạn với 3 tab chuẩn{' '}
                  <strong className="font-semibold text-[#003B71]">PACKAGES</strong>,{' '}
                  <strong className="font-semibold text-[#003B71]">LEADS</strong>,{' '}
                  <strong className="font-semibold text-[#003B71]">ACTIVITY_LOG</strong> và nạp sẵn bảng gói
                  cước hiện hành.
                </p>
                <div className="mt-4">
                  <label
                    htmlFor="new-sheet-title"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Tên file Google Sheet mới
                  </label>
                  <input
                    id="new-sheet-title"
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    placeholder="VD: VNPT Fiber Internet – Quản trị"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-[#0B1F3A]"
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleCreateNewSheet}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'create' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Tạo &amp; kết nối Google Sheet mới</span>
                </button>
              </div>
            </div>

            {/* Option B: Link an existing Google Sheet by URL or ID */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#003B71] font-bold text-sm sm:text-base">
                  <Link2 className="w-4 h-4 text-[#0066B3]" aria-hidden="true" />
                  <span>Liên kết Google Sheet có sẵn</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Dán đường dẫn (URL) hoặc ID của Google Sheet bạn muốn dùng làm backend. Hệ thống
                  sẽ tự kiểm tra các tab hiện có và giữ nguyên dữ liệu sẵn có của bạn.
                </p>
                <div className="mt-4">
                  <label
                    htmlFor="existing-sheet-url"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Đường dẫn hoặc ID Google Sheet
                  </label>
                  <input
                    id="existing-sheet-url"
                    type="text"
                    value={sheetUrlInput}
                    onChange={(e) => setSheetUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-[#0B1F3A]"
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={busyAction !== null || !sheetUrlInput.trim()}
                  onClick={handleConnectExistingSheet}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#003B71] bg-[#F5F9FC] hover:bg-slate-200/70 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'connect' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Kết nối Google Sheet này</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional CSV Export & Unattended Apps Script Fallback */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedScript((prev) => !prev)}
          className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#003B71]">
              Tùy chọn xuất CSV &amp; chạy nền 24/7 bằng Google Apps Script
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Xuất nhanh 4 file CSV dữ liệu hoặc triển khai Google Apps Script nếu cần đồng bộ không cần
              đăng nhập lại phiên.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#0066B3] shrink-0">
            {showAdvancedScript ? 'Thu gọn' : 'Mở rộng'}
          </span>
        </button>

        {showAdvancedScript && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadCsvFile('Sheet1_LEADS.csv', buildLeadsCsv(leads))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] border border-slate-300 hover:border-[#0066B3] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> LEADS.csv
              </button>
              <button
                type="button"
                onClick={() => downloadCsvFile('Sheet2_PACKAGES.csv', buildPackagesCsv(packages))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] border border-slate-300 hover:border-[#0066B3] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> PACKAGES.csv
              </button>
              <button
                type="button"
                onClick={() => downloadCsvFile('Sheet3_CONFIG.csv', buildConfigCsv(config))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] border border-slate-300 hover:border-[#0066B3] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CONFIG.csv
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsvFile('Sheet4_ACTIVITY_LOG.csv', buildActivityLogCsv(logs))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] border border-slate-300 hover:border-[#0066B3] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> ACTIVITY_LOG.csv
              </button>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-slate-700">
                  Mã nguồn Google Apps Script (google-apps-script/Code.gs)
                </p>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer"
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép Code.gs</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0B1F3A] text-sky-100 text-xs font-mono overflow-x-auto max-h-60 leading-relaxed">
                <code>{appsScriptCode || '// Đang tải mã nguồn Google Apps Script...'}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
