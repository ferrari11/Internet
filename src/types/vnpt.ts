export type LeadStatus =
  | 'MOI_DANG_KY'
  | 'DANG_TU_VAN'
  | 'KIEM_TRA_HA_TANG'
  | 'CHOT_LAP_DAT'
  | 'HOAN_THANH'
  | 'HUY';

export type CustomerType =
  | 'Hộ gia đình'
  | 'Cá nhân / Sinh viên'
  | 'Làm việc tại nhà'
  | 'Hộ kinh doanh'
  | 'Doanh nghiệp nhỏ';

export type PackageSegment = 'ALL' | 'FAMILY' | 'BUSINESS' | 'SIM';

export interface PackageItem {
  package_code: string;
  package_name: string;
  download_speed: number;
  upload_speed: number;
  monthly_price: number;
  installation_fee: string;
  equipment: string;
  promotion: string;
  target_customer: string;
  description: string;
  segment: 'FAMILY' | 'BUSINESS' | 'SIM';
  is_featured?: boolean;
  is_sample?: boolean;
  is_active: boolean;
  display_order: number;
}

export interface LeadRecord {
  lead_id: string;
  created_at: string;
  full_name: string;
  phone: string;
  province: string;
  ward: string;
  installation_address: string;
  package_code: string;
  package_name: string;
  customer_type: string;
  note: string;
  source: string;
  campaign: string;
  consent: boolean;
  lead_status: LeadStatus;
  assigned_to: string;
  last_contact_at: string;
  follow_up_note: string;
}

export interface GoogleSheetsConnectionStatus {
  connected: boolean;
  hasLiveToken: boolean;
  tokenExpired: boolean;
  spreadsheetId: string | null;
  spreadsheetTitle: string | null;
  spreadsheetUrl: string | null;
  connectedEmail: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  pendingLeadsCount: number;
}

export interface AdminEmailNotificationStatus {
  enabled: boolean;
  recipientEmail: string;
  gmailReady: boolean;
  connectedEmail: string | null;
  tokenExpired: boolean;
  lastSentAt: string | null;
  lastError: string | null;
  sentCount: number;
}

export interface SiteConfig {
  website_name: string;
  hotline: string;
  business_email: string;
  default_lead_status: LeadStatus;
  partner_notice: string;
  storage_mode?: 'google_sheets_oauth' | 'google_sheets' | 'local_sheets_mirror';
  sheets_connected?: boolean;
  sheets_title?: string | null;
}

export interface ActivityLogRecord {
  activity_id: string;
  lead_id: string;
  activity_type: string;
  activity_content: string;
  created_at: string;
  created_by: string;
}

export interface LeadFormInput {
  full_name: string;
  phone: string;
  province: string;
  ward: string;
  installation_address: string;
  package_code: string;
  customer_type: string;
  note: string;
  consent: boolean;
  source?: string;
  campaign?: string;
  idempotency_key?: string;
  honeypot?: string;
}

export interface LeadSubmissionResponse {
  success: boolean;
  lead_id?: string;
  created_at?: string;
  package_name?: string;
  duplicate?: boolean;
  synced_to_sheets?: boolean;
  email_notified?: boolean;
  message: string;
  errors?: Record<string, string>;
}

export type AnalyticsEventName =
  | 'page_view'
  | 'view_package'
  | 'click_register'
  | 'form_start'
  | 'form_submit'
  | 'form_success'
  | 'form_error';

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  MOI_DANG_KY: 'Mới đăng ký',
  DANG_TU_VAN: 'Đang tư vấn',
  KIEM_TRA_HA_TANG: 'Kiểm tra hạ tầng',
  CHOT_LAP_DAT: 'Chốt lắp đặt',
  HOAN_THANH: 'Đã hoàn thành',
  HUY: 'Không có nhu cầu',
};
