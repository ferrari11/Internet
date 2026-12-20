import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal.tsx';

const FAQ_ITEMS = [
  {
    question: 'Lắp đặt Internet cáp quang cần giấy tờ gì?',
    answer:
      'Đối với khách hàng cá nhân / hộ gia đình: cần Căn cước công dân (CCCD) gắn chip bản gốc hoặc ảnh chụp rõ nét để làm hợp đồng điện tử. Đối với doanh nghiệp / hộ kinh doanh: cần Giấy phép đăng ký kinh doanh và CCCD người đại diện (hoặc giấy ủy quyền).',
  },
  {
    question: 'Thời gian lắp đặt mất bao lâu?',
    answer:
      'Sau khi nhân viên tư vấn xác nhận thông tin và kiểm tra hạ tầng cáp quang khả dụng tại địa chỉ của bạn, kỹ thuật viên sẽ liên hệ hẹn lịch triển khai sớm nhất theo khung giờ thuận tiện và điều kiện kỹ thuật thực tế tại khu vực.',
  },
  {
    question: 'Hiện có những gói cước Internet VNPT nào?',
    answer:
      'VNPT cung cấp nhiều nhóm gói cước linh hoạt cho cá nhân, sinh viên, hộ gia đình (kèm tùy chọn mở rộng Wi-Fi Mesh cho nhà nhiều tầng) cũng như gói băng thông lớn cho hộ kinh doanh và doanh nghiệp nhỏ. Bạn có thể xem bảng gói cước phía trên hoặc để lại thông tin để nhân viên tư vấn bảng giá mới nhất tại khu vực.',
  },
  {
    question: 'Phí lắp đặt và hòa mạng bao nhiêu?',
    answer:
      'Phí hòa mạng / lắp đặt áp dụng theo quy định hiện hành của VNPT tại từng tỉnh, thành phố và chương trình ưu đãi theo kỳ đóng cước. Nhân viên tư vấn sẽ báo rõ toàn bộ chi phí trước khi bạn xác nhận đăng ký.',
  },
  {
    question: 'Trong quá trình sử dụng có thể thay đổi gói cước không?',
    answer:
      'Có. Khách hàng có thể yêu cầu nâng cấp hoặc điều chỉnh gói cước khi nhu cầu sử dụng thay đổi thông qua tổng đài chăm sóc khách hàng, ứng dụng My VNPT hoặc điểm giao dịch VNPT gần nhất.',
  },
  {
    question: 'Thanh toán cước Internet VNPT như thế nào?',
    answer:
      'Bạn có thể thanh toán linh hoạt hàng tháng hoặc đóng trước theo chu kỳ 6 tháng / 12 tháng qua ứng dụng VNPT Money, Mobile Banking, ví điện tử, chuyển khoản ngân hàng hoặc tại các điểm giao dịch VNPT.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="cau-hoi-thuong-gap" className="py-12 sm:py-20 lg:py-24 bg-[#F5F9FC] border-t border-slate-200/80 scroll-mt-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="text-center mb-8 sm:mb-12">
            <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1.5 sm:mb-2">Giải đáp thắc mắc</p>
            <h2 className="text-[22px] sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#003B71]">
              Câu hỏi thường gặp
            </h2>
            <p className="mt-2.5 sm:mt-3 text-[15px] sm:text-base text-slate-600">
              Những thông tin quan trọng về thủ tục, chi phí và quy trình lắp đặt Internet cáp quang VNPT.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delayMs={80}>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.question}>
                <h3 className="m-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="group w-full min-h-[52px] py-4 sm:py-5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-4 text-left text-[15px] sm:text-lg font-semibold text-[#003B71] hover:text-[#0066B3] hover:bg-white/70 transition-colors duration-150 cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#0066B3] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : 'group-hover:translate-y-0.5'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    className="pb-5 pr-4 sm:pr-8 text-sm sm:text-base text-slate-600 leading-relaxed"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
