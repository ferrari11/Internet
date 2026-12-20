import { useState } from 'react';
import { Menu, PhoneCall, X } from 'lucide-react';
import { VnptLogo } from './VnptLogo.tsx';

interface HeaderProps {
  hotline: string;
  onRegisterClick: (sourceLabel: string) => void;
}

const NAV_ITEMS = [
  { label: 'Trang chủ', href: '#trang-chu' },
  { label: 'Giới thiệu', href: '#gioi-thieu' },
  { label: 'Gói cước', href: '#goi-cuoc' },
  { label: 'Dịch vụ CNTT', href: '#dich-vu-cntt' },
  { label: 'Ưu đãi', href: '#uu-dai' },
  { label: 'Hỏi đáp', href: '#cau-hoi-thuong-gap' },
];

export function Header({ hotline, onRegisterClick }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const telHref = `tel:${hotline.replace(/\s+/g, '')}`;

  return (
    <header className="sticky top-0 z-40 bg-white/94 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 md:h-[72px] flex items-center justify-between gap-1.5 sm:gap-6 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#trang-chu"
          aria-label="Internet Cáp Quang - Trang chủ"
          className="flex items-center focus-visible:rounded-md whitespace-nowrap shrink-0"
        >
          <VnptLogo />
        </a>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hover-nav-link py-1.5 text-slate-700 hover:text-[#0066B3] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Direct Hotline + Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-5 shrink-0">
          <a
            href={telHref}
            aria-label={`Gọi tổng đài tư vấn ${hotline}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#003B71] hover:text-[#0066B3] transition-colors whitespace-nowrap shrink-0 tabular-nums group"
          >
            <PhoneCall className="w-4 h-4 text-[#0066B3] transition-transform duration-150 group-hover:scale-110" aria-hidden="true" />
            <span>{hotline}</span>
          </a>

          <button
            type="button"
            onClick={() => onRegisterClick('header_cta')}
            className="hover-btn inline-flex items-center justify-center min-h-[38px] sm:min-h-[40px] px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Đăng ký<span className="hidden min-[390px]:inline">&nbsp;lắp đặt</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#003B71] hover:bg-slate-100 active:bg-slate-200/70 transition-colors shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="lg:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-1 shadow-lg"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center min-h-[44px] px-3 py-2.5 rounded-lg text-[15px] font-medium text-[#0B1F3A] hover:bg-[#F5F9FC] hover:text-[#0066B3] transition-colors"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 mt-2 border-t border-slate-100 flex items-center justify-between gap-3 px-3">
            <a
              href={telHref}
              className="inline-flex items-center gap-2 min-h-[44px] text-[15px] font-semibold text-[#0066B3] py-2 tabular-nums"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>Hotline: {hotline}</span>
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
