import { ArrowRight } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';

const SHOWCASE_BANNER_IMAGE = '/assets/aistudio/image_a7cca933.png';

interface WhyVnptAndProcessSectionProps {
  onRegisterClick: (sourceLabel: string) => void;
}

const INSTALL_STEPS = [
  {
    step: '01',
    title: 'Khách hàng đăng ký',
    detail: 'Điền thông tin liên hệ, địa chỉ lắp đặt và gói cước quan tâm ngay trên biểu mẫu.',
  },
  {
    step: '02',
    title: 'Nhân viên liên hệ tư vấn',
    detail: 'Nhân viên kinh doanh gọi lại xác nhận nhu cầu sử dụng và chính sách ưu đãi hiện hành.',
  },
  {
    step: '03',
    title: 'Kiểm tra hạ tầng khu vực',
    detail: 'Xác minh điều kiện hạ tầng cáp quang và cổng kết nối tại địa chỉ lắp đặt của bạn.',
  },
  {
    step: '04',
    title: 'Xác nhận gói cước',
    detail: 'Thống nhất gói cước, thiết bị đi kèm, chi phí áp dụng và lịch hẹn lắp đặt thuận tiện.',
  },
  {
    step: '05',
    title: 'Triển khai lắp đặt',
    detail: 'Kỹ thuật viên đến lắp đặt, cấu hình thiết bị Wi-Fi và bàn giao kết nối để bạn sử dụng.',
  },
];

export function WhyVnptAndProcessSection({ onRegisterClick }: WhyVnptAndProcessSectionProps) {
  return (
    <>
      {/* SECTION 06: VNPT CONNECTED HOME ECOSYSTEM SHOWCASE */}
      <section
        id="uu-dai"
        aria-label="Hệ sinh thái thiết bị kết nối Internet VNPT"
        className="py-16 sm:py-20 lg:py-24 bg-white border-t border-b border-slate-200/80 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Large rounded visual on left + calm editorial copy on right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <ScrollReveal className="lg:col-span-7">
              <div className="rounded-xl overflow-hidden bg-[#0B1F3A] border border-slate-200/80 aspect-[16/10]">
                <img
                  src={SHOWCASE_BANNER_IMAGE}
                  alt="Hệ thống Wi-Fi cáp quang VNPT kết nối đồng thời Smart TV 8K, laptop họp trực tuyến, điện thoại, loa thông minh và camera trong phòng khách hiện đại"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center scale-[1.01] block"
                />
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={90} className="lg:col-span-5 lg:pl-4">
              <p className="text-sm font-medium text-[#0066B3]">
                Hệ sinh thái thiết bị VNPT
              </p>
              <h2 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#003B71] leading-snug text-balance">
                Kết nối ổn định cho mọi không gian sống
              </h2>
              <p className="mt-3.5 text-sm sm:text-base text-slate-600 leading-relaxed max-w-md">
                Hệ sinh thái thiết bị Internet cáp quang VNPT đồng bộ, mang lại vùng phủ sóng Wi-Fi
                ổn định, gọn gàng và tối ưu cho mọi không gian sống hiện đại.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onRegisterClick('ecosystem_showcase_cta')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Nhận tư vấn thiết bị phù hợp</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* SECTION 07: 5-STEP INSTALLATION PROCESS */}
      <section id="quy-trinh" className="py-16 sm:py-20 lg:py-24 bg-[#F5F9FC] border-b border-slate-200/80 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-12">
            <ScrollReveal className="lg:col-span-7">
              <p className="text-sm font-medium text-[#0066B3] mb-2">Quy trình lắp đặt</p>
              <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#003B71] leading-snug">
                5 bước đăng ký và triển khai Internet cáp quang rõ ràng
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Từ lúc tiếp nhận thông tin đến khi kỹ thuật viên hoàn tất cấu hình Modem, Wi-Fi
                Mesh và bàn giao kết nối, mọi bước đều minh bạch và thuận tiện cho khách hàng.
              </p>
            </ScrollReveal>
            <ScrollReveal delayMs={80} className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                <img
                  src="/assets/aistudio/7bd045e06105da6b69103dcc319e36f0_97434b0e.jpg"
                  alt="Trọn bộ thiết bị mạng Modem quang, Router Wi-Fi, Wi-Fi Mesh và Camera hỗ trợ triển khai lắp đặt"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[16/9] object-cover"
                />
              </div>
            </ScrollReveal>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {INSTALL_STEPS.map((item, idx) => (
              <li key={item.step} className="h-full">
                <ScrollReveal delayMs={idx * 90} className="h-full">
                  <div className="h-full bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col">
                    <span className="text-xs font-semibold text-[#0066B3] tabular-nums">
                      Bước {item.step}
                    </span>
                    <h3 className="mt-2.5 text-base font-semibold text-[#003B71] leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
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
