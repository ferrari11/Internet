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
    <svg viewBox="0 0 120 96" className="w-16 h-12 sm:w-20 sm:h-16 lg:w-[72px] lg:h-[56px] shrink-0 hover-icon-pop" aria-hidden="true">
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
    <svg viewBox="0 0 120 96" className="w-16 h-12 sm:w-20 sm:h-16 lg:w-[72px] lg:h-[56px] shrink-0 hover-icon-pop" aria-hidden="true">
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
    title: 'Phát hành trực tuyến',
    detail: 'Xuất hóa đơn trên web, gửi tự động qua email cho khách hàng.',
  },
  {
    title: 'Hóa đơn máy tính tiền',
    detail: 'Dùng cho cửa hàng bán lẻ, quán ăn, nhà hàng và hộ kinh doanh.',
  },
  {
    title: 'Kết nối phần mềm',
    detail: 'Tích hợp sẵn với nhiều phần mềm kế toán & bán hàng phổ biến.',
  },
  {
    title: 'Lưu trữ & báo cáo',
    detail: 'Phân quyền rõ ràng, tra soát lịch sử và xuất báo cáo nhanh.',
  },
];

const SIGNATURE_FEATURES = [
  {
    title: 'Kê khai & ký hóa đơn',
    detail: 'Dùng cho thuế, BHXH, hải quan và giao dịch điện tử.',
  },
  {
    title: 'USB Token hoặc SmartCA',
    detail: 'Linh hoạt dùng VNPT-CA hoặc ký nhanh trên điện thoại.',
  },
  {
    title: 'Ký hợp đồng từ xa',
    detail: 'Không cần in ấn hay chuyển phát giấy tờ với đối tác.',
  },
  {
    title: 'Hỗ trợ cài đặt tận nơi',
    detail: 'Hướng dẫn hồ sơ gọn nhẹ, gia hạn và cài đặt khi bàn giao.',
  },
];

export function ItServicesSection({ onSelectItService }: ItServicesSectionProps) {
  return (
    <section
      id="dich-vu-cntt"
      aria-label="Dịch vụ Công nghệ thông tin VNPT cho Doanh nghiệp và Hộ kinh doanh"
      className="py-8 sm:py-7 lg:py-6 bg-white border-t border-slate-200/80 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Section Header */}
        <ScrollReveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2 lg:gap-6 mb-4 lg:mb-3.5">
            <div className="min-w-0">
              <p className="text-[13px] sm:text-xs font-medium text-[#0066B3] mb-0.5">
                Dịch vụ Công nghệ thông tin VNPT
              </p>
              <h2 className="text-[22px] sm:text-2xl lg:text-[24px] font-bold tracking-tight text-[#003B71] leading-tight">
                Hóa đơn điện tử &amp; Chữ ký số cho Doanh nghiệp và Hộ kinh doanh
              </h2>
              <p className="mt-1 text-sm lg:text-[13px] text-slate-600 leading-snug">
                Đăng ký trọn bộ hóa đơn điện tử và chữ ký số VNPT đi kèm hoặc tách riêng với Internet cáp quang.
              </p>
            </div>

            <p className="text-xs sm:text-[13px] font-medium text-slate-500 sm:whitespace-nowrap shrink-0">
              Hỗ trợ hồ sơ &amp; cài đặt tận nơi
            </p>
          </div>
        </ScrollReveal>

        {/* 2 Flagship IT Service Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 lg:gap-4 items-stretch">
          {/* Card 01: Hóa đơn điện tử VNPT Invoice */}
          <ScrollReveal className="h-full">
            <article className="group hover-lift h-full rounded-xl bg-[#F5F9FC] border border-slate-200/90 hover:border-[#0066B3]/45 p-4 lg:p-4 flex flex-col justify-between">
              <div>
                <div className="flex flex-col-reverse sm:flex-row items-start justify-between gap-2.5 sm:gap-3 pb-2.5 lg:pb-2.5 border-b border-slate-200/80">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      01 · VNPT Invoice
                    </p>
                    <h3 className="mt-0.5 text-lg sm:text-[18px] font-bold tracking-tight text-[#003B71] leading-snug">
                      Hóa đơn điện tử VNPT
                    </h3>
                    <p className="mt-0.5 text-[13px] text-slate-600 leading-snug">
                      Phát hành, quản lý và lưu trữ hóa đơn điện tử trực tuyến.
                    </p>
                  </div>
                  <InvoiceIllustration />
                </div>

                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                  {INVOICE_FEATURES.map((feat) => (
                    <li key={feat.title} className="flex items-start gap-2">
                      <span className="mt-0.5 w-4 h-4 rounded bg-[#0066B3]/10 text-[#0066B3] inline-flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#003B71] leading-snug">
                          {feat.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                          {feat.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-slate-500 leading-snug">
                  Phù hợp: <strong className="font-semibold text-[#003B71]">Doanh nghiệp &amp; Hộ kinh doanh</strong>
                </p>
                <button
                  type="button"
                  onClick={() => onSelectItService('CNTT_VNPT_INVOICE', 'Doanh nghiệp nhỏ')}
                  className="hover-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-sm sm:text-[13px] font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Tư vấn Hóa đơn điện tử</span>
                  <ArrowRight className="w-3.5 h-3.5 hover-arrow" aria-hidden="true" />
                </button>
              </div>
            </article>
          </ScrollReveal>

          {/* Card 02: Chữ ký số VNPT-CA & VNPT SmartCA */}
          <ScrollReveal delayMs={80} className="h-full">
            <article className="group hover-lift h-full rounded-xl bg-[#F5F9FC] border border-slate-200/90 hover:border-[#0066B3]/45 p-4 lg:p-4 flex flex-col justify-between">
              <div>
                <div className="flex flex-col-reverse sm:flex-row items-start justify-between gap-2.5 sm:gap-3 pb-2.5 lg:pb-2.5 border-b border-slate-200/80">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      02 · VNPT-CA / SmartCA
                    </p>
                    <h3 className="mt-0.5 text-lg sm:text-[18px] font-bold tracking-tight text-[#003B71] leading-snug">
                      Chữ ký số VNPT-CA &amp; SmartCA
                    </h3>
                    <p className="mt-0.5 text-[13px] text-slate-600 leading-snug">
                      Ký hóa đơn và kê khai qua USB Token hoặc ứng dụng di động.
                    </p>
                  </div>
                  <SignatureIllustration />
                </div>

                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                  {SIGNATURE_FEATURES.map((feat) => (
                    <li key={feat.title} className="flex items-start gap-2">
                      <span className="mt-0.5 w-4 h-4 rounded bg-[#0066B3]/10 text-[#0066B3] inline-flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#003B71] leading-snug">
                          {feat.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                          {feat.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs text-slate-500 leading-snug">
                  Phù hợp: <strong className="font-semibold text-[#003B71]">Doanh nghiệp, kế toán &amp; Hộ KD</strong>
                </p>
                <button
                  type="button"
                  onClick={() => onSelectItService('CNTT_VNPT_CA', 'Doanh nghiệp nhỏ')}
                  className="hover-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-4 py-1.5 text-sm sm:text-[13px] font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Tư vấn Chữ ký số</span>
                  <ArrowRight className="w-3.5 h-3.5 hover-arrow" aria-hidden="true" />
                </button>
              </div>
            </article>
          </ScrollReveal>
        </div>

        {/* Compact Tailored Deployment Strip: Doanh nghiệp vs Hộ kinh doanh */}
        <div className="mt-3.5 lg:mt-3 grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:gap-4">
          <ScrollReveal>
            <div className="group hover-lift h-full rounded-xl border border-slate-200 hover:border-[#0066B3]/45 bg-white px-4 py-3 lg:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0066B3]">Dành cho Doanh nghiệp</p>
                <h4 className="mt-0.5 text-sm font-semibold text-[#003B71] leading-snug">
                  Trọn gói Internet, Hóa đơn điện tử và Chữ ký số
                </h4>
                <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                  Tư vấn theo quy mô, cấp mới/gia hạn VNPT-CA tận nơi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectItService('CNTT_COMBO_DN', 'Doanh nghiệp nhỏ')}
                className="hover-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-sm sm:text-[13px] font-semibold text-[#0066B3] bg-[#EDF5FC] hover:bg-[#DFEEF9] rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                <span>Nhận báo giá DN</span>
                <ArrowRight className="w-3.5 h-3.5 hover-arrow" aria-hidden="true" />
              </button>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={70}>
            <div className="group hover-lift h-full rounded-xl border border-slate-200 hover:border-[#0066B3]/45 bg-white px-4 py-3 lg:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0066B3]">Dành cho Hộ kinh doanh</p>
                <h4 className="mt-0.5 text-sm font-semibold text-[#003B71] leading-snug">
                  Hóa đơn máy tính tiền &amp; SmartCA trên điện thoại
                </h4>
                <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                  Cửa hàng, quán ăn — không cần USB Token, cài đặt nhanh.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectItService('CNTT_COMBO_HKD', 'Hộ kinh doanh')}
                className="hover-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-sm sm:text-[13px] font-semibold text-[#0066B3] bg-[#EDF5FC] hover:bg-[#DFEEF9] rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                <span>Tư vấn hộ kinh doanh</span>
                <ArrowRight className="w-3.5 h-3.5 hover-arrow" aria-hidden="true" />
              </button>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
