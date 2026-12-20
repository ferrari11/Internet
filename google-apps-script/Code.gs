/**
 * VNPT FIBER INTERNET - GOOGLE APPS SCRIPT BACKEND API (Code.gs)
 * ------------------------------------------------------------------
 * Security & Architecture:
 * - Private Google Spreadsheet (NEVER set sharing to "Anyone with the link").
 * - Store secrets in Apps Script -> Project Settings -> Script Properties:
 *     1. VNPT_SHEET_ID    = <Your Private Google Spreadsheet ID>
 *     2. VNPT_API_SECRET  = <High-entropy shared secret matching server env GOOGLE_APPS_SCRIPT_SECRET>
 *     3. ADMIN_NOTIFICATION_EMAIL (tùy chọn) = email nhận thông báo lead mới; nhiều địa chỉ cách nhau
 *        bằng dấu phẩy. Bỏ trống → gửi về chính tài khoản Google sở hữu script.
 * - Email thông báo gửi bằng MailApp (tài khoản sở hữu script). Sau khi cập nhật code cần chạy
 *   hàm testLeadNotificationEmail() một lần để cấp quyền gửi mail, rồi Deploy → Manage deployments
 *   → Edit → Version: New version (giữ nguyên URL Web App).
 * - Deploy as Web App: Execute as "Me", Access "Anyone" (called ONLY from your Express server proxy,
 *   never exposing VNPT_SHEET_ID or VNPT_API_SECRET to browser JavaScript).
 */

var SHEET_NAMES = {
  LEADS: 'LEADS',
  PACKAGES: 'PACKAGES',
  CONFIG: 'CONFIG',
  ACTIVITY_LOG: 'ACTIVITY_LOG',
};

var LEADS_HEADERS = [
  'lead_id',
  'created_at',
  'full_name',
  'phone',
  'province',
  'ward',
  'installation_address',
  'package_code',
  'package_name',
  'customer_type',
  'note',
  'source',
  'campaign',
  'consent',
  'lead_status',
  'assigned_to',
  'last_contact_at',
  'follow_up_note',
];

var PACKAGES_HEADERS = [
  'package_code',
  'package_name',
  'download_speed',
  'upload_speed',
  'monthly_price',
  'installation_fee',
  'equipment',
  'promotion',
  'target_customer',
  'description',
  'is_active',
  'display_order',
];

var CONFIG_HEADERS = [
  'website_name',
  'hotline',
  'business_email',
  'google_sheet_id',
  'notification_settings',
  'default_lead_status',
];

var ACTIVITY_HEADERS = [
  'activity_id',
  'lead_id',
  'activity_type',
  'activity_content',
  'created_at',
  'created_by',
];

/**
 * Run this function ONCE from Apps Script editor to bootstrap all 4 sheets with headers and sample data.
 */
function initializeVnptSheets() {
  var ss = getSpreadsheet_();
  ensureSheetWithHeaders_(ss, SHEET_NAMES.LEADS, LEADS_HEADERS);
  var pkgSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.PACKAGES, PACKAGES_HEADERS);
  var cfgSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.CONFIG, CONFIG_HEADERS);
  ensureSheetWithHeaders_(ss, SHEET_NAMES.ACTIVITY_LOG, ACTIVITY_HEADERS);

  if (pkgSheet.getLastRow() <= 1) {
    pkgSheet.getRange(2, 1, 4, PACKAGES_HEADERS.length).setValues([
      [
        'HOME-NET-1',
        'Home Net 1',
        100,
        100,
        165000,
        'Theo chính sách khu vực',
        'Modem Wi-Fi 2 băng tần',
        'Tặng thêm tháng cước khi đóng trước',
        'Cá nhân, sinh viên, căn hộ nhỏ',
        'Phù hợp cho nhu cầu học tập, giải trí cơ bản.',
        true,
        1,
      ],
      [
        'HOME-NET-2',
        'Home Net 2+',
        150,
        150,
        195000,
        'Theo chính sách khu vực',
        'Modem Wi-Fi 6 + 01 Wi-Fi Mesh',
        'Ưu đãi đóng trước 6 hoặc 12 tháng',
        'Hộ gia đình 3–5 người, nhà nhiều phòng',
        'Phù hợp cho làm việc tại nhà & giải trí gia đình.',
        true,
        2,
      ],
      [
        'HOME-NET-3',
        'Home Net 3+ Mesh',
        200,
        200,
        245000,
        'Theo chính sách khu vực',
        'Modem Wi-Fi 6 + 02 Wi-Fi Mesh',
        'Hỗ trợ khảo sát vùng phủ nhiều tầng',
        'Nhà nhiều tầng, đông thiết bị',
        'Dành cho không gian rộng cần mở rộng vùng phủ sóng đồng đều.',
        true,
        3,
      ],
      [
        'FIBER-DN-1',
        'Fiber Doanh Nghiệp',
        300,
        300,
        390000,
        'Theo chính sách khu vực',
        'Router Wi-Fi 6 chịu tải cao',
        'Tư vấn hóa đơn VAT & hỗ trợ ưu tiên',
        'Hộ kinh doanh, cửa hàng, doanh nghiệp nhỏ',
        'Dành cho cửa hàng và văn phòng nhỏ.',
        true,
        4,
      ],
    ]);
  }

  if (cfgSheet.getLastRow() <= 1) {
    cfgSheet.getRange(2, 1, 1, CONFIG_HEADERS.length).setValues([
      [
        'VNPT Fiber Internet',
        '0944116667',
        'cskh-internet@vnpt-partner.vn',
        ss.getId(),
        'email_admin_enabled',
        'MOI_DANG_KY',
      ],
    ]);
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('VNPT_API_SECRET') || '';

    if (!expectedSecret || body.secret !== expectedSecret) {
      return jsonOutput_({ ok: false, error: 'Unauthorized API request' });
    }

    var action = String(body.action || '');
    var payload = body.payload || {};

    if (action === 'getPackages') {
      return jsonOutput_({ ok: true, data: handleGetPackages_(Boolean(payload.includeInactive)) });
    }
    if (action === 'getConfig') {
      return jsonOutput_({ ok: true, data: handleGetConfig_() });
    }
    if (action === 'createLead') {
      var created = handleCreateLead_(payload.lead || {});
      created.email_notified = created.duplicate ? false : notifyNewLead_(created.lead);
      return jsonOutput_({ ok: true, data: created });
    }
    if (action === 'getEmailStatus') {
      return jsonOutput_({ ok: true, data: getEmailStatus_() });
    }
    if (action === 'updateEmailSettings') {
      return jsonOutput_({ ok: true, data: updateEmailSettings_(payload) });
    }
    if (action === 'sendTestEmail') {
      return jsonOutput_({ ok: true, data: sendTestEmail_() });
    }
    if (action === 'listLeads') {
      return jsonOutput_({ ok: true, data: handleListLeads_() });
    }
    if (action === 'updateLead') {
      return jsonOutput_({ ok: true, data: handleUpdateLead_(payload.leadId, payload.patch || {}) });
    }
    if (action === 'savePackage') {
      return jsonOutput_({ ok: true, data: handleSavePackage_(payload.pkg || {}, payload.actor || 'admin') });
    }
    if (action === 'listActivityLogs') {
      return jsonOutput_({ ok: true, data: handleListActivityLogs_(Number(payload.limit) || 100) });
    }

    return jsonOutput_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handleCreateLead_(input) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (input.consent !== true) {
      throw new Error('Khách hàng chưa đồng ý chính sách xử lý dữ liệu cá nhân.');
    }

    var phone = normalizeVietnamPhone_(input.phone);
    if (!isValidVietnamPhone_(phone)) {
      throw new Error('Số điện thoại không hợp lệ.');
    }

    var fullName = sanitizeCell_(input.full_name);
    var province = sanitizeCell_(input.province);
    var address = sanitizeCell_(input.installation_address);
    var pkgCode = sanitizeCell_(input.package_code);

    if (!fullName || !province || !address || !pkgCode) {
      throw new Error('Thiếu thông tin bắt buộc.');
    }

    // Deduplication check via CacheService (10 minutes window per phone + package)
    var cache = CacheService.getScriptCache();
    var dedupKey = 'dedup:' + phone + ':' + pkgCode.toUpperCase();
    var existingLeadId = cache.get(dedupKey);
    var ss = getSpreadsheet_();
    var leadsSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.LEADS, LEADS_HEADERS);

    if (existingLeadId) {
      return {
        duplicate: true,
        lead: {
          lead_id: existingLeadId,
          created_at: new Date().toISOString(),
          package_code: pkgCode,
          package_name: lookupPackageName_(pkgCode),
          phone: phone,
          full_name: fullName,
        },
      };
    }

    var nowIso = new Date().toISOString();
    var leadId = generateLeadId_();
    var packageName = lookupPackageName_(pkgCode);
    var cfg = handleGetConfig_();
    var defaultStatus = cfg.default_lead_status || 'MOI_DANG_KY';

    var row = [
      leadId,
      nowIso,
      fullName,
      "'" + phone,
      province,
      sanitizeCell_(input.ward || ''),
      address,
      pkgCode,
      packageName,
      sanitizeCell_(input.customer_type || 'Hộ gia đình'),
      sanitizeCell_(input.note || ''),
      sanitizeCell_(input.source || 'landing_direct'),
      sanitizeCell_(input.campaign || 'vnpt_fiber_organic'),
      'TRUE',
      defaultStatus,
      '',
      '',
      '',
    ];

    leadsSheet.appendRow(row);
    cache.put(dedupKey, leadId, 600);

    appendActivityLog_(
      leadId,
      'LEAD_CREATED',
      'Đăng ký mới gói ' + packageName + ' tại ' + province,
      'landing_page'
    );

    return {
      duplicate: false,
      lead: {
        lead_id: leadId,
        created_at: nowIso,
        full_name: fullName,
        phone: phone,
        province: province,
        ward: sanitizeCell_(input.ward || ''),
        installation_address: address,
        package_code: pkgCode,
        package_name: packageName,
        customer_type: sanitizeCell_(input.customer_type || 'Hộ gia đình'),
        note: sanitizeCell_(input.note || ''),
        source: sanitizeCell_(input.source || 'landing_direct'),
        campaign: sanitizeCell_(input.campaign || 'vnpt_fiber_organic'),
        consent: true,
        lead_status: defaultStatus,
        assigned_to: '',
        last_contact_at: '',
        follow_up_note: '',
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleGetPackages_(includeInactive) {
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.PACKAGES, PACKAGES_HEADERS);
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];

  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var isActive = String(r[10]).toUpperCase() !== 'FALSE';
    if (!includeInactive && !isActive) continue;
    var code = String(r[0] || '');
    list.push({
      package_code: code,
      package_name: String(r[1] || ''),
      download_speed: Number(r[2]) || 100,
      upload_speed: Number(r[3]) || 100,
      monthly_price: Number(r[4]) || 0,
      installation_fee: String(r[5] || ''),
      equipment: String(r[6] || ''),
      promotion: String(r[7] || ''),
      target_customer: String(r[8] || ''),
      description: String(r[9] || ''),
      segment:
        code.indexOf('SIM') >= 0
          ? 'SIM'
          : code.indexOf('BIZ') >= 0
            ? 'BUSINESS'
            : 'FAMILY',
      is_sample: code.indexOf('SAMPLE') === 0,
      is_featured: code === 'SAMPLE-HOME-2' || code === 'SAMPLE-SIM-VD120',
      is_active: isActive,
      display_order: Number(r[11]) || i,
    });
  }
  list.sort(function (a, b) {
    return a.display_order - b.display_order;
  });
  return list;
}

function handleSavePackage_(pkg, actor) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.PACKAGES, PACKAGES_HEADERS);
    var rows = sheet.getDataRange().getValues();
    var targetCode = sanitizeCell_(pkg.package_code).toUpperCase();
    var values = [
      targetCode,
      sanitizeCell_(pkg.package_name),
      Number(pkg.download_speed) || 100,
      Number(pkg.upload_speed) || 100,
      Number(pkg.monthly_price) || 0,
      sanitizeCell_(pkg.installation_fee),
      sanitizeCell_(pkg.equipment),
      sanitizeCell_(pkg.promotion),
      sanitizeCell_(pkg.target_customer),
      sanitizeCell_(pkg.description),
      pkg.is_active !== false,
      Number(pkg.display_order) || 1,
    ];

    var foundRow = -1;
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).toUpperCase() === targetCode) {
        foundRow = i + 1;
        break;
      }
    }
    if (foundRow > 0) {
      sheet.getRange(foundRow, 1, 1, PACKAGES_HEADERS.length).setValues([values]);
    } else {
      sheet.appendRow(values);
    }

    appendActivityLog_(targetCode, 'PACKAGE_UPDATED', 'Cập nhật gói ' + pkg.package_name, actor);
    return pkg;
  } finally {
    lock.releaseLock();
  }
}

function handleGetConfig_() {
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.CONFIG, CONFIG_HEADERS);
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) {
    return {
      website_name: 'VNPT Fiber Internet',
      hotline: '0944116667',
      business_email: 'cskh-internet@vnpt-partner.vn',
      default_lead_status: 'MOI_DANG_KY',
    };
  }
  var r = rows[1];
  return {
    website_name: String(r[0] || 'VNPT Fiber Internet'),
    hotline: String(r[1] || '0944116667'),
    business_email: String(r[2] || ''),
    default_lead_status: String(r[5] || 'MOI_DANG_KY'),
  };
}

function handleListLeads_() {
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.LEADS, LEADS_HEADERS);
  var rows = sheet.getDataRange().getValues();
  var result = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    var r = rows[i];
    result.push({
      lead_id: String(r[0]),
      created_at: String(r[1]),
      full_name: String(r[2]),
      phone: String(r[3]).replace(/^'/, ''),
      province: String(r[4]),
      ward: String(r[5]),
      installation_address: String(r[6]),
      package_code: String(r[7]),
      package_name: String(r[8]),
      customer_type: String(r[9]),
      note: String(r[10]),
      source: String(r[11]),
      campaign: String(r[12]),
      consent: String(r[13]).toUpperCase() === 'TRUE',
      lead_status: String(r[14] || 'MOI_DANG_KY'),
      assigned_to: String(r[15] || ''),
      last_contact_at: String(r[16] || ''),
      follow_up_note: String(r[17] || ''),
    });
  }
  return result;
}

function handleUpdateLead_(leadId, patch) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheet_();
    var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.LEADS, LEADS_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(leadId)) {
        var rowIndex = i + 1;
        var nowIso = new Date().toISOString();
        if (patch.lead_status) sheet.getRange(rowIndex, 15).setValue(sanitizeCell_(patch.lead_status));
        if (patch.assigned_to !== undefined)
          sheet.getRange(rowIndex, 16).setValue(sanitizeCell_(patch.assigned_to));
        sheet.getRange(rowIndex, 17).setValue(nowIso);
        if (patch.follow_up_note !== undefined)
          sheet.getRange(rowIndex, 18).setValue(sanitizeCell_(patch.follow_up_note));

        appendActivityLog_(
          leadId,
          'LEAD_UPDATED',
          'Cập nhật trạng thái: ' + (patch.lead_status || rows[i][14]),
          patch.actor || 'sales_staff'
        );
        return { lead_id: leadId, updated_at: nowIso };
      }
    }
    return null;
  } finally {
    lock.releaseLock();
  }
}

function handleListActivityLogs_(limit) {
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.ACTIVITY_LOG, ACTIVITY_HEADERS);
  var rows = sheet.getDataRange().getValues();
  var logs = [];
  for (var i = rows.length - 1; i >= 1 && logs.length < limit; i--) {
    var r = rows[i];
    logs.push({
      activity_id: String(r[0]),
      lead_id: String(r[1]),
      activity_type: String(r[2]),
      activity_content: String(r[3]),
      created_at: String(r[4]),
      created_by: String(r[5]),
    });
  }
  return logs;
}

function appendActivityLog_(leadId, type, content, createdBy) {
  var ss = getSpreadsheet_();
  var sheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.ACTIVITY_LOG, ACTIVITY_HEADERS);
  sheet.appendRow([
    'ACT-' + new Date().getTime(),
    sanitizeCell_(leadId),
    sanitizeCell_(type),
    sanitizeCell_(content),
    new Date().toISOString(),
    sanitizeCell_(createdBy),
  ]);
}

function lookupPackageName_(pkgCode) {
  var pkgs = handleGetPackages_(true);
  for (var i = 0; i < pkgs.length; i++) {
    if (pkgs[i].package_code === pkgCode) return pkgs[i].package_name;
  }
  return pkgCode;
}

function getSpreadsheet_() {
  var sheetId = PropertiesService.getScriptProperties().getProperty('VNPT_SHEET_ID');
  if (!sheetId) {
    throw new Error('Missing Script Property VNPT_SHEET_ID');
  }
  return SpreadsheetApp.openById(sheetId);
}

function ensureSheetWithHeaders_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function normalizeVietnamPhone_(raw) {
  var s = String(raw || '').replace(/[^\d+]/g, '');
  if (s.indexOf('+84') === 0) return '0' + s.slice(3).replace(/\D/g, '');
  var d = s.replace(/\D/g, '');
  if (d.indexOf('84') === 0 && d.length === 11) return '0' + d.slice(2);
  return d;
}

function isValidVietnamPhone_(phone) {
  return /^(03|05|07|08|09)\d{8}$/.test(phone) || /^02\d{8,9}$/.test(phone);
}

function sanitizeCell_(val) {
  var s = String(val === undefined || val === null ? '' : val).trim();
  if (/^[=+\-@\t\r]/.test(s)) return "'" + s;
  return s;
}

function generateLeadId_() {
  var now = new Date();
  var y = now.getFullYear();
  var m = ('0' + (now.getMonth() + 1)).slice(-2);
  var d = ('0' + now.getDate()).slice(-2);
  var rand = Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
  return 'VNPT-' + y + m + d + '-' + rand;
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}


// ===================== EMAIL THÔNG BÁO LEAD MỚI =====================
// Trạng thái lưu trong Script Properties:
//   ADMIN_NOTIFICATION_EMAIL, EMAIL_NOTIFY_ENABLED ('true' | 'false'),
//   EMAIL_SENT_COUNT, EMAIL_LAST_SENT_AT, EMAIL_LAST_ERROR

var EMAIL_PROP_KEYS = {
  RECIPIENT: 'ADMIN_NOTIFICATION_EMAIL',
  ENABLED: 'EMAIL_NOTIFY_ENABLED',
  SENT_COUNT: 'EMAIL_SENT_COUNT',
  LAST_SENT_AT: 'EMAIL_LAST_SENT_AT',
  LAST_ERROR: 'EMAIL_LAST_ERROR',
};

function getScriptOwnerEmail_() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '');
  } catch (e) {
    return '';
  }
}

function isValidEmailList_(value) {
  var parts = String(value || '').split(',');
  if (!parts.length) return false;
  for (var i = 0; i < parts.length; i++) {
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(parts[i].trim())) return false;
  }
  return true;
}

function getEmailStatus_() {
  var props = PropertiesService.getScriptProperties();
  var recipient = String(props.getProperty(EMAIL_PROP_KEYS.RECIPIENT) || '').trim();
  var owner = getScriptOwnerEmail_();
  return {
    enabled: props.getProperty(EMAIL_PROP_KEYS.ENABLED) !== 'false',
    recipientEmail: recipient || owner,
    gmailReady: true,
    connectedEmail: owner || null,
    tokenExpired: false,
    lastSentAt: props.getProperty(EMAIL_PROP_KEYS.LAST_SENT_AT) || null,
    lastError: props.getProperty(EMAIL_PROP_KEYS.LAST_ERROR) || null,
    sentCount: Number(props.getProperty(EMAIL_PROP_KEYS.SENT_COUNT) || 0),
  };
}

function updateEmailSettings_(payload) {
  var props = PropertiesService.getScriptProperties();
  if (typeof payload.enabled === 'boolean') {
    props.setProperty(EMAIL_PROP_KEYS.ENABLED, payload.enabled ? 'true' : 'false');
  }
  if (typeof payload.recipientEmail === 'string') {
    var recipient = payload.recipientEmail.trim();
    if (recipient && !isValidEmailList_(recipient)) {
      throw new Error('Địa chỉ email nhận thông báo không hợp lệ.');
    }
    if (recipient) {
      props.setProperty(EMAIL_PROP_KEYS.RECIPIENT, recipient);
    } else {
      props.deleteProperty(EMAIL_PROP_KEYS.RECIPIENT);
    }
  }
  return getEmailStatus_();
}

function recordEmailResult_(errorMessage) {
  var props = PropertiesService.getScriptProperties();
  if (errorMessage) {
    props.setProperty(EMAIL_PROP_KEYS.LAST_ERROR, String(errorMessage).slice(0, 300));
    return;
  }
  props.setProperty(
    EMAIL_PROP_KEYS.SENT_COUNT,
    String(Number(props.getProperty(EMAIL_PROP_KEYS.SENT_COUNT) || 0) + 1)
  );
  props.setProperty(EMAIL_PROP_KEYS.LAST_SENT_AT, new Date().toISOString());
  props.deleteProperty(EMAIL_PROP_KEYS.LAST_ERROR);
}

function escapeHtml_(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripCellQuote_(value) {
  var s = String(value === undefined || value === null ? '' : value);
  return s.charAt(0) === "'" ? s.slice(1) : s;
}

function formatVnTime_(iso) {
  try {
    return Utilities.formatDate(new Date(iso), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM/yyyy');
  } catch (e) {
    return String(iso || '');
  }
}

function buildLeadEmail_(lead, cfg) {
  var websiteName = cfg.website_name || 'VNPT Fiber Internet';
  var hotline = cfg.hotline || '';
  var name = stripCellQuote_(lead.full_name);
  var phone = stripCellQuote_(lead.phone);
  var pkgName = stripCellQuote_(lead.package_name || lead.package_code);
  var address = [lead.installation_address, lead.ward, lead.province]
    .map(stripCellQuote_)
    .filter(function (p) { return p && p.trim(); })
    .join(', ');
  var note = stripCellQuote_(lead.note) || 'Không có';
  var customerType = stripCellQuote_(lead.customer_type) || 'Hộ gia đình';
  var time = formatVnTime_(lead.created_at);

  var subject = '[' + websiteName + '] Đăng ký mới: ' + name + ' - ' + pkgName + ' (' + lead.lead_id + ')';
  subject = subject.replace(/[\r\n]+/g, ' ');

  var body = [
    'KHÁCH HÀNG ĐĂNG KÝ TƯ VẤN MỚI - ' + websiteName,
    '--------------------------------------------------',
    'Mã đăng ký: ' + lead.lead_id,
    'Thời gian: ' + time,
    'Họ và tên: ' + name,
    'Số điện thoại: ' + phone,
    'Gói cước quan tâm: ' + pkgName + ' (' + stripCellQuote_(lead.package_code) + ')',
    'Loại khách hàng: ' + customerType,
    'Địa chỉ lắp đặt: ' + address,
    'Ghi chú: ' + note,
    'Nguồn: ' + (stripCellQuote_(lead.source) || 'landing_direct'),
    '--------------------------------------------------',
    hotline ? 'Hotline hỗ trợ: ' + hotline : '',
  ].filter(function (l) { return l; }).join('\n');

  var rows = [
    ['Mã đăng ký', '<span style="color:#0066B3;font-weight:700;">' + escapeHtml_(lead.lead_id) + '</span>'],
    ['Họ và tên', '<strong>' + escapeHtml_(name) + '</strong>'],
    ['Số điện thoại', '<a href="tel:' + escapeHtml_(phone.replace(/[^\d+]/g, '')) + '" style="color:#0066B3;font-weight:700;text-decoration:none;">' + escapeHtml_(phone) + '</a>'],
    ['Gói cước quan tâm', escapeHtml_(pkgName)],
    ['Loại khách hàng', escapeHtml_(customerType)],
    ['Địa chỉ lắp đặt', escapeHtml_(address)],
    ['Ghi chú', escapeHtml_(note)],
    ['Thời gian gửi', escapeHtml_(time)],
  ];
  var rowsHtml = rows.map(function (r) {
    return '<tr><td style="padding:10px 12px;background:#F8FAFC;border:1px solid #e2e8f0;color:#475569;width:36%;font-weight:600;">' +
      r[0] + '</td><td style="padding:10px 12px;border:1px solid #e2e8f0;color:#0B1F3A;">' + r[1] + '</td></tr>';
  }).join('');

  var htmlBody =
    '<div style="margin:0;padding:24px;background:#F5F9FC;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;color:#0B1F3A;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dbe4ee;border-radius:12px;overflow:hidden;">' +
    '<tr><td style="background:#003B71;padding:20px 24px;color:#ffffff;">' +
    '<div style="font-size:12px;letter-spacing:0.4px;color:#7DD3FC;font-weight:600;text-transform:uppercase;">' + escapeHtml_(websiteName) + '</div>' +
    '<h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:700;">Có khách hàng đăng ký tư vấn mới</h1></td></tr>' +
    '<tr><td style="padding:20px 24px;"><p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">' +
    'Hệ thống vừa tiếp nhận một yêu cầu đăng ký mới từ trang landing page. Vui lòng liên hệ sớm để tư vấn gói cước và kiểm tra hạ tầng.</p>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">' + rowsHtml + '</table></td></tr>' +
    '<tr><td style="background:#F8FAFC;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">' +
    'Email thông báo tự động từ hệ thống quản trị ' + escapeHtml_(websiteName) + (hotline ? ' · Hotline: ' + escapeHtml_(hotline) : '') + '.</td></tr>' +
    '</table></div>';

  return { subject: subject, body: body, htmlBody: htmlBody, name: websiteName };
}

/** Gửi email báo lead mới. Không bao giờ ném lỗi: lead đã được lưu thì vẫn trả thành công. */
function notifyNewLead_(lead) {
  try {
    var status = getEmailStatus_();
    if (!status.enabled) return false;
    if (!status.recipientEmail || !isValidEmailList_(status.recipientEmail)) {
      recordEmailResult_('Chưa cấu hình email nhận thông báo hợp lệ.');
      return false;
    }
    var mail = buildLeadEmail_(lead, handleGetConfig_());
    MailApp.sendEmail({
      to: status.recipientEmail,
      subject: mail.subject,
      body: mail.body,
      htmlBody: mail.htmlBody,
      name: mail.name,
    });
    recordEmailResult_(null);
    return true;
  } catch (err) {
    recordEmailResult_('Gửi email thất bại: ' + (err && err.message ? err.message : err));
    try {
      appendActivityLog_(lead.lead_id, 'EMAIL_FAILED', String(err && err.message ? err.message : err), 'system');
    } catch (ignored) {}
    return false;
  }
}

function sendTestEmail_() {
  var status = getEmailStatus_();
  if (!status.recipientEmail || !isValidEmailList_(status.recipientEmail)) {
    throw new Error('Chưa cấu hình email nhận thông báo hợp lệ.');
  }
  var cfg = handleGetConfig_();
  var mail = buildLeadEmail_(
    {
      lead_id: 'VNPT-TEST-EMAIL',
      created_at: new Date().toISOString(),
      full_name: 'Khách hàng thử nghiệm',
      phone: '0912345678',
      province: 'Hà Nội',
      ward: '',
      installation_address: 'Địa chỉ thử nghiệm',
      package_code: 'TEST',
      package_name: 'Email kiểm tra cấu hình',
      customer_type: 'Hộ gia đình',
      note: 'Đây là email kiểm tra, không phải đăng ký thật.',
      source: 'admin_test',
    },
    cfg
  );
  try {
    MailApp.sendEmail({
      to: status.recipientEmail,
      subject: '[KIỂM TRA] ' + mail.subject,
      body: mail.body,
      htmlBody: mail.htmlBody,
      name: mail.name,
    });
  } catch (err) {
    recordEmailResult_('Gửi email thất bại: ' + (err && err.message ? err.message : err));
    throw err;
  }
  recordEmailResult_(null);
  return getEmailStatus_();
}

/**
 * Chạy hàm này MỘT LẦN trong trình soạn thảo Apps Script để cấp quyền gửi email
 * và kiểm tra cấu hình. Email kiểm tra sẽ được gửi tới địa chỉ nhận thông báo.
 */
function testLeadNotificationEmail() {
  var status = sendTestEmail_();
  Logger.log('Đã gửi email kiểm tra tới: ' + status.recipientEmail +
    ' | Hạn mức còn lại hôm nay: ' + MailApp.getRemainingDailyQuota());
}
