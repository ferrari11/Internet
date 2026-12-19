import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Save,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivityLogRecord,
  AdminEmailNotificationStatus,
  GoogleSheetsConnectionStatus,
  LeadRecord,
  LeadStatus,
  PackageItem,
  SiteConfig,
} from '../types/vnpt.ts';
import { LEAD_STATUS_LABELS } from '../types/vnpt.ts';
import { formatVndPrice } from '../lib/validation.ts';
import {
  buildActivityLogCsv,
  buildLeadsCsv,
  buildPackagesCsv,
  downloadCsvFile,
} from '../lib/csvExport.ts';
import {
  clearGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogleSheets,
  signOutGoogle,
} from '../lib/googleAuth.ts';
import {
  classifyAdminUnauthorized,
  formatGoogleAuthErrorMessage,
  resolvePasscodeAuthMode,
  resolvePasscodeEndpoint,
  type AdminAuthStatusInfo,
} from '../lib/adminAuthFlow.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import { GoogleSheetsPanel } from './GoogleSheetsPanel.tsx';
import { SheetConfirmDialog, type SheetConfirmRequest } from './SheetConfirmDialog.tsx';

interface AdminPortalModalProps {
  open: boolean;
  config: SiteConfig;
  onClose: () => void;
  onPackagesUpdated: () => void;
  onConfigUpdated: () => void;
}

type AdminTab = 'sheets' | 'packages' | 'leads' | 'activity';

const STATUS_OPTIONS: LeadStatus[] = [
  'MOI_DANG_KY',
  'DANG_TU_VAN',
  'KIEM_TRA_HA_TANG',
  'CHOT_LAP_DAT',
  'HOAN_THANH',
  'HUY',
];

export function AdminPortalModal({
  open,
  config,
  onClose,
  onPackagesUpdated,
  onConfigUpdated,
}: AdminPortalModalProps) {
  // Keep admin session token and Google OAuth access token strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [isCheckingGoogleAuth, setIsCheckingGoogleAuth] = useState(true);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);

  const [authStatus, setAuthStatus] = useState<AdminAuthStatusInfo | null>(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('sheets');
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(false);
  const [sheetsStatus, setSheetsStatus] = useState<GoogleSheetsConnectionStatus | null>(null);
  const [emailStatus, setEmailStatus] = useState<AdminEmailNotificationStatus | null>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [appsScriptCode, setAppsScriptCode] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [confirmRequest, setConfirmRequest] = useState<SheetConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [showNewPkgForm, setShowNewPkgForm] = useState(false);
  const [newPkg, setNewPkg] = useState<PackageItem>({
    package_code: '',
    package_name: '',
    download_speed: 200,
    upload_speed: 200,
    monthly_price: 220000,
    installation_fee: 'Theo chính sách khu vực',
    equipment: 'Modem Wi-Fi 6',
    promotion: 'Ưu đãi cước đóng trước',
    target_customer: 'Hộ gia đình / Văn phòng nhỏ',
    description: '',
    segment: 'FAMILY',
    is_featured: false,
    is_sample: false,
    is_active: true,
    display_order: 20,
  });

  // Local edit states for lead updates
  const [leadEdits, setLeadEdits] = useState<
    Record<string, { lead_status: LeadStatus; assigned_to: string; follow_up_note: string }>
  >({});

  // Subscribe to Firebase Auth state for in-memory Google Sheets OAuth session
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setGoogleToken(accessToken);
        setGoogleEmail(signedInUser.email);
        setIsCheckingGoogleAuth(false);
      },
      () => {
        setGoogleToken(null);
        setGoogleEmail(null);
        setIsCheckingGoogleAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  const handleAdminSessionExpired = useCallback((message?: string) => {
    setToken(null);
    setFeedbackMsg(null);
    setErrorBanner(null);
    setAuthError(message || 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    setAuthStatusError(null);
    try {
      const res = await fetch('/api/admin/auth/status', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as AdminAuthStatusInfo | null;
      if (!res.ok || !data || typeof data.configured !== 'boolean') {
        setAuthStatus(null);
        setAuthStatusError('Không thể kiểm tra trạng thái xác thực quản trị từ máy chủ.');
        return null;
      }
      setAuthStatus(data);
      return data;
    } catch {
      setAuthStatus(null);
      setAuthStatusError('Không thể kết nối máy chủ xác thực. Vui lòng thử lại.');
      return null;
    } finally {
      setAuthStatusLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(
    async (authToken: string) => {
      setIsLoadingAdminData(true);
      try {
        const headers = { Authorization: `Bearer ${authToken}` };
        const [leadsRes, pkgRes, actRes, scriptRes, sheetsRes] = await Promise.all([
          fetch('/api/admin/leads', { headers, cache: 'no-store' }),
          fetch('/api/admin/packages', { headers, cache: 'no-store' }),
          fetch('/api/admin/activity', { headers, cache: 'no-store' }),
          fetch('/api/admin/apps-script-source', { headers, cache: 'no-store' }),
          fetch('/api/sheets/status', { headers, cache: 'no-store' }),
        ]);

        const responses = [leadsRes, pkgRes, actRes, scriptRes, sheetsRes];
        const unauthorizedRes = responses.find((res) => res.status === 401);
        if (unauthorizedRes) {
          const payload = (await unauthorizedRes.json().catch(() => ({}))) as { message?: string };
          handleAdminSessionExpired(payload.message);
          return;
        }

        if (leadsRes.ok) {
          const data = (await leadsRes.json()) as { leads: LeadRecord[] };
          const loadedLeads = Array.isArray(data.leads) ? data.leads : [];
          setLeads(loadedLeads);
          const map: Record<
            string,
            { lead_status: LeadStatus; assigned_to: string; follow_up_note: string }
          > = {};
          for (const l of loadedLeads) {
            map[l.lead_id] = {
              lead_status: l.lead_status,
              assigned_to: l.assigned_to,
              follow_up_note: l.follow_up_note,
            };
          }
          setLeadEdits(map);
        }

        if (pkgRes.ok) {
          const data = (await pkgRes.json()) as { packages: PackageItem[] };
          setPackages(Array.isArray(data.packages) ? data.packages : []);
        }

        if (actRes.ok) {
          const data = (await actRes.json()) as { logs: ActivityLogRecord[] };
          setLogs(Array.isArray(data.logs) ? data.logs : []);
        }

        if (scriptRes.ok) {
          const data = (await scriptRes.json()) as { source: string };
          setAppsScriptCode(data.source || '');
        }

        if (sheetsRes.ok) {
          const data = (await sheetsRes.json()) as {
            status: GoogleSheetsConnectionStatus;
            emailStatus?: AdminEmailNotificationStatus;
          };
          setSheetsStatus(data.status);
          if (data.emailStatus) {
            setEmailStatus(data.emailStatus);
          }
        }
      } catch {
        setErrorBanner(
          'Không thể tải đầy đủ dữ liệu quản trị từ máy chủ. Vui lòng nhấn Tải lại dữ liệu.',
        );
      } finally {
        setIsLoadingAdminData(false);
      }
    },
    [handleAdminSessionExpired],
  );

  useEffect(() => {
    if (!open) return;
    void fetchAuthStatus();
  }, [open, fetchAuthStatus]);

  useEffect(() => {
    if (open && token) {
      void loadAdminData(token);
    }
  }, [open, token, loadAdminData]);

  // Lock background page scroll and support Escape key while Admin Portal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmRequest && !confirmBusy) {
          setConfirmRequest(null);
        } else if (!confirmRequest) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, confirmRequest, confirmBusy]);

  if (!open) return null;

  const passcodeMode = resolvePasscodeAuthMode(authStatus, authStatusLoading, authStatusError);

  const handleGoogleAdminLogin = async () => {
    setAuthError(null);
    setGoogleAuthNotice(null);
    setIsSigningInGoogle(true);
    try {
      const result = await signInWithGoogleSheets();
      setGoogleToken(result.accessToken);
      setGoogleEmail(result.user.email);

      const res = await fetch('/api/admin/auth/google', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${result.accessToken}`,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        token?: string;
        message?: string;
        sheetsStatus?: GoogleSheetsConnectionStatus;
        emailStatus?: AdminEmailNotificationStatus;
      };

      if (!res.ok || !data.success || !data.token) {
        setAuthError(
          data.message || 'Tài khoản Google chưa được cấp quyền quản trị. Hãy dùng mật khẩu quản trị.',
        );
        return;
      }

      setToken(data.token);
      setFeedbackMsg(null);
      setErrorBanner(null);
      if (data.sheetsStatus) {
        setSheetsStatus(data.sheetsStatus);
      }
      if (data.emailStatus) {
        setEmailStatus(data.emailStatus);
      }
      setActiveTab('sheets');
      onConfigUpdated();
    } catch (err) {
      setAuthError(formatGoogleAuthErrorMessage(err));
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleConnectGoogleInsidePortal = async () => {
    if (!token) return;
    setGoogleAuthNotice(null);
    setErrorBanner(null);
    setIsSigningInGoogle(true);
    try {
      const result = await signInWithGoogleSheets();
      setGoogleToken(result.accessToken);
      setGoogleEmail(result.user.email);

      const res = await fetch('/api/sheets/session', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'X-Admin-Token': token,
          Authorization: `Bearer ${result.accessToken}`,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: GoogleSheetsConnectionStatus;
        emailStatus?: AdminEmailNotificationStatus;
        message?: string;
        authErrorCode?: string;
      };

      if (classifyAdminUnauthorized(res.status, data) === 'admin_session_expired') {
        handleAdminSessionExpired(data.message);
        return;
      }

      if (!res.ok) {
        setGoogleAuthNotice(data.message || 'Không thể kết nối phiên Google.');
        return;
      }

      if (data.status) {
        setSheetsStatus(data.status);
      }
      if (data.emailStatus) {
        setEmailStatus(data.emailStatus);
      }
      setFeedbackMsg(
        `Đã kết nối tài khoản Google (${result.user.email || 'Google'}) cho Google Sheets & gửi email thông báo Gmail.`,
      );
      onConfigUpdated();
    } catch (err) {
      setGoogleAuthNotice(formatGoogleAuthErrorMessage(err));
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    setGoogleToken(null);
    setGoogleEmail(null);
    setFeedbackMsg('Đã ngắt phiên đăng nhập Google trên trình duyệt.');
  };

  const handleGoogleTokenExpired = () => {
    clearGoogleAccessToken();
    setGoogleToken(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const trimmedPasscode = passcode.trim();
    if (trimmedPasscode.length < 6) {
      setAuthError('Mật khẩu quản trị cần ít nhất 6 ký tự.');
      return;
    }

    setAuthLoading(true);
    try {
      let currentStatus = authStatus;
      if (!currentStatus) {
        currentStatus = await fetchAuthStatus();
      }
      if (!currentStatus) {
        setAuthError('Không thể kết nối máy chủ xác thực. Vui lòng thử lại.');
        return;
      }

      const mode = currentStatus.configured ? 'login' : 'setup';
      const endpoint = resolvePasscodeEndpoint(mode);

      let res = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmedPasscode }),
      });
      let data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        token?: string;
        message?: string;
        alreadyConfigured?: boolean;
        needsSetup?: boolean;
      };

      // Seamless recovery if server already has a passcode configured (e.g., via ADMIN_PASSCODE env or another session)
      if (mode === 'setup' && (res.status === 409 || data.alreadyConfigured)) {
        setAuthStatus((prev) =>
          prev ? { ...prev, configured: true } : { configured: true, managedByEnv: false, storage_mode: 'local_sheets_mirror' },
        );
        res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: trimmedPasscode }),
        });
        data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          token?: string;
          message?: string;
        };
      } else if (mode === 'login' && (res.status === 400 && data.needsSetup)) {
        setAuthStatus((prev) =>
          prev ? { ...prev, configured: false, managedByEnv: false } : prev,
        );
        setAuthError(
          'Hệ thống chưa có mật khẩu quản trị trên máy chủ này. Vui lòng nhấn lại nút bên dưới để thiết lập mật khẩu lần đầu.',
        );
        return;
      }

      if (!res.ok || !data.success || !data.token) {
        setAuthError(data.message || 'Xác thực thất bại. Vui lòng kiểm tra lại mật khẩu.');
        return;
      }

      setToken(data.token);
      setPasscode('');
      setFeedbackMsg(null);
      setErrorBanner(null);
      setActiveTab('sheets');
      setAuthStatus((prev) => (prev ? { ...prev, configured: true } : prev));
    } catch {
      setAuthError('Không thể kết nối máy chủ xác thực. Vui lòng kiểm tra mạng và thử lại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const executeConfirmRequest = async () => {
    if (!confirmRequest) return;
    setConfirmBusy(true);
    try {
      await confirmRequest.onConfirm();
      setConfirmRequest(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const performSaveLead = async (leadId: string) => {
    if (!token) return;
    const edit = leadEdits[leadId];
    if (!edit) return;

    setSavingId(leadId);
    setFeedbackMsg(null);
    setErrorBanner(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      if (googleToken) {
        headers['X-Google-Access-Token'] = googleToken;
      }

      const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers,
        body: JSON.stringify(edit),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        authErrorCode?: string;
        sheetsStatus?: GoogleSheetsConnectionStatus;
      };
      if (data.sheetsStatus) {
        setSheetsStatus(data.sheetsStatus);
      }
      const unauthKind = classifyAdminUnauthorized(res.status, data, {
        hasGoogleToken: Boolean(googleToken),
      });
      if (unauthKind === 'admin_session_expired') {
        handleAdminSessionExpired(data.message);
        return;
      }
      if (unauthKind === 'google_token_expired') {
        handleGoogleTokenExpired();
        setErrorBanner(
          data.message || 'Phiên Google Sheets đã hết hạn. Vui lòng đăng nhập lại Google ở tab Google Sheets.',
        );
        return;
      }
      if (!res.ok) {
        setErrorBanner(data.message || 'Không thể cập nhật thông tin khách hàng.');
        return;
      }

      setFeedbackMsg(
        sheetsStatus?.connected
          ? `Đã cập nhật khách hàng ${leadId} và ghi đồng bộ lên Google Sheet.`
          : `Đã cập nhật khách hàng ${leadId}.`,
      );
      await loadAdminData(token);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveLead = (lead: LeadRecord) => {
    const edit = leadEdits[lead.lead_id];
    if (!edit) return;

    if (sheetsStatus?.connected) {
      setConfirmRequest({
        title: 'Cập nhật dòng khách hàng trên Google Sheet?',
        description: `Thay đổi trạng thái chăm sóc của khách hàng "${lead.full_name}" sẽ được ghi trực tiếp vào tab LEADS của Google Sheet "${sheetsStatus.spreadsheetTitle || 'VNPT'}".`,
        details: [
          `Mã đăng ký: ${lead.lead_id}`,
          `Trạng thái mới: ${LEAD_STATUS_LABELS[edit.lead_status]}`,
          edit.assigned_to ? `Nhân viên phụ trách: ${edit.assigned_to}` : 'Chưa gắn nhân viên phụ trách',
        ],
        confirmLabel: 'Xác nhận lưu lên Sheet',
        onConfirm: () => performSaveLead(lead.lead_id),
      });
      return;
    }

    void performSaveLead(lead.lead_id);
  };

  const handlePackageFieldChange = (
    code: string,
    field: keyof PackageItem,
    value: string | number | boolean,
  ) => {
    setPackages((prev) =>
      prev.map((pkg) => (pkg.package_code === code ? { ...pkg, [field]: value } : pkg)),
    );
  };

  const performSavePackage = async (pkg: PackageItem, isNew = false) => {
    if (!token) return;
    setSavingId(pkg.package_code);
    setFeedbackMsg(null);
    setErrorBanner(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      if (googleToken) {
        headers['X-Google-Access-Token'] = googleToken;
      }

      const res = await fetch('/api/admin/packages', {
        method: 'PUT',
        cache: 'no-store',
        headers,
        body: JSON.stringify(pkg),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        authErrorCode?: string;
        sheetsStatus?: GoogleSheetsConnectionStatus;
      };
      if (data.sheetsStatus) {
        setSheetsStatus(data.sheetsStatus);
      }
      const unauthKind = classifyAdminUnauthorized(res.status, data, {
        hasGoogleToken: Boolean(googleToken),
      });
      if (unauthKind === 'admin_session_expired') {
        handleAdminSessionExpired(data.message);
        return;
      }
      if (unauthKind === 'google_token_expired') {
        handleGoogleTokenExpired();
        setErrorBanner(
          data.message || 'Phiên Google Sheets đã hết hạn. Vui lòng đăng nhập lại Google ở tab Google Sheets.',
        );
        return;
      }
      if (!res.ok) {
        setErrorBanner(data.message || 'Không thể lưu thay đổi gói cước.');
        return;
      }

      if (isNew) {
        setShowNewPkgForm(false);
        setNewPkg((prev) => ({
          ...prev,
          package_code: '',
          package_name: '',
        }));
      }

      setFeedbackMsg(
        sheetsStatus?.connected
          ? `Đã lưu gói cước ${pkg.package_name}, đồng bộ trực tiếp vào tab PACKAGES trên Google Sheet và cập nhật Landing Page.`
          : `Đã lưu gói cước ${pkg.package_name} và đồng bộ lên Landing Page.`,
      );
      onPackagesUpdated();
      await loadAdminData(token);
    } finally {
      setSavingId(null);
    }
  };

  const handleSavePackage = (pkg: PackageItem) => {
    if (sheetsStatus?.connected) {
      setConfirmRequest({
        title: 'Cập nhật gói cước lên Google Sheet?',
        description: `Thông tin mới của gói "${pkg.package_name}" sẽ được cập nhật trực tiếp vào tab PACKAGES của Google Sheet "${sheetsStatus.spreadsheetTitle || 'VNPT'}" và hiển thị ngay trên Landing Page.`,
        details: [
          `Mã gói: ${pkg.package_code}`,
          `Giá cước: ${formatVndPrice(pkg.monthly_price)} / tháng`,
          `Trạng thái hiển thị: ${pkg.is_active ? 'Đang hiển thị trên web' : 'Đang ẩn'}`,
        ],
        confirmLabel: 'Xác nhận lưu gói cước',
        onConfirm: () => performSavePackage(pkg, false),
      });
      return;
    }

    void performSavePackage(pkg, false);
  };

  const handleCreatePackage = () => {
    if (!token) return;
    const trimmedCode = newPkg.package_code.trim().toUpperCase();
    const trimmedName = newPkg.package_name.trim();
    if (!trimmedCode || !trimmedName) {
      setErrorBanner('Vui lòng nhập đầy đủ Mã gói và Tên gói cước mới.');
      return;
    }
    const nextOrder =
      packages.reduce((max, item) => Math.max(max, Number(item.display_order) || 0), 0) + 1;
    const payload: PackageItem = {
      ...newPkg,
      package_code: trimmedCode,
      package_name: trimmedName,
      display_order: nextOrder,
    };

    if (sheetsStatus?.connected) {
      setConfirmRequest({
        title: 'Thêm gói cước mới vào Google Sheet?',
        description: `Gói cước mới "${trimmedName}" sẽ được thêm thành 1 dòng mới vào tab PACKAGES của Google Sheet "${sheetsStatus.spreadsheetTitle || 'VNPT'}" và hiển thị trên Landing Page.`,
        details: [
          `Mã gói mới: ${trimmedCode}`,
          `Giá cước: ${formatVndPrice(payload.monthly_price)} / tháng`,
          `Nhóm dịch vụ: ${payload.segment}`,
        ],
        confirmLabel: 'Xác nhận thêm gói cước',
        onConfirm: () => performSavePackage(payload, true),
      });
      return;
    }

    void performSavePackage(payload, true);
  };

  const handleSheetsDataChanged = async (
    message: string,
    nextStatus?: GoogleSheetsConnectionStatus,
  ) => {
    setFeedbackMsg(message);
    setErrorBanner(null);
    if (nextStatus) {
      setSheetsStatus(nextStatus);
    }
    onPackagesUpdated();
    onConfigUpdated();
    if (token) {
      await loadAdminData(token);
    }
  };

  const storageLabel = sheetsStatus?.connected
    ? `Google Sheets trực tiếp (${sheetsStatus.spreadsheetTitle || 'Đã liên kết'})`
    : config.storage_mode === 'google_sheets'
      ? 'Google Sheets Apps Script (Trực tiếp)'
      : 'Bộ đệm cục bộ (Chưa liên kết Google Sheet)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-portal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-[#001D3D]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#003B71] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="admin-portal-title" className="text-lg font-bold">
              Quản trị Gói cước, Khách hàng &amp; Google Sheets
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">Backend dữ liệu: {storageLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            {token && (
              <button
                type="button"
                onClick={() => {
                  setToken(null);
                  setAuthError(null);
                  setFeedbackMsg(null);
                  setErrorBanner(null);
                  void fetchAuthStatus();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cổng quản trị"
              className="p-2 rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate or Workspace */}
        {!token ? (
          <div className="p-6 sm:p-8 max-w-md mx-auto w-full my-4 sm:my-6 overflow-y-auto">
            <div className="w-12 h-12 rounded-xl bg-[#F5F9FC] border border-slate-200 text-[#0066B3] flex items-center justify-center mb-4">
              <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="text-xl font-bold text-[#003B71]">
              Đăng nhập Quản trị, Google Sheets &amp; Gmail
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Kết nối tài khoản Google để đồng bộ gói cước &amp; khách hàng với{' '}
              <strong>Google Sheets</strong> và tự động gửi email thông báo cho quản trị qua{' '}
              <strong>Gmail</strong> khi có đơn đăng ký mới.
            </p>

            {/* Primary: Official Sign in with Google */}
            <div className="mt-5">
              <GoogleSignInButton
                onClick={handleGoogleAdminLogin}
                loading={isSigningInGoogle}
                fullWidth
                label="Sign in with Google"
              />
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>hoặc dùng mật khẩu quản trị</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {passcodeMode === 'loading' ? (
              <div className="rounded-xl border border-slate-200 bg-[#F5F9FC] px-4 py-4 flex items-center gap-2.5 text-xs sm:text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#0066B3] shrink-0" />
                <span>Đang kiểm tra trạng thái mật khẩu quản trị...</span>
              </div>
            ) : passcodeMode === 'error' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-amber-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authStatusError || 'Không thể kiểm tra trạng thái xác thực.'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchAuthStatus()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kiểm tra lại kết nối</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-passcode-input"
                    className="block text-sm font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span>
                        {passcodeMode === 'login'
                          ? 'Mật khẩu quản trị nội bộ'
                          : 'Thiết lập mật khẩu quản trị lần đầu'}
                      </span>
                    </span>
                  </label>
                  <input
                    id="admin-passcode-input"
                    type="password"
                    autoComplete={passcodeMode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Nhập ít nhất 6 ký tự"
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-[#0B1F3A]"
                  />
                </div>

                {authError && (
                  <p role="alert" className="text-xs font-medium text-red-600 leading-relaxed">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 px-5 rounded-lg text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] disabled:opacity-60 cursor-pointer"
                >
                  {authLoading
                    ? 'Đang xử lý...'
                    : passcodeMode === 'login'
                      ? 'Đăng nhập bằng mật khẩu'
                      : 'Lưu mật khẩu & Mở quản trị'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            {/* Tabs Bar */}
            <div className="px-6 pt-3 border-b border-slate-200 bg-[#F5F9FC] flex items-center gap-2 overflow-x-auto shrink-0">
              {[
                {
                  id: 'sheets' as const,
                  label: sheetsStatus?.connected
                    ? 'Google Sheets & Email (Đã kết nối)'
                    : 'Google Sheets & Email',
                  icon: FileSpreadsheet,
                },
                { id: 'packages' as const, label: `Gói cước (${packages.length})`, icon: Package },
                { id: 'leads' as const, label: `Khách hàng (${leads.length})`, icon: Users },
                { id: 'activity' as const, label: 'Nhật ký (ACTIVITY_LOG)', icon: History },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setFeedbackMsg(null);
                      setErrorBanner(null);
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0066B3] text-[#0066B3]'
                        : 'border-transparent text-slate-600 hover:text-[#003B71]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {feedbackMsg && (
              <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs sm:text-sm font-medium text-emerald-800 shrink-0">
                {feedbackMsg}
              </div>
            )}

            {errorBanner && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs sm:text-sm font-medium text-red-700 flex items-center justify-between gap-3 shrink-0">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    if (token) void loadAdminData(token);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-100 rounded-md cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Tải lại dữ liệu</span>
                </button>
              </div>
            )}

            {/* Tab Content */}
            <div className="p-6 overflow-y-auto flex-1">
              {isLoadingAdminData && packages.length === 0 && !sheetsStatus && (
                <div className="mb-4 rounded-xl border border-slate-200 bg-[#F5F9FC] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0066B3] shrink-0" />
                  <span>Đang tải dữ liệu gói cước, khách hàng và cấu hình...</span>
                </div>
              )}

              {/* TAB 1: GOOGLE SHEETS & GMAIL NOTIFICATIONS */}
              {activeTab === 'sheets' && (
                <GoogleSheetsPanel
                  adminToken={token}
                  googleToken={googleToken}
                  googleEmail={googleEmail}
                  isCheckingGoogleAuth={isCheckingGoogleAuth}
                  isSigningInGoogle={isSigningInGoogle}
                  googleAuthNotice={googleAuthNotice}
                  sheetsStatus={sheetsStatus}
                  emailStatus={emailStatus}
                  packages={packages}
                  leads={leads}
                  logs={logs}
                  config={config}
                  appsScriptCode={appsScriptCode}
                  onGoogleSignIn={handleConnectGoogleInsidePortal}
                  onGoogleSignOut={handleGoogleSignOut}
                  onRequestConfirm={setConfirmRequest}
                  onSheetsDataChanged={handleSheetsDataChanged}
                  onEmailStatusChanged={(message, nextEmailStatus) => {
                    setEmailStatus(nextEmailStatus);
                    setFeedbackMsg(message);
                    if (token) {
                      void loadAdminData(token);
                    }
                  }}
                  onTokenExpired={handleGoogleTokenExpired}
                  onAdminSessionExpired={handleAdminSessionExpired}
                />
              )}

              {/* TAB 2: PACKAGES MANAGEMENT */}
              {activeTab === 'packages' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">
                      Chỉnh sửa giá, băng thông, thiết bị và ưu đãi gói cước — tự động đồng bộ lên
                      Landing Page và tab{' '}
                      <span className="font-semibold text-xs text-[#003B71]">PACKAGES</span> trên Google
                      Sheets.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewPkgForm((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{showNewPkgForm ? 'Đóng biểu mẫu' : 'Thêm gói cước mới'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsvFile('VNPT_PACKAGES.csv', buildPackagesCsv(packages))
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] hover:bg-slate-200/70 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xuất CSV PACKAGES</span>
                      </button>
                    </div>
                  </div>

                  {showNewPkgForm && (
                    <div className="rounded-xl border border-[#0066B3]/35 bg-[#F4F8FC] p-4 space-y-3">
                      <p className="text-xs font-semibold text-[#003B71]">
                        Tạo gói cước mới (tự động ghi vào Google Sheet PACKAGES &amp; hiển thị trên
                        thanh trượt ngang)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Mã gói cước *
                          </label>
                          <input
                            type="text"
                            placeholder="VD: HOME-3-MESH"
                            value={newPkg.package_code}
                            onChange={(e) =>
                              setNewPkg((prev) => ({ ...prev, package_code: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Tên gói cước *
                          </label>
                          <input
                            type="text"
                            placeholder="VD: HOME 3 (Mesh)"
                            value={newPkg.package_name}
                            onChange={(e) =>
                              setNewPkg((prev) => ({ ...prev, package_name: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Phân nhóm
                          </label>
                          <select
                            value={newPkg.segment}
                            onChange={(e) =>
                              setNewPkg((prev) => ({
                                ...prev,
                                segment: e.target.value as PackageItem['segment'],
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          >
                            <option value="FAMILY">Internet Gia đình &amp; Cá nhân</option>
                            <option value="BUSINESS">Internet Hộ kinh doanh &amp; DN</option>
                            <option value="SIM">SIM VinaPhone</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Giá hàng tháng (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={newPkg.monthly_price}
                            onChange={(e) =>
                              setNewPkg((prev) => ({
                                ...prev,
                                monthly_price: Number(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            {newPkg.segment === 'SIM' ? 'Data / ngày (GB)' : 'Download (Mbps)'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={newPkg.download_speed}
                            onChange={(e) =>
                              setNewPkg((prev) => ({
                                ...prev,
                                download_speed: Number(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            {newPkg.segment === 'SIM' ? 'Phút gọi ưu đãi' : 'Upload (Mbps)'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={newPkg.upload_speed}
                            onChange={(e) =>
                              setNewPkg((prev) => ({
                                ...prev,
                                upload_speed: Number(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Thiết bị / Loại SIM
                          </label>
                          <input
                            type="text"
                            value={newPkg.equipment}
                            onChange={(e) =>
                              setNewPkg((prev) => ({ ...prev, equipment: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Ưu đãi
                          </label>
                          <input
                            type="text"
                            value={newPkg.promotion}
                            onChange={(e) =>
                              setNewPkg((prev) => ({ ...prev, promotion: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleCreatePackage}
                          disabled={savingId !== null}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lưu gói cước mới</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {packages.map((pkg) => (
                    <div
                      key={pkg.package_code}
                      className="rounded-xl border border-slate-200 p-4 bg-white space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0066B3] tabular-nums">
                          {pkg.package_code} · Hiện tại: {formatVndPrice(pkg.monthly_price)}/tháng
                        </span>
                        <div className="flex items-center gap-4 text-xs">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pkg.is_active}
                              onChange={(e) =>
                                handlePackageFieldChange(
                                  pkg.package_code,
                                  'is_active',
                                  e.target.checked,
                                )
                              }
                            />
                            <span>Hiển thị trên web</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Tên gói cước
                          </label>
                          <input
                            type="text"
                            value={pkg.package_name}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'package_name',
                                e.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Giá hàng tháng (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={pkg.monthly_price}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'monthly_price',
                                Number(e.target.value),
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            {pkg.segment === 'SIM' ? 'Data (GB/ngày)' : 'Download (Mbps)'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={pkg.download_speed}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'download_speed',
                                Number(e.target.value),
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            {pkg.segment === 'SIM' ? 'Phút ngoại mạng' : 'Upload (Mbps)'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={pkg.upload_speed}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'upload_speed',
                                Number(e.target.value),
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Thiết bị đi kèm
                          </label>
                          <input
                            type="text"
                            value={pkg.equipment}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'equipment',
                                e.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Ưu đãi
                          </label>
                          <input
                            type="text"
                            value={pkg.promotion}
                            onChange={(e) =>
                              handlePackageFieldChange(
                                pkg.package_code,
                                'promotion',
                                e.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingId === pkg.package_code}
                          onClick={() => handleSavePackage(pkg)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lưu cập nhật gói cước</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: LEADS */}
              {activeTab === 'leads' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <p className="text-sm text-slate-600">
                      Quản lý thông tin khách hàng đăng ký từ Landing Page (tự động ghi vào tab{' '}
                      <span className="font-semibold text-xs text-[#003B71]">LEADS</span> trên Google
                      Sheets).
                    </p>
                    <button
                      type="button"
                      onClick={() => downloadCsvFile('VNPT_LEADS.csv', buildLeadsCsv(leads))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] hover:bg-slate-200/70 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xuất CSV LEADS</span>
                    </button>
                  </div>

                  {leads.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                      Chưa có khách hàng đăng ký nào. Khi khách hàng gửi biểu mẫu trên trang chủ,
                      thông tin sẽ hiển thị tại đây và tự động lưu vào Google Sheet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {leads.map((lead) => {
                        const edit = leadEdits[lead.lead_id] || {
                          lead_status: lead.lead_status,
                          assigned_to: lead.assigned_to,
                          follow_up_note: lead.follow_up_note,
                        };
                        return (
                          <div
                            key={lead.lead_id}
                            className="rounded-xl border border-slate-200 p-4 bg-white"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                  <span className="font-bold text-[#0066B3] tabular-nums">
                                    {lead.lead_id}
                                  </span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {new Date(lead.created_at).toLocaleString('vi-VN')}
                                  </span>
                                  <span>·</span>
                                  <span>Nguồn: {lead.source}</span>
                                </div>
                                <h4 className="mt-1 text-base font-bold text-[#003B71]">
                                  {lead.full_name} —{' '}
                                  <span className="tabular-nums">{lead.phone}</span>
                                </h4>
                                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                  Gói: <strong>{lead.package_name}</strong> · {lead.customer_type} ·{' '}
                                  {lead.installation_address}
                                  {lead.ward ? `, ${lead.ward}` : ''}, {lead.province}
                                </p>
                                {lead.note && (
                                  <p className="text-xs text-slate-500 mt-1">
                                    Ghi chú KH: {lead.note}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                              <div className="md:col-span-3">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                  Trạng thái chăm sóc
                                </label>
                                <select
                                  value={edit.lead_status}
                                  onChange={(e) =>
                                    setLeadEdits((prev) => ({
                                      ...prev,
                                      [lead.lead_id]: {
                                        ...edit,
                                        lead_status: e.target.value as LeadStatus,
                                      },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                                >
                                  {STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {LEAD_STATUS_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="md:col-span-3">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                  Nhân viên phụ trách
                                </label>
                                <input
                                  type="text"
                                  placeholder="VD: Trần Minh"
                                  value={edit.assigned_to}
                                  onChange={(e) =>
                                    setLeadEdits((prev) => ({
                                      ...prev,
                                      [lead.lead_id]: { ...edit, assigned_to: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                                />
                              </div>

                              <div className="md:col-span-4">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                  Ghi chú chăm sóc
                                </label>
                                <input
                                  type="text"
                                  placeholder="Kết quả gọi tư vấn / lịch khảo sát"
                                  value={edit.follow_up_note}
                                  onChange={(e) =>
                                    setLeadEdits((prev) => ({
                                      ...prev,
                                      [lead.lead_id]: { ...edit, follow_up_note: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                                />
                              </div>

                              <div className="md:col-span-2">
                                <button
                                  type="button"
                                  disabled={savingId === lead.lead_id}
                                  onClick={() => handleSaveLead(lead)}
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer disabled:opacity-60"
                                >
                                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Lưu</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: ACTIVITY LOG */}
              {activeTab === 'activity' && (
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <p className="text-sm text-slate-600">
                      Lịch sử tiếp nhận đăng ký và thao tác cập nhật (tương ứng tab{' '}
                      <span className="font-semibold text-xs text-[#003B71]">ACTIVITY_LOG</span>).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsvFile('VNPT_ACTIVITY_LOG.csv', buildActivityLogCsv(logs))
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#003B71] bg-[#F5F9FC] hover:bg-slate-200/70 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xuất CSV ACTIVITY_LOG</span>
                    </button>
                  </div>

                  {logs.length === 0 ? (
                    <p className="text-sm text-slate-500 py-8 text-center">Chưa có nhật ký.</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#F5F9FC] text-slate-600 border-b border-slate-200">
                            <th className="py-3 px-4">Thời gian</th>
                            <th className="py-3 px-4">Mã đối tượng</th>
                            <th className="py-3 px-4">Loại</th>
                            <th className="py-3 px-4">Nội dung</th>
                            <th className="py-3 px-4">Người thực hiện</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {logs.map((log) => (
                            <tr key={log.activity_id}>
                              <td className="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-500">
                                {new Date(log.created_at).toLocaleString('vi-VN')}
                              </td>
                              <td className="py-2.5 px-4 font-semibold tabular-nums text-[#0066B3] whitespace-nowrap">
                                {log.lead_id}
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-[#003B71] whitespace-nowrap">
                                {log.activity_type}
                              </td>
                              <td className="py-2.5 px-4 text-slate-700">{log.activity_content}</td>
                              <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                {log.created_by}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Explicit confirmation dialog before any mutating Google Sheets call */}
      <SheetConfirmDialog
        request={confirmRequest}
        busy={confirmBusy}
        onCancel={() => setConfirmRequest(null)}
        onProceed={executeConfirmRequest}
      />
    </div>
  );
}
