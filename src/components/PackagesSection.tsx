import { useState } from 'react';
import { Check } from 'lucide-react';
import type { PackageItem, PackageSegment } from '../types/vnpt.ts';
import { formatVndPrice } from '../lib/validation.ts';
import { ScrollReveal } from './ScrollReveal.tsx';
import { HorizontalCardSlider } from './HorizontalCardSlider.tsx';

interface PackagesSectionProps {
  packages: PackageItem[];
  loading: boolean;
  error: string | null;
  selectedPackageCode: string;
  onSelectPackage: (pkg: PackageItem, origin: 'card' | 'table') => void;
  onRetryLoad: () => void;
}

const SEGMENTS: Array<{ id: PackageSegment; label: string }> = [
  { id: 'ALL', label: 'Tất cả gói Internet' },
  { id: 'FAMILY', label: 'Gia đình & Cá nhân' },
  { id: 'BUSINESS', label: 'Hộ kinh doanh & DN nhỏ' },
];

export function PackagesSection({
  packages,
  loading,
  error,
  selectedPackageCode,
  onSelectPackage,
  onRetryLoad,
}: PackagesSectionProps) {
  const [segment, setSegment] = useState<PackageSegment>('ALL');

  const fiberPackages = packages.filter((pkg) => pkg.segment !== 'SIM');
  const simPackages = packages.filter((pkg) => pkg.segment === 'SIM');

  const filteredFiberPackages =
    segment === 'ALL' ? fiberPackages : fiberPackages.filter((pkg) => pkg.segment === segment);

  return (
    <>
      <section
        id="goi-cuoc"
        className={`pt-8 sm:pt-10 lg:pt-11 ${
          !loading && simPackages.length > 0 ? 'pb-8 sm:pb-10' : 'pb-10 sm:pb-12'
        } bg-[#F5F9FC] scroll-mt-20`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading & Interactive Segment Filter */}
        <ScrollReveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-4">
            <div className="max-w-2xl">
              <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1">
                Gói cước Internet cáp quang
              </p>
              <h2 className="text-[22px] sm:text-2xl lg:text-[28px] font-bold tracking-tight text-[#003B71] leading-snug">
                Lựa chọn gói cước phù hợp nhu cầu sử dụng
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Giá tham khảo từ DigiShop VNPT, có thể thay đổi theo khu vực lắp đặt.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Lọc gói cước theo nhóm khách hàng"
              className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg self-start lg:self-auto max-w-full overflow-x-auto no-scrollbar"
            >
              {SEGMENTS.map((tab) => {
                const active = segment === tab.id;
                const mobileLabel =
                  tab.id === 'ALL'
                    ? 'Tất cả'
                    : tab.id === 'FAMILY'
                      ? 'Gia đình'
                      : 'Kinh doanh';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSegment(tab.id)}
                    className={`min-h-[38px] sm:min-h-[34px] px-3 sm:px-3.5 py-1.5 text-[13px] sm:text-sm font-medium rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0066B3] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#003B71] hover:bg-slate-50'
                    }`}
                  >
                    <span className="sm:hidden">{mobileLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Loading / Error / Empty States */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse h-80"
              />
            ))}
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl border border-red-200 p-6 text-center">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-3 px-5 py-2 text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer"
            >
              Tải lại gói cước
            </button>
          </div>
        ) : filteredFiberPackages.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-600">
            Chưa có gói cước khả dụng trong nhóm này.
          </div>
        ) : (
          <HorizontalCardSlider
            itemCount={filteredFiberPackages.length}
            ariaLabel="Danh sách gói cước Internet cáp quang"
            sectionId="goi-cuoc"
            resetKey={segment}
            testId="fiber-packages-slider"
          >
            {filteredFiberPackages.map((pkg, idx) => {
              const isHighlighted = pkg.is_featured;
              const isSelected = selectedPackageCode === pkg.package_code;

              return (
                <div
                  key={pkg.package_code}
                  className="shrink-0 snap-start w-[88%] min-[400px]:w-[82%] sm:w-[70%] md:w-[calc((100%-24px)/2)] lg:w-[calc((100%-48px)/3)] xl:w-[calc((100%-72px)/4)] flex"
                >
                  <ScrollReveal delayMs={Math.min(idx, 3) * 85} className="w-full h-full">
                    <article
                      data-testid={`package-card-${pkg.package_code}`}
                      className={`h-full relative rounded-xl p-4 sm:p-5 flex flex-col justify-between hover-lift ${
                        isHighlighted
                          ? 'bg-[#003B71] text-white border border-[#003B71]'
                          : isSelected
                            ? 'bg-white text-[#0B1F3A] border-2 border-[#0066B3]'
                            : 'bg-white text-[#0B1F3A] border border-slate-200 hover:border-[#0066B3]/50'
                      }`}
                    >
                      <div>
                        {/* Quiet unboxed metadata */}
                        <div
                          className={`text-[11px] font-medium flex items-center justify-between gap-2 mb-1.5 ${
                            isHighlighted ? 'text-sky-200' : 'text-slate-500'
                          }`}
                        >
                          <span className="truncate">
                            {pkg.segment === 'BUSINESS' ? 'Kinh doanh & DN nhỏ' : 'Gia đình & Cá nhân'}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {pkg.package_code}
                          </span>
                        </div>

                        <h3
                          title={pkg.package_name}
                          className={`text-base font-bold tracking-tight leading-snug truncate ${
                            isHighlighted ? 'text-white' : 'text-[#003B71]'
                          }`}
                        >
                          {pkg.package_name}
                        </h3>

                        {/* Compact 2-column Speed & Price Summary */}
                        <div
                          className={`mt-2.5 pb-2.5 border-b grid grid-cols-2 items-end gap-2 ${
                            isHighlighted ? 'border-white/15' : 'border-slate-100'
                          }`}
                        >
                          <div>
                            <div className="flex items-baseline gap-1">
                              <span
                                className={`text-2xl font-bold tabular-nums tracking-tight leading-none ${
                                  isHighlighted ? 'text-[#7DD3FC]' : 'text-[#0066B3]'
                                }`}
                              >
                                {pkg.download_speed >= 1000
                                  ? pkg.download_speed / 1000
                                  : pkg.download_speed}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  isHighlighted ? 'text-sky-100' : 'text-slate-600'
                                }`}
                              >
                                {pkg.download_speed >= 1000 ? 'Gbps' : 'Mbps'}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] mt-1 tabular-nums truncate ${
                                isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                              }`}
                            >
                              Xuống/lên:{' '}
                              {pkg.download_speed >= 1000
                                ? `${pkg.download_speed / 1000}/${pkg.upload_speed / 1000} Gbps`
                                : `${pkg.download_speed}/${pkg.upload_speed}`}
                            </p>
                          </div>

                          <div className="text-right">
                            <div className="flex items-baseline justify-end gap-0.5">
                              <span
                                className={`text-lg font-bold tabular-nums tracking-tight leading-none ${
                                  isHighlighted ? 'text-white' : 'text-[#0B1F3A]'
                                }`}
                              >
                                {formatVndPrice(pkg.monthly_price)}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] mt-1 ${
                                isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                              }`}
                            >
                              / tháng
                            </p>
                          </div>
                        </div>

                        <p
                          title={pkg.installation_fee}
                          className={`text-[11px] mt-2 truncate ${
                            isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                          }`}
                        >
                          Phí lắp đặt: {pkg.installation_fee}
                        </p>

                        {/* Compact Structured Telecom Spec List */}
                        <dl className="mt-3 sm:mt-2.5 space-y-1.5 text-[13px] sm:text-xs leading-snug">
                          <div className="line-clamp-2" title={pkg.equipment}>
                            <dt
                              className={`inline font-semibold ${
                                isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                              }`}
                            >
                              Thiết bị:{' '}
                            </dt>
                            <dd
                              className={`inline ${
                                isHighlighted ? 'text-white/95' : 'text-slate-700'
                              }`}
                            >
                              {pkg.equipment}
                            </dd>
                          </div>

                          <div className="line-clamp-2" title={pkg.promotion}>
                            <dt
                              className={`inline font-semibold ${
                                isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                              }`}
                            >
                              Ưu đãi:{' '}
                            </dt>
                            <dd
                              className={`inline ${
                                isHighlighted ? 'text-white/95' : 'text-slate-700'
                              }`}
                            >
                              {pkg.promotion}
                            </dd>
                          </div>

                          <div className="line-clamp-2" title={pkg.target_customer}>
                            <dt
                              className={`inline font-semibold ${
                                isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                              }`}
                            >
                              Phù hợp:{' '}
                            </dt>
                            <dd
                              className={`inline ${
                                isHighlighted ? 'text-sky-100/90' : 'text-slate-600'
                              }`}
                            >
                              {pkg.target_customer}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {/* CTA Button */}
                      <div className="mt-4 pt-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectPackage(pkg, 'card')}
                          aria-label={`Đăng ký gói ${pkg.package_name}`}
                          className={`hover-btn w-full inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[42px] px-4 py-2.5 text-[15px] sm:text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                            isHighlighted
                              ? 'bg-[#00AEEF] hover:bg-sky-300 text-[#002850]'
                              : 'bg-[#0066B3] hover:bg-[#003B71] text-white'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="w-4 h-4" aria-hidden="true" />
                              <span>Đã chọn gói này</span>
                            </>
                          ) : (
                            <span>Đăng ký gói này</span>
                          )}
                        </button>
                      </div>
                    </article>
                  </ScrollReveal>
                </div>
              );
            })}
          </HorizontalCardSlider>
        )}

        </div>
      </section>

      {/* SECTION 05: GÓI CƯỚC SIM VINAPHONE CARDS */}
      {!loading && simPackages.length > 0 && (
        <section id="goi-cuoc-sim" className="pb-10 sm:pb-12 bg-[#F5F9FC] scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="pt-8 sm:pt-10 border-t border-slate-200">
            <ScrollReveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4">
                <div className="max-w-2xl">
                  <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1">
                    Di động 4G / 5G VNPT
                  </p>
                  <h3 className="text-[22px] sm:text-2xl lg:text-[28px] font-bold tracking-tight text-[#003B71] leading-snug">
                    Gói cước SIM VinaPhone tốc độ cao
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Đăng ký riêng hoặc kèm Internet cáp quang, hỗ trợ SIM vật lý và kích hoạt eSIM
                    VinaPhone nhanh chóng.
                  </p>
                </div>
                <p className="text-xs font-medium text-slate-500 sm:whitespace-nowrap">
                  Hỗ trợ SIM vật lý · Kích hoạt eSIM nhanh chóng
                </p>
              </div>
            </ScrollReveal>

            <HorizontalCardSlider
              itemCount={simPackages.length}
              ariaLabel="Danh sách gói cước SIM VinaPhone"
              sectionId="goi-cuoc-sim"
              testId="sim-packages-slider"
            >
              {simPackages.map((pkg, idx) => {
                const isHighlighted = pkg.is_featured;
                const isSelected = selectedPackageCode === pkg.package_code;

                return (
                  <div
                    key={pkg.package_code}
                    className="shrink-0 snap-start w-[88%] min-[400px]:w-[82%] sm:w-[70%] md:w-[calc((100%-24px)/2)] lg:w-[calc((100%-48px)/3)] xl:w-[calc((100%-72px)/4)] flex"
                  >
                    <ScrollReveal delayMs={Math.min(idx, 3) * 85} className="w-full h-full">
                      <article
                        data-testid={`sim-card-${pkg.package_code}`}
                        className={`h-full relative rounded-xl p-4 sm:p-5 flex flex-col justify-between hover-lift ${
                          isHighlighted
                            ? 'bg-[#003B71] text-white border border-[#003B71]'
                            : isSelected
                              ? 'bg-white text-[#0B1F3A] border-2 border-[#0066B3]'
                              : 'bg-white text-[#0B1F3A] border border-slate-200 hover:border-[#0066B3]/50'
                        }`}
                      >
                        <div>
                          {/* Quiet unboxed metadata */}
                          <div
                            className={`text-[11px] font-medium flex items-center justify-between gap-2 mb-1.5 ${
                              isHighlighted ? 'text-sky-200' : 'text-slate-500'
                            }`}
                          >
                            <span>SIM VinaPhone</span>
                            <span className="shrink-0 tabular-nums">
                              {pkg.package_code}
                            </span>
                          </div>

                          <h4
                            title={pkg.package_name}
                            className={`text-base font-bold tracking-tight leading-snug truncate ${
                              isHighlighted ? 'text-white' : 'text-[#003B71]'
                            }`}
                          >
                            {pkg.package_name}
                          </h4>

                          {/* Compact 2-column Data Quota & Price Summary */}
                          <div
                            className={`mt-2.5 pb-2.5 border-b grid grid-cols-2 items-end gap-2 ${
                              isHighlighted ? 'border-white/15' : 'border-slate-100'
                            }`}
                          >
                            <div>
                              <div className="flex items-baseline gap-1">
                                <span
                                  className={`text-2xl font-bold tabular-nums tracking-tight leading-none ${
                                    isHighlighted ? 'text-[#7DD3FC]' : 'text-[#0066B3]'
                                  }`}
                                >
                                  {pkg.download_speed} GB
                                </span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    isHighlighted ? 'text-sky-100' : 'text-slate-600'
                                  }`}
                                >
                                  /ngày
                                </span>
                              </div>
                              <p
                                className={`text-[11px] mt-1 tabular-nums truncate ${
                                  isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                                }`}
                              >
                                ~{Math.round(pkg.download_speed * 30)} GB / 30 ngày
                              </p>
                            </div>

                            <div className="text-right">
                              <div className="flex items-baseline justify-end gap-0.5">
                                <span
                                  className={`text-lg font-bold tabular-nums tracking-tight leading-none ${
                                    isHighlighted ? 'text-white' : 'text-[#0B1F3A]'
                                  }`}
                                >
                                  {formatVndPrice(pkg.monthly_price)}
                                </span>
                              </div>
                              <p
                                className={`text-[11px] mt-1 ${
                                  isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                                }`}
                              >
                                / tháng
                              </p>
                            </div>
                          </div>

                          <p
                            title={pkg.installation_fee}
                            className={`text-[11px] mt-2 truncate ${
                              isHighlighted ? 'text-sky-200/85' : 'text-slate-500'
                            }`}
                          >
                            {pkg.installation_fee}
                          </p>

                          {/* Compact Structured SIM Spec List */}
                          <dl className="mt-3 sm:mt-2.5 space-y-1.5 text-[13px] sm:text-xs leading-snug">
                            <div className="line-clamp-2" title={pkg.equipment}>
                              <dt
                                className={`inline font-semibold ${
                                  isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                                }`}
                              >
                                Loại SIM:{' '}
                              </dt>
                              <dd
                                className={`inline ${
                                  isHighlighted ? 'text-white/95' : 'text-slate-700'
                                }`}
                              >
                                {pkg.equipment}
                              </dd>
                            </div>

                            <div className="line-clamp-2" title={pkg.promotion}>
                              <dt
                                className={`inline font-semibold ${
                                  isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                                }`}
                              >
                                Ưu đãi:{' '}
                              </dt>
                              <dd
                                className={`inline ${
                                  isHighlighted ? 'text-white/95' : 'text-slate-700'
                                }`}
                              >
                                {pkg.promotion}
                              </dd>
                            </div>

                            <div className="line-clamp-2" title={pkg.target_customer}>
                              <dt
                                className={`inline font-semibold ${
                                  isHighlighted ? 'text-sky-200' : 'text-[#003B71]'
                                }`}
                              >
                                Phù hợp:{' '}
                              </dt>
                              <dd
                                className={`inline ${
                                  isHighlighted ? 'text-sky-100/90' : 'text-slate-600'
                                }`}
                              >
                                {pkg.target_customer}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        {/* SIM CTA Button */}
                        <div className="mt-4 pt-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectPackage(pkg, 'card')}
                            aria-label={`Đăng ký ${pkg.package_name}`}
                            className={`hover-btn w-full inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[42px] px-4 py-2.5 text-[15px] sm:text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                              isHighlighted
                                ? 'bg-[#00AEEF] hover:bg-sky-300 text-[#002850]'
                                : 'bg-[#0066B3] hover:bg-[#003B71] text-white'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-4 h-4" aria-hidden="true" />
                                <span>Đã chọn gói SIM này</span>
                              </>
                            ) : (
                              <span>Đăng ký SIM này</span>
                            )}
                          </button>
                        </div>
                      </article>
                    </ScrollReveal>
                  </div>
                );
              })}
            </HorizontalCardSlider>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
