import { X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ mode, onClose }: LegalModalProps) {
  if (!mode) return null;

  const isPrivacy = mode === 'privacy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#002447]/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-200 p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <h2 id="legal-modal-title" className="text-xl font-bold text-[#003B71]">
            {isPrivacy
              ? 'Chính sách bảo mật & xử lý dữ liệu cá nhân'
              : 'Điều khoản sử dụng dịch vụ tư vấn trực tuyến'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-700 leading-relaxed">
          {isPrivacy ? (
            <>
              <p>
                <strong>1. Mục đích thu thập:</strong> Dữ liệu cá nhân bao gồm họ tên, số điện
                thoại, khu vực và địa chỉ lắp đặt chỉ được thu thập khi bạn chủ động điền và xác
                nhận đồng ý trên biểu mẫu đăng ký nhằm mục đích tư vấn gói cước, kiểm tra hạ tầng
                cáp quang và hỗ trợ ký kết hợp đồng Internet VNPT.
              </p>
              <p>
                <strong>2. Phạm vi lưu trữ &amp; phân quyền:</strong> Thông tin khách hàng được ghi
                nhận vào hệ thống quản lý nội bộ có phân quyền bảo mật riêng tư và chỉ nhân viên
                kinh doanh/kỹ thuật được phân công mới có thể tiếp cận để chăm sóc khách hàng.
              </p>
              <p>
                <strong>3. Cam kết bảo mật:</strong> Không công khai dữ liệu khách hàng ra bên ngoài,
                không mua bán hoặc chia sẻ cho bên thứ ba không liên quan đến quá trình triển khai
                dịch vụ.
              </p>
              <p>
                <strong>4. Quyền của khách hàng:</strong> Bạn có quyền yêu cầu tra cứu, chỉnh sửa
                hoặc xóa thông tin đăng ký bất kỳ lúc nào qua Hotline hoặc email hỗ trợ tại phần
                chân trang.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>1. Tư cách cung cấp thông tin:</strong> Trang web là kênh giới thiệu, tiếp
                nhận yêu cầu tư vấn và hỗ trợ đăng ký lắp đặt dịch vụ Internet cáp quang VNPT.
              </p>
              <p>
                <strong>2. Thông tin gói cước:</strong> Giá cước, tốc độ và chương trình khuyến mãi
                có thể điều chỉnh theo từng tỉnh/thành phố và chính sách hiện hành của VNPT. Nhân
                viên tư vấn sẽ xác nhận chi tiết trước khi ký kết hợp đồng.
              </p>
              <p>
                <strong>3. Điều kiện triển khai:</strong> Việc lắp đặt phụ thuộc vào kết quả khảo
                sát hạ tầng cáp quang thực tế tại địa chỉ khách hàng cung cấp.
              </p>
            </>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] rounded-lg cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
