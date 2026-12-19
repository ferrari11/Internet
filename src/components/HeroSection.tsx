import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DeviceOrbitCarousel } from './DeviceOrbitCarousel.tsx';
import { buildEcosystemOrbitItems } from './ecosystemDevices.tsx';

interface HeroSectionProps {
  onRegisterClick: (sourceLabel: string) => void;
  onViewPackagesClick: () => void;
}

const HERO_IMAGE_URL = '/src/assets/images/vnpt_hero_fiber_home_1797431643576.jpg';

export function HeroSection({ onRegisterClick, onViewPackagesClick }: HeroSectionProps) {
  const [imageError, setImageError] = useState(false);
  const orbitItems = useMemo(() => buildEcosystemOrbitItems(true), []);

  return (
    <section
      id="trang-chu"
      className="relative overflow-hidden bg-[#F5F9FC] border-b border-slate-200/80 scroll-mt-20"
    >
      {/* Photographic backdrop framed in upper-right hero zone, fading smoothly into clean light stage below */}
      <div className="hidden md:block absolute inset-x-0 top-0 h-[470px] lg:h-[500px]">
        {!imageError ? (
          <img
            src={HERO_IMAGE_URL}
            alt="Gia đình Việt Nam trải nghiệm Internet cáp quang VNPT tốc độ cao cùng thiết bị Wi-Fi hiện đại"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover object-right md:object-[76%_28%]"
          />
        ) : (
          <div className="w-full h-full bg-[#EAF3FA]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#F5F9FC] via-[#F5F9FC]/92 lg:via-[#F5F9FC]/84 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-transparent via-[#F5F9FC]/35 to-[#F5F9FC]"
        />
      </div>

      {/* Hero Content + Integrated 3D Orbiting Device Showcase */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-8 sm:pt-9 sm:pb-10 lg:pt-11 lg:pb-11">
        <div className="max-w-xl lg:max-w-[600px]">
          <p className="text-xs sm:text-sm font-medium text-[#0066B3] mb-2.5">
            Internet Cáp Quang VNPT · Giải pháp kết nối gia đình &amp; doanh nghiệp
          </p>

          <h1 className="text-[clamp(1.9rem,3.4vw,2.95rem)] font-bold leading-[1.14] tracking-[-0.025em] text-[#003B71]">
            <span className="block">Internet VNPT –</span>
            <span className="block text-[#0066B3]">Kết nối không giới hạn</span>
          </h1>

          <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-700 max-w-lg">
            Trải nghiệm Internet cáp quang tốc độ cao, kết nối ổn định cho mọi nhu cầu học tập, làm
            việc và giải trí.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => onRegisterClick('hero_primary_cta')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-[15px] font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <span>Đăng ký lắp đặt</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onViewPackagesClick}
              className="inline-flex items-center justify-center px-6 py-3 text-sm sm:text-[15px] font-semibold text-[#003B71] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              Xem bảng gói cước
            </button>
          </div>

          {/* Crisp Framed Mobile Hero Photo */}
          {!imageError && (
            <div className="mt-5 md:hidden rounded-xl overflow-hidden border border-slate-200 bg-white">
              <img
                src={HERO_IMAGE_URL}
                alt="Gia đình Việt Nam trải nghiệm Internet cáp quang VNPT tốc độ cao cùng thiết bị Wi-Fi hiện đại"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full aspect-[16/10] object-cover object-right"
              />
            </div>
          )}

          {/* Clean unboxed typographic trust anchors */}
          <div className="mt-5 pt-3.5 border-t border-slate-300/70 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm font-medium text-slate-600">
            <span>Hạ tầng cáp quang đồng bộ</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Thương hiệu viễn thông VNPT</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Tư vấn &amp; khảo sát miễn phí</span>
          </div>
        </div>

        {/* 5 Equipment Cards Rotating Smoothly in a Continuous 3D Circular Orbit */}
        <div className="mt-2 sm:mt-3">
          <DeviceOrbitCarousel
            items={orbitItems}
            variant="hero"
            onSelect={(device) => onRegisterClick(`ecosystem_${device.id}`)}
          />
        </div>
      </div>
    </section>
  );
}
