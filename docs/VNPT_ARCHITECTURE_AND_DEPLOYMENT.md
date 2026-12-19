# VNPT Fiber Internet Landing Page — Tài Liệu Kiến Trúc, API & Triển Khai

## 1. Sitemap

```
VNPT Fiber Internet (/)
├── #trang-chu           — Hero Banner (ĐĂNG KÝ LẮP ĐẶT / XEM GÓI CƯỚC)
├── #gioi-thieu          — Lợi ích dịch vụ (6 giá trị cốt lõi + hình ảnh thực tế)
├── #goi-cuoc            — Danh sách gói cước (lọc Gia đình / Doanh nghiệp)
│   └── #so-sanh         — Bảng so sánh gói cước chi tiết
├── #uu-dai              — Tại sao chọn VNPT (5 trụ cột thương hiệu)
├── #quy-trinh           — Quy trình lắp đặt 5 bước
├── #dang-ky             — Form đăng ký lắp đặt Internet (Lead Capture)
├── #cau-hoi-thuong-gap  — FAQ Accordion (6 câu hỏi trọng tâm)
├── Final CTA & Footer   — Hotline trực tiếp, Chính sách bảo mật, Điều khoản
└── Cổng Quản Trị CRM    — Modal bảo mật bằng mật khẩu quản trị (LEADS / PACKAGES / ACTIVITY_LOG / Apps Script)
```

## 2. User Flow

1. **Khách hàng truy cập Landing Page** (`page_view`) -> đọc lợi ích, xem và lọc gói cước (`view_package`).
2. **Chọn gói cước** (`click_register`) trên Pricing Card hoặc Bảng So Sánh -> hệ thống tự động điền `package_code` vào Form và cuộn mượt tới `#dang-ky`.
3. **Điền thông tin & Xác nhận đồng ý dữ liệu cá nhân** (`form_start` -> `form_submit`).
4. **Kiểm tra dữ liệu (Client + Server)** -> nếu lỗi hiển thị lỗi chi tiết từng trường và giữ nguyên dữ liệu đã nhập (`form_error`).
5. **Lưu thành công** -> sinh mã `VNPT-YYYYMMDD-XXXXXX`, chống ghi trùng lặp trong cửa sổ 10 phút, ghi vào Google Sheets (`LEADS` + `ACTIVITY_LOG`), hiển thị màn hình xác nhận (`form_success`).
6. **Nhân viên kinh doanh** mở Cổng Quản Trị -> cập nhật `lead_status`, `assigned_to`, `follow_up_note` và cập nhật bảng giá `PACKAGES` trực tiếp mà không cần sửa mã nguồn giao diện.

## 3. Design System

- **Brand Palette**: Primary Blue `#0066B3`, Secondary Blue `#00AEEF`, Dark Blue `#003B71`, Surface `#F5F9FC`, White `#FFFFFF`, Ink `#0B1F3A`.
- **Typography**: `Be Vietnam Pro` (Regular 400, Medium 500, SemiBold 600, Bold 700, ExtraBold 800) + `JetBrains Mono` (tabular numerals cho tốc độ Mbps, giá VNĐ và mã Lead ID).
- **Responsive Breakpoints**: Desktop `1440px`, Tablet `768px`, Mobile `390px` (không horizontal scroll, thanh hành động dính dưới cùng gọn nhẹ).

## 4. Cấu trúc Google Sheets Database (4 Sheets)

- **Sheet 1: `LEADS`** (18 cột): `lead_id`, `created_at`, `full_name`, `phone`, `province`, `ward`, `installation_address`, `package_code`, `package_name`, `customer_type`, `note`, `source`, `campaign`, `consent`, `lead_status`, `assigned_to`, `last_contact_at`, `follow_up_note`.
- **Sheet 2: `PACKAGES`** (12 cột): `package_code`, `package_name`, `download_speed`, `upload_speed`, `monthly_price`, `installation_fee`, `equipment`, `promotion`, `target_customer`, `description`, `is_active`, `display_order`.
- **Sheet 3: `CONFIG`** (6 cột): `website_name`, `hotline`, `business_email`, `google_sheet_id`, `notification_settings`, `default_lead_status`.
- **Sheet 4: `ACTIVITY_LOG`** (6 cột): `activity_id`, `lead_id`, `activity_type`, `activity_content`, `created_at`, `created_by`.

## 5. Tài liệu Backend API (`/api/*`)

| Method | Endpoint | Quyền truy cập | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/config` | Công khai | Trả về cấu hình hiển thị an toàn (không trả về `google_sheet_id` hay secret). |
| `GET` | `/api/packages` | Công khai | Danh sách gói cước `is_active = true` sắp xếp theo `display_order`. |
| `POST` | `/api/leads` | Công khai (Rate-limited) | Validate dữ liệu, kiểm tra SĐT VN, bắt buộc `consent = true`, chống spam/trùng lặp, tạo Lead ID và lưu vào Sheets. |
| `POST` | `/api/admin/auth/setup` | Lần đầu | Thiết lập mật khẩu quản trị (băm `scrypt`) khi chưa đặt `ADMIN_PASSCODE`. |
| `POST` | `/api/admin/auth/login` | Quản trị | Xác thực mật khẩu và cấp `Authorization: Bearer` token. |
| `GET` | `/api/admin/leads` | Bearer Token | Lấy danh sách Leads từ `LEADS`. |
| `PATCH` | `/api/admin/leads/:leadId` | Bearer Token | Cập nhật `lead_status`, `assigned_to`, `follow_up_note` và ghi `ACTIVITY_LOG`. |
| `GET` / `PUT` | `/api/admin/packages` | Bearer Token | Đọc và cập nhật cấu hình gói cước `PACKAGES`. |
| `GET` | `/api/admin/activity` | Bearer Token | Đọc lịch sử `ACTIVITY_LOG`. |

## 6. Hướng dẫn triển khai Google Sheets + Apps Script

1. Tạo một Google Spreadsheet mới và **giữ quyền chia sẻ Riêng tư (Private)**.
2. Mở **Extensions -> Apps Script**, dán toàn bộ nội dung tệp `google-apps-script/Code.gs`.
3. Vào **Project Settings -> Script Properties**, thêm 2 khóa:
   - `VNPT_SHEET_ID`: ID của Google Spreadsheet (đoạn nằm giữa `/d/` và `/edit` trên URL).
   - `VNPT_API_SECRET`: Chuỗi mật khẩu ngẫu nhiên tối thiểu 32 ký tự.
4. Chạy hàm `initializeVnptSheets()` một lần để tự động khởi tạo 4 sheet chuẩn.
5. Chọn **Deploy -> New deployment -> Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (chỉ gọi từ Backend server kèm `VNPT_API_SECRET`).
6. Cấu hình biến môi trường phía server (`.env` / Secrets panel):
   - `GOOGLE_APPS_SCRIPT_URL=<URL Web App vừa triển khai>`
   - `GOOGLE_APPS_SCRIPT_SECRET=<Giá trị VNPT_API_SECRET>`
   - `ADMIN_PASSCODE=<Mật khẩu nhân viên kinh doanh>`

## 7. Hướng dẫn nghiệm thu (Acceptance Checklist)

- [ ] Giao diện hiển thị chuẩn trên Desktop (1440px), Tablet (768px) và Mobile (390px), không cuộn ngang.
- [ ] Nhấn `ĐĂNG KÝ GÓI NÀY` trên Pricing Card hoặc bảng so sánh tự động chọn đúng gói trong Form.
- [ ] Gửi form khi thiếu thông tin, sai định dạng SĐT hoặc chưa tích đồng ý dữ liệu cá nhân bị chặn kèm thông báo rõ ràng.
- [ ] Gửi form hợp lệ trả về mã Lead ID duy nhất (`VNPT-YYYYMMDD-XXXXXX`), lưu vào `LEADS` và `ACTIVITY_LOG`.
- [ ] Nhấn gửi lặp trong 10 phút với cùng SĐT & gói cước không tạo dòng trùng lặp.
- [ ] Cập nhật giá hoặc tên gói trong Cổng Quản Trị (hoặc Sheet `PACKAGES`) hiển thị ngay trên Landing Page.
- [ ] Dữ liệu khách hàng không bị lộ công khai; mọi tuyến `/api/admin/*` yêu cầu xác thực.
