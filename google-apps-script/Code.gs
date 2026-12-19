/**
 * VNPT FIBER INTERNET - GOOGLE APPS SCRIPT BACKEND API (Code.gs)
 * ------------------------------------------------------------------
 * Security & Architecture:
 * - Private Google Spreadsheet (NEVER set sharing to "Anyone with the link").
 * - Store secrets in Apps Script -> Project Settings -> Script Properties:
 *     1. VNPT_SHEET_ID    = <Your Private Google Spreadsheet ID>
 *     2. VNPT_API_SECRET  = <High-entropy shared secret matching server env GOOGLE_APPS_SCRIPT_SECRET>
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
      return jsonOutput_({ ok: true, data: handleCreateLead_(payload.lead || {}) });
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
