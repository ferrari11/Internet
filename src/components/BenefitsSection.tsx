import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';

interface BenefitsSectionProps {
  onExplorePackages: () => void;
  onRegisterClick: (sourceLabel: string) => void;
}

const SHOWCASE_CARDS = [
  {
    id: 'ecosystem',
    image: '/assets/aistudio/7bd045e06105da6b69103dcc319e36f0_97434b0e.jpg',
    alt: 'Hệ sinh thái thiết bị mạng VNPT gồm Router Wi-Fi, Wi-Fi Mesh, Modem quang và Camera kết nối đám mây',
    kicker: 'Hệ sinh thái thiết bị',
    title: 'Router, Wi-Fi Mesh & Camera đồng bộ',
    description:
      'Kết hợp linh hoạt giữa Modem quang, bộ phát Wi-Fi Mesh và thiết bị thông minh trong cùng hệ thống mạng.',
    actionLabel: 'Xem gói cước kèm thiết bị mạng',
    actionText: 'Xem gói phù hợp',
    actionType: 'packages' as const,
  },
  {
    id: 'multi-device',
    image: '/assets/aistudio/12911174f8d8198391a54718915adf60_4b74f009.jpg',
    alt: 'Sơ đồ kết nối đồng thời nhiều thiết bị gồm laptop, điện thoại, máy tính bảng và Smart TV qua Wi-Fi trung tâm',
    kicker: 'Đa thiết bị đồng thời',
    title: 'Kết nối mượt mà cho cả gia đình',
    description:
      'Đáp ứng đồng thời điện thoại, laptop, máy tính bảng và Smart TV tại phòng khách, phòng ngủ và khu vực làm việc.',
    actionLabel: 'Đăng ký tư vấn gói đa thiết bị',
    actionText: 'Nhận tư vấn ngay',
    actionType: 'register' as const,
  },
  {
    id: 'wifi6-mesh',
    image: '/src/assets/images/vnpt_router_wifi6_1797431644278.jpg',
    alt: 'Thiết bị Modem Wi-Fi 6 và Wi-Fi Mesh phủ sóng rộng trong không gian sống hiện đại',
    kicker: 'Phủ sóng toàn diện',
    title: 'Thiết bị Wi-Fi 6 & mở rộng vùng phủ',
    description:
      'Tư vấn thiết bị phù hợp diện tích căn hộ, nhà phố nhiều tầng hoặc cửa hàng kinh doanh.',
    actionLabel: 'Xem gói cước kèm Wi-Fi Mesh',
    actionText: 'Xem gói phù hợp',
    actionType: 'packages' as const,
  },
  {
    id: 'work-study',
    image: '/src/assets/images/vnpt_family_work_stream_1797431645452.jpg',
    alt: 'Làm việc từ xa và họp trực tuyến mượt mà trên đường truyền Internet cáp quang VNPT',
    kicker: 'Học tập & Làm việc',
    title: 'Ổn định cho họp online & giải trí',
    description:
      'Đường truyền ổn định phục vụ họp video, học trực tuyến và giải trí độ nét cao mỗi ngày.',
    actionLabel: 'Đăng ký tư vấn gói làm việc tại nhà',
    actionText: 'Nhận tư vấn ngay',
    actionType: 'register' as const,
  },
];

const BENEFITS = [
  {
    number: '01',
    title: 'Internet cáp quang',
    description:
      'Đường truyền quang trực tiếp đến điểm lắp đặt giúp duy trì kết nối ổn định trong quá trình sử dụng hàng ngày.',
  },
  {
    number: '02',
    title: 'Tốc độ truy cập nhanh',
    description:
      'Đáp ứng nhu cầu tải tài liệu, truyền tải dữ liệu và truy cập dịch vụ số mượt mà theo từng gói cước lựa chọn.',
  },
  {
    number: '03',
    title: 'Kết nối nhiều thiết bị',
    description:
      'Hỗ trợ đồng thời điện thoại, laptop, TV thông minh và camera trong cùng không gian gia đình hoặc cửa hàng.',
  },
  {
    number: '04',
    title: 'Giải trí và làm việc trực tuyến',
    description:
      'Phù hợp cho họp video, học online, làm việc từ xa và các nhu cầu giải trí đa phương tiện mỗi ngày.',
  },
  {
    number: '05',
    title: 'Hỗ trợ kỹ thuật',
    description:
      'Đội ngũ tư vấn và kỹ thuật VNPT tại địa bàn tiếp nhận yêu cầu, kiểm tra hạ tầng và hỗ trợ trong quá trình sử dụng.',
  },
  {
    number: '06',
    title: 'Nhiều gói cước lựa chọn',
    description:
      'Linh hoạt từ cá nhân, sinh viên, hộ gia đình nhiều tầng đến hộ kinh doanh và doanh nghiệp nhỏ.',
  },
];

export function BenefitsSection({ onExplorePackages, onRegisterClick }: BenefitsSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section id="gioi-thieu" className="py-8 sm:py-10 lg:py-10 bg-white scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-7">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-medium text-[#0066B3] mb-1">Lợi ích dịch vụ</p>
              <h2 className="text-2xl sm:text-3xl lg:text-[30px] font-bold tracking-tight text-[#003B71] leading-tight">
                Giải pháp kết nối cáp quang trọn vẹn cho mọi không gian
              </h2>
            </div>
            <button
              type="button"
              onClick={onExplorePackages}
              className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#003B71] border border-slate-300 hover:border-[#0066B3] hover:text-[#0066B3] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Khám phá bảng gói cước</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </ScrollReveal>

        {/* 4-Column Photographic Showcase Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-12">
          {SHOWCASE_CARDS.map((card, idx) => (
            <ScrollReveal key={card.id} delayMs={idx * 95} className="h-full">
              <article
                className="h-full group bg-[#F7FAFC] rounded-xl overflow-hidden border border-slate-200/90 hover:border-[#0066B3]/45 transition-colors flex flex-col"
              >
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#E6F1FA]">
                {!failedImages[card.id] ? (
                  <img
                    src={card.image}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [card.id]: true,
                      }))
                    }
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center px-4 text-center text-[#0066B3] text-xs font-semibold">
                    {card.title}
                  </div>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#0066B3] mb-1">{card.kicker}</p>
                  <h3 className="text-[15px] font-semibold text-[#003B71] leading-snug">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">{card.description}</p>
                </div>

                <div className="pt-2.5 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() =>
                      card.actionType === 'packages'
                        ? onExplorePackages()
                        : onRegisterClick(`showcase_${card.id}`)
                    }
                    aria-label={card.actionLabel}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0066B3] hover:text-[#003B71] transition-colors cursor-pointer"
                  >
                    <span>{card.actionText}</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
              </article>
            </ScrollReveal>
          ))}
        </div>

        {/* 6 Core Service Benefits: clean editorial hairline grid without decorative icon boxes */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
          {BENEFITS.map((item, idx) => (
            <ScrollReveal key={item.number} delayMs={(idx % 3) * 70}>
              <div className="pt-5 border-t border-slate-200">
                <p className="text-xs font-semibold text-[#0066B3] tabular-nums">{item.number}</p>
                <h3 className="mt-2 text-base font-semibold text-[#003B71]">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
