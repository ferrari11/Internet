import { ArrowRight, Check } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';

export type ItServiceOptionCode =
  | 'CNTT_VNPT_INVOICE'
  | 'CNTT_VNPT_CA'
  | 'CNTT_COMBO_DN'
  | 'CNTT_COMBO_HKD';

interface ItServicesSectionProps {
  onSelectItService: (
    serviceCode: ItServiceOptionCode,
    suggestedCustomerType: 'Doanh nghiệp nhỏ' | 'Hộ kinh doanh',
  ) => void;
}

function InvoiceIllustration() {
  return (
    <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="invPaper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EAF2FA" />
        </linearGradient>
      </defs>
      {/* Document frame */}
      <rect
        x="18"
        y="10"
        width="64"
        height="76"
        rx="8"
        fill="url(#invPaper)"
        stroke="#B8CCE2"
        strokeWidth="1.5"
      />
      {/* Top blue header bar */}
      <rect x="28" y="20" width="26" height="5" rx="2.5" fill="#0066B3" />
      <rect x="28" y="30" width="44" height="3" rx="1.5" fill="#CBD9E8" />
      {/* Invoice rows */}
      <rect x="28" y="40" width="44" height="10" rx="3" fill="#F4F8FC" stroke="#D5E3F0" strokeWidth="1" />
      <rect x="33" y="44" width="18" height="2.4" rx="1.2" fill="#64748B" />
      <rect x="57" y="44" width="10" height="2.4" rx="1.2" fill="#003B71" />

      <rect x="28" y="54" width="44" height="10" rx="3" fill="#F4F8FC" stroke="#D5E3F0" strokeWidth="1" />
      <rect x="33" y="58" width="22" height="2.4" rx="1.2" fill="#64748B" />
      <rect x="59" y="58" width="8" height="2.4" rx="1.2" fill="#003B71" />

      <rect x="28" y="71" width="28" height="4" rx="2" fill="#003B71" />
      {/* Verified digital badge */}
      <circle cx="84" cy="64" r="18" fill="#003B71" />
      <circle cx="84" cy="64" r="14" fill="#0066B3" />
      <path
        d="M77.5 64.2 L82 68.7 L91 59.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle signal arc */}
      <path
        d="M90 22 C96 24, 100 29, 101 35"
        fill="none"
        stroke="#00AEEF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M92 28 C95 29.5, 97 32, 97.5 35"
        fill="none"
        stroke="#0066B3"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SignatureIllustration() {
  return (
    <svg viewBox="0 0 120 96" className="w-24 h-20 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="caShield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0066B3" />
          <stop offset="100%" stopColor="#003B71" />
        </linearGradient>
      </defs>
      {/* Signed document sheet */}
      <rect
        x="14"
        y="14"
        width="64"
        height="68"
        rx="8"
        fill="#FFFFFF"
        stroke="#B8CCE2"
        strokeWidth="1.5"
      />
      <rect x="24" y="26" width="32" height="4" rx="2" fill="#003B71" />
      <rect x="24" y="35" width="44" height="3" rx="1.5" fill="#CBD9E8" />
      <rect x="24" y="42" width="38" height="3" rx="1.5" fill="#CBD9E8" />
      {/* Digital signature wave */}
      <path
        d="M24 64 C30 55, 35 70, 41 61 C45 55, 49 65, 56 62"
        fill="none"
        stroke="#0066B3"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line x1="24" y1="71" x2="58" y2="71" stroke="#CBD9E8" strokeWidth="1.4" />
      {/* Cryptographic shield / SmartCA token */}
      <path
        d="M84 22 L102 29 V48 C102 61 93.5 70.5 84 75 C74.5 70.5 66 61 66 48 V29 Z"
        fill="url(#caShield)"
      />
      <path
        d="M84 27 L97 32 V47.5 C97 57.5 91 65 84 68.8 C77 65 71 57.5 71 47.5 V32 Z"
        fill="none"
        stroke="#7DD3FC"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      {/* Keyhole / lock emblem */}
      <circle cx="84" cy="44" r="4.5" fill="#00AEEF" />
      <path d="M82 47 L86 47 L87 56 L81 56 Z" fill="#FFFFFF" />
    </svg>
  );
}

const INVOICE_FEATURES = [
  {
    title: 'Khởi tạo, phát hành & gửi hóa đơn tức thì',
    detail: 'Lập hóa đơn trực tuyến, gửi tự động qua email và hỗ trợ khách hàng tra cứu nhanh mọi lúc.',
  },
  {
    title: 'Hỗ trợ hóa đơn khởi tạo từ máy tính tiền',
    detail: 'Đáp ứng tốt cho cửa hàng bán lẻ, nhà hàng, quán ăn, siêu thị mini và hộ kinh doanh kê khai.',
  },
  {
    title: 'Tích hợp linh hoạt phần mềm bán hàng & kế toán',
    detail: 'Kết nối thuận tiện với phần mềm kế toán, quản trị doanh nghiệp và hệ thống quản lý bán hàng.',
  },
  {
    title: 'Lưu trữ an toàn, quản trị phân quyền rõ ràng',
    detail: 'Dễ dàng tổng hợp, đối soát lịch sử phát hành và trích xuất dữ liệu phục vụ báo cáo định kỳ.',
  },
];

const SIGNATURE_FEATURES = [
  {
    title: 'Kê khai thuế, BHXH, hải quan & ký hóa đơn điện tử',
    detail: 'Một chữ ký số phục vụ đồng bộ các thủ tục hành chính công và giao dịch điện tử của đơn vị.',
  },
  {
    title: 'Linh hoạt giữa USB Token & ký số từ xa SmartCA',
    detail: 'Tùy chọn VNPT-CA (USB Token) cho bộ phận kế toán hoặc VNPT SmartCA ký nhanh ngay trên điện thoại.',
  },
  {
    title: 'Ký kết hợp đồng & văn bản trực tuyến mọi nơi',
    detail: 'Rút ngắn thời gian in ấn, luân chuyển giấy tờ khi làm việc với đối tác, nhà cung cấp và khách hàng.',
  },
  {
    title: 'Hỗ trợ cấp mới, gia hạn & cài đặt tận nơi',
    detail: 'Nhân viên VNPT hướng dẫn hồ sơ nhanh gọn, hỗ trợ kỹ thuật trong suốt thời gian sử dụng.',
  },
];

export function ItServicesSection({ onSelectItService }: ItServicesSectionProps) {
  return (
    <section
      id="dich-vu-cntt"
      aria-label="Dịch vụ Công nghệ thông tin VNPT cho Doanh nghiệp và Hộ kinh doanh"
      className="py-16 sm:py-20 lg:py-24 bg-white border-t border-slate-200/80 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <ScrollReveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#0066B3] mb-2">
                Dịch vụ Công nghệ thông tin VNPT
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#003B71] leading-snug">
                Hóa đơn điện tử &amp; Chữ ký số cho Doanh nghiệp và Hộ kinh doanh
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Bên cạnh đường truyền Internet cáp quang ổn định, VNPT cung cấp trọn bộ giải pháp
                số hóa chứng từ và xác thực điện tử giúp doanh nghiệp, cửa hàng và hộ kinh doanh
                vận hành thuận tiện, minh bạch và tiết kiệm thời gian.
              </p>
            </div>

            <p className="text-xs sm:text-sm font-medium text-slate-500 whitespace-nowrap">
              Triển khai đồng bộ · Hỗ trợ kỹ thuật tại địa bàn
            </p>
          </div>
        </ScrollReveal>

        {/* 2 Flagship IT Service Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {/* Card 01: Hóa đơn điện tử VNPT Invoice */}
          <ScrollReveal className="h-full">
            <article className="h-full rounded-xl bg-[#F5F9FC] border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200/80">
                  <div>
                    <p className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      01 · VNPT Invoice
                    </p>
                    <h3 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-[#003B71] leading-snug">
                      Hóa đơn điện tử VNPT
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      Giải pháp phát hành, quản lý và lưu trữ hóa đơn điện tử toàn diện trên nền
                      tảng trực tuyến cho doanh nghiệp và hộ kinh doanh.
                    </p>
                  </div>
                  <InvoiceIllustration />
                </div>

                <ul className="mt-6 space-y-4">
                  {INVOICE_FEATURES.map((feat) => (
                    <li key={feat.title} className="flex items-start gap-3">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-[#0066B3]/10 text-[#0066B3] inline-flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#003B71] leading-snug">
                          {feat.title}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">
                          {feat.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Phù hợp: <strong className="font-semibold text-[#003B71]">Doanh nghiệp, cửa hàng &amp; Hộ kinh doanh</strong>
                </p>
                <button
                  type="button"
                  onClick={() => onSelectItService('CNTT_VNPT_INVOICE', 'Doanh nghiệp nhỏ')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Tư vấn Hóa đơn điện tử</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          </ScrollReveal>

          {/* Card 02: Chữ ký số VNPT-CA & VNPT SmartCA */}
          <ScrollReveal delayMs={95} className="h-full">
            <article className="h-full rounded-xl bg-[#F5F9FC] border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200/80">
                  <div>
                    <p className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      02 · VNPT-CA / SmartCA
                    </p>
                    <h3 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-[#003B71] leading-snug">
                      Chữ ký số VNPT-CA &amp; SmartCA
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      Xác thực giao dịch điện tử an toàn, ký phát hành hóa đơn và kê khai trực
                      tuyến linh hoạt qua USB Token hoặc ứng dụng di động.
                    </p>
                  </div>
                  <SignatureIllustration />
                </div>

                <ul className="mt-6 space-y-4">
                  {SIGNATURE_FEATURES.map((feat) => (
                    <li key={feat.title} className="flex items-start gap-3">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-[#0066B3]/10 text-[#0066B3] inline-flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#003B71] leading-snug">
                          {feat.title}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">
                          {feat.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Phù hợp: <strong className="font-semibold text-[#003B71]">Doanh nghiệp, kế toán &amp; Hộ kinh doanh</strong>
                </p>
                <button
                  type="button"
                  onClick={() => onSelectItService('CNTT_VNPT_CA', 'Doanh nghiệp nhỏ')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Tư vấn Chữ ký số</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          </ScrollReveal>
        </div>

        {/* Tailored Deployment Strip: Doanh nghiệp vs Hộ kinh doanh */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <ScrollReveal>
            <div className="h-full rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0066B3]">Dành cho Doanh nghiệp</p>
                <h4 className="mt-1 text-base font-semibold text-[#003B71]">
                  Triển khai đồng bộ Internet Fiber + Hóa đơn điện tử + Chữ ký số
                </h4>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Tư vấn số lượng hóa đơn theo quy mô, cấp mới hoặc gia hạn VNPT-CA và hỗ trợ xuất
                  chứng từ đầy đủ cho doanh nghiệp mới thành lập hoặc đang mở rộng.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectItService('CNTT_COMBO_DN', 'Doanh nghiệp nhỏ')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0066B3] bg-[#EDF5FC] hover:bg-[#DFEEF9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                <span>Nhận báo giá DN</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={90}>
            <div className="h-full rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0066B3]">Dành cho Hộ kinh doanh</p>
                <h4 className="mt-1 text-base font-semibold text-[#003B71]">
                  Gọn nhẹ với Hóa đơn từ máy tính tiền &amp; SmartCA trên điện thoại
                </h4>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Phù hợp cửa hàng, quán ăn, tạp hóa, hiệu thuốc — dễ thao tác tại quầy thu ngân,
                  không cần mang USB Token và được hướng dẫn trực tiếp khi triển khai.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectItService('CNTT_COMBO_HKD', 'Hộ kinh doanh')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0066B3] bg-[#EDF5FC] hover:bg-[#DFEEF9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                <span>Tư vấn hộ kinh doanh</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
