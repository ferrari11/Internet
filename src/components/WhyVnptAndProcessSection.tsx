import { ArrowRight } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';

const SHOWCASE_BANNER_IMAGE = '/assets/aistudio/image_a7cca933.png';

interface WhyVnptAndProcessSectionProps {
  onRegisterClick: (sourceLabel: string) => void;
}

const INSTALL_STEPS = [
  {
    step: '01',
    title: 'Gửi thông tin đăng ký',
    detail: 'Điền họ tên, số điện thoại, địa chỉ lắp đặt và gói cước quan tâm ngay trên biểu mẫu.',
  },
  {
    step: '02',
    title: 'Tư vấn gói cước phù hợp',
    detail: 'Nhân viên tư vấn gọi lại xác nhận nhu cầu, báo rõ giá cước và ưu đãi tại khu vực.',
  },
  {
    step: '03',
    title: 'Kiểm tra hạ tầng tại chỗ',
    detail: 'Xác minh khu vực lắp đặt đã có cáp quang khả dụng và phương án kéo dây gọn gàng.',
  },
  {
    step: '04',
    title: 'Chốt gói & hẹn lịch lắp',
    detail: 'Thống nhất thiết bị đi kèm, tổng chi phí cần đóng và khung giờ thuận tiện cho bạn.',
  },
  {
    step: '05',
    title: 'Lắp đặt và bàn giao',
    detail: 'Kỹ thuật viên đến lắp Modem, cấu hình Wi-Fi, đo kiểm tốc độ rồi bàn giao sử dụng.',
  },
];

export function WhyVnptAndProcessSection({ onRegisterClick }: WhyVnptAndProcessSectionProps) {
  return (
    <>
      {/* SECTION 06: VNPT CONNECTED HOME ECOSYSTEM SHOWCASE */}
      <section
        id="uu-dai"
        aria-label="Hệ sinh thái thiết bị kết nối Internet VNPT"
        className="py-12 sm:py-20 lg:py-24 bg-white border-t border-b border-slate-200/80 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Large rounded visual on left + calm editorial copy on right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
            <ScrollReveal className="lg:col-span-7">
              <div className="group rounded-xl overflow-hidden bg-[#0B1F3A] border border-slate-200/80 aspect-[16/10]">
                <img
                  src={SHOWCASE_BANNER_IMAGE}
                  alt="Hệ thống Wi-Fi cáp quang VNPT kết nối đồng thời Smart TV 8K, laptop họp trực tuyến, điện thoại, loa thông minh và camera trong phòng khách hiện đại"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center scale-[1.01] transition-transform duration-300 ease-out group-hover:scale-[1.04] block"
                />
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={90} className="lg:col-span-5 lg:pl-4">
              <p className="text-[13px] sm:text-sm font-medium text-[#0066B3]">
                Thiết bị &amp; vùng phủ Wi-Fi
              </p>
              <h2 className="mt-2 text-[22px] sm:text-3xl font-bold tracking-tight text-[#003B71] leading-snug text-balance">
                Phủ sóng đều cho nhà nhiều tầng và cửa hàng
              </h2>
              <p className="mt-3 text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-md">
                Kỹ thuật viên khảo sát thực tế mặt bằng để tư vấn vị trí đặt Modem, thêm bộ Wi-Fi
                Mesh 6 hoặc Camera trong nhà phù hợp, hạn chế góc khuất sóng ở phòng ngủ và tầng lầu.
              </p>
              <div className="mt-5 sm:mt-6">
                <button
                  type="button"
                  onClick={() => onRegisterClick('ecosystem_showcase_cta')}
                  className="group hover-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[42px] px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <span>Nhận tư vấn thiết bị phù hợp</span>
                  <ArrowRight className="w-4 h-4 hover-arrow" aria-hidden="true" />
                </button>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* SECTION 07: 5-STEP INSTALLATION PROCESS */}
      <section id="quy-trinh" className="py-12 sm:py-20 lg:py-24 bg-[#F5F9FC] border-b border-slate-200/80 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center mb-8 sm:mb-12">
            <ScrollReveal className="lg:col-span-7">
              <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1.5 sm:mb-2">Quy trình lắp đặt</p>
              <h2 className="text-[22px] sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#003B71] leading-snug">
                5 bước đăng ký và lắp đặt rõ ràng
              </h2>
              <p className="mt-2.5 sm:mt-3 text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Từ lúc gửi thông tin đến khi kỹ thuật viên hoàn tất cấu hình Modem, Wi-Fi Mesh và
                đo kiểm đường truyền, chi phí luôn được báo trước rõ ràng.
              </p>
            </ScrollReveal>
            <ScrollReveal delayMs={80} className="lg:col-span-5">
              <div className="group rounded-xl overflow-hidden border border-slate-200 bg-white">
                <img
                  src="/src/assets/images/vnpt_fiber_infrastructure_1797431645388.jpg"
                  alt="Hạ tầng cáp quang phục vụ triển khai lắp đặt Internet tận nơi"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/9] object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
            </ScrollReveal>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            {INSTALL_STEPS.map((item, idx) => (
              <li key={item.step} className="h-full">
                <ScrollReveal delayMs={idx * 90} className="h-full">
                  <div className="group hover-lift h-full bg-white rounded-xl border border-slate-200 hover:border-[#0066B3]/45 p-5 sm:p-6 flex flex-col">
                    <span className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      Bước {item.step}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-[#003B71] group-hover:text-[#0066B3] transition-colors duration-150 leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 sm:mt-2 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                </ScrollReveal>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
