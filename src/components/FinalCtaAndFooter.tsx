import { useState } from 'react';
import { ArrowRight, PhoneCall } from 'lucide-react';
import type { SiteConfig } from '../types/vnpt.ts';
import { VnptLogo } from './VnptLogo.tsx';
import { ScrollReveal } from './ScrollReveal.tsx';

interface FinalCtaAndFooterProps {
  config: SiteConfig;
  onRegisterClick: (sourceLabel: string) => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

const CLOSING_BG_URL = '/src/assets/images/vnpt_fiber_infrastructure_1797431645388.jpg';

export function FinalCtaAndFooter({
  config,
  onRegisterClick,
  onOpenPrivacy,
  onOpenTerms,
}: FinalCtaAndFooterProps) {
  const [imgErr, setImgErr] = useState(false);
  const telHref = `tel:${config.hotline.replace(/\s+/g, '')}`;

  return (
    <>
      {/* SECTION 10A: FINAL CTA BANNER (Contained rounded card separated from footer) */}
      <section className="bg-[#F5F9FC] pt-2 pb-12 sm:pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="relative overflow-hidden rounded-2xl bg-[#003B71] text-white px-5 py-7 sm:px-10 sm:py-10 lg:px-12 lg:py-11 border border-[#003B71]/10">
            <div className="absolute inset-0">
              {!imgErr && (
                <img
                  src={CLOSING_BG_URL}
                  alt="Kết nối Internet cáp quang tốc độ cao"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr(true)}
                  className="w-full h-full object-cover opacity-20"
                />
              )}
              <div aria-hidden="true" className="absolute inset-0 bg-[#003B71]/85" />
            </div>

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
              <div className="max-w-xl">
                <p className="text-[13px] sm:text-sm font-medium text-sky-200 mb-1.5">
                  Đăng ký trực tuyến · Kiểm tra hạ tầng nhanh chóng
                </p>
                <h2 className="text-[22px] sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-snug">
                  Sẵn sàng lắp đặt Internet cáp quang?
                </h2>
                <p className="mt-2 text-[15px] sm:text-sm text-sky-100/90 leading-relaxed">
                  Gửi thông tin ngay để được tư vấn gói cước phù hợp cho gia đình, hộ kinh doanh
                  hoặc văn phòng của bạn.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onRegisterClick('final_banner_cta')}
                  className="group hover-btn inline-flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[44px] px-5 py-3 text-[15px] sm:text-sm font-semibold text-[#002850] bg-[#00AEEF] hover:bg-sky-300 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <span>Đăng ký lắp đặt</span>
                  <ArrowRight className="w-4 h-4 hover-arrow" aria-hidden="true" />
                </button>
                <a
                  href={telHref}
                  className="hover-btn inline-flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[44px] px-5 py-3 text-[15px] sm:text-sm font-semibold text-white border border-white/30 hover:bg-white/10 rounded-lg whitespace-nowrap tabular-nums"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>Gọi {config.hotline}</span>
                </a>
              </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 10B: FOOTER */}
      <footer className="bg-[#002447] text-sky-100/85 pt-14 pb-24 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
            <div className="md:col-span-5">
              <VnptLogo inverted />
              <p className="mt-4 text-sm leading-relaxed text-sky-100/80 max-w-md">
                {config.partner_notice}
              </p>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-sm font-bold text-white mb-4">Điều hướng nhanh</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a href="#gioi-thieu" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Lợi ích dịch vụ
                  </a>
                </li>
                <li>
                  <a href="#goi-cuoc" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Bảng gói cước Internet
                  </a>
                </li>
                <li>
                  <a href="#goi-cuoc-sim" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Gói cước SIM VinaPhone
                  </a>
                </li>
                <li>
                  <a href="#dich-vu-cntt" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Hóa đơn điện tử &amp; Chữ ký số
                  </a>
                </li>
                <li>
                  <a href="#quy-trinh" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Quy trình lắp đặt
                  </a>
                </li>
                <li>
                  <a href="#cau-hoi-thuong-gap" className="inline-block hover:text-white hover:translate-x-1 transition-all duration-150">
                    Câu hỏi thường gặp
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-sm font-bold text-white mb-4">Liên hệ &amp; Chính sách</h3>
              <ul className="space-y-3 text-sm">
                <li>
                  <a
                    href={telHref}
                    className="inline-flex items-center gap-2 text-white font-semibold hover:text-[#7DD3FC] tabular-nums"
                  >
                    <PhoneCall className="w-4 h-4 text-[#00AEEF]" aria-hidden="true" />
                    <span>Hotline tư vấn: {config.hotline}</span>
                  </a>
                </li>
                <li className="pt-2 flex flex-wrap gap-x-5 gap-y-2">
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="text-sky-200 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Chính sách bảo mật
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTerms}
                    className="text-sky-200 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Điều khoản sử dụng
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-sky-200/70">
            <p>© {new Date().getFullYear()} Internet Cáp Quang. Kênh tư vấn &amp; đăng ký lắp đặt mạng internet trực tuyến.</p>
          </div>
        </div>
      </footer>

      {/* Compact Mobile Sticky Bar (keeps Header + Bottom Bar <= 13.5% of 844px mobile height) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-1.5 flex items-center gap-2 shadow-lg">
        <a
          href={telHref}
          aria-label={`Gọi Hotline ${config.hotline}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-11 text-[13px] min-[380px]:text-sm font-semibold text-[#003B71] bg-[#F5F9FC] active:bg-[#E6F1FA] border border-slate-300 rounded-lg whitespace-nowrap tabular-nums transition-colors"
        >
          <PhoneCall className="w-4 h-4 text-[#0066B3] shrink-0" aria-hidden="true" />
          <span>{config.hotline}</span>
        </a>
        <button
          type="button"
          onClick={() => onRegisterClick('mobile_sticky_cta')}
          className="flex-[1.3] inline-flex items-center justify-center gap-1.5 h-11 text-[13px] min-[380px]:text-sm font-semibold text-white bg-[#0066B3] active:bg-[#003B71] rounded-lg whitespace-nowrap cursor-pointer transition-colors"
        >
          <span>Đăng ký lắp đặt</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
