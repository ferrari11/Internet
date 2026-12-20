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
    kicker: 'Thiết bị theo gói',
    title: 'Modem, Wi-Fi Mesh & Camera',
    description:
      'Kết hợp gọn giữa Modem quang, bộ phát Wi-Fi Mesh và Camera trong nhà tùy theo gói cước bạn chọn.',
    actionLabel: 'Xem gói cước kèm thiết bị mạng',
    actionText: 'Xem gói phù hợp',
    actionType: 'packages' as const,
  },
  {
    id: 'multi-device',
    image: '/assets/aistudio/12911174f8d8198391a54718915adf60_4b74f009.jpg',
    alt: 'Kết nối đồng thời điện thoại, laptop, máy tính bảng và Smart TV trong gia đình',
    kicker: 'Nhiều thiết bị cùng lúc',
    title: 'Kết nối mượt cho cả gia đình',
    description:
      'Dùng cùng lúc điện thoại, laptop, TV và camera tại phòng khách, phòng ngủ hay góc làm việc.',
    actionLabel: 'Đăng ký tư vấn gói đa thiết bị',
    actionText: 'Nhận tư vấn ngay',
    actionType: 'register' as const,
  },
  {
    id: 'wifi6-mesh',
    image: '/src/assets/images/vnpt_router_wifi6_1797431644278.jpg',
    alt: 'Thiết bị Modem Wi-Fi 6 và bộ phát Wi-Fi Mesh đặt trong phòng khách',
    kicker: 'Mở rộng vùng phủ',
    title: 'Wi-Fi 6 & Mesh cho nhà nhiều tầng',
    description:
      'Tư vấn số lượng bộ phát phù hợp diện tích căn hộ, nhà phố nhiều tầng hoặc cửa hàng kinh doanh.',
    actionLabel: 'Xem gói cước kèm Wi-Fi Mesh',
    actionText: 'Xem gói phù hợp',
    actionType: 'packages' as const,
  },
  {
    id: 'work-study',
    image: '/src/assets/images/vnpt_family_work_stream_1797431645452.jpg',
    alt: 'Họp video và làm việc trực tuyến tại nhà qua Internet cáp quang',
    kicker: 'Học tập & làm việc',
    title: 'Ổn định khi họp online & xem phim',
    description:
      'Đường truyền ổn định cho gọi video, học trực tuyến, làm việc từ xa và giải trí hàng ngày.',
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
    <section id="gioi-thieu" className="py-10 sm:py-11 lg:py-10 bg-white scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-7">
            <div className="max-w-2xl">
              <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1">Lợi ích dịch vụ</p>
              <h2 className="text-[22px] sm:text-3xl lg:text-[30px] font-bold tracking-tight text-[#003B71] leading-snug">
                Giải pháp Internet phù hợp cho mọi nhu cầu
              </h2>
            </div>
            <button
              type="button"
              onClick={onExplorePackages}
              className="group hover-btn self-start md:self-auto inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm font-semibold text-[#003B71] border border-slate-300 hover:border-[#0066B3] hover:text-[#0066B3] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Khám phá bảng gói cước</span>
              <ArrowRight className="w-4 h-4 hover-arrow" aria-hidden="true" />
            </button>
          </div>
        </ScrollReveal>

        {/* 4-Column Photographic Showcase Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-10 sm:mb-12">
          {SHOWCASE_CARDS.map((card, idx) => (
            <ScrollReveal key={card.id} delayMs={idx * 95} className="h-full">
              <article
                className="h-full group hover-lift bg-[#F7FAFC] rounded-xl overflow-hidden border border-slate-200/90 hover:border-[#0066B3]/45 flex flex-col"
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
                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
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
                  <h3 className="text-[16px] sm:text-[15px] font-semibold text-[#003B71] leading-snug">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm sm:text-[13px] text-slate-600 leading-relaxed">{card.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() =>
                      card.actionType === 'packages'
                        ? onExplorePackages()
                        : onRegisterClick(`showcase_${card.id}`)
                    }
                    aria-label={card.actionLabel}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[32px] text-sm font-semibold text-[#0066B3] hover:text-[#003B71] transition-colors cursor-pointer"
                  >
                    <span>{card.actionText}</span>
                    <ArrowRight
                      className="w-4 h-4 hover-arrow"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6 sm:gap-y-8">
          {BENEFITS.map((item, idx) => (
            <ScrollReveal key={item.number} delayMs={(idx % 3) * 70}>
              <div className="group pt-4 sm:pt-5 border-t border-slate-200 hover:border-[#0066B3]/50 transition-colors duration-200">
                <p className="text-xs font-semibold text-[#0066B3] tabular-nums">{item.number}</p>
                <h3 className="mt-1.5 sm:mt-2 text-base font-semibold text-[#003B71] group-hover:text-[#0066B3] transition-colors duration-150">{item.title}</h3>
                <p className="mt-1.5 sm:mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
