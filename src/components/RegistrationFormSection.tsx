import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PhoneCall,
  ShieldCheck,
  Send,
  X,
} from 'lucide-react';
import type { LeadFormInput, LeadSubmissionResponse, PackageItem } from '../types/vnpt.ts';
import { CUSTOMER_TYPES, VIETNAM_PROVINCES } from '../lib/provinces.ts';
import { formatVndPrice, validateLeadInput } from '../lib/validation.ts';
import { getAttributionParams, trackConversionEvent } from '../lib/analytics.ts';
import { ScrollReveal } from './ScrollReveal.tsx';

interface RegistrationFormSectionProps {
  packages: PackageItem[];
  selectedPackageCode: string;
  suggestedCustomerType?: string;
  hotline: string;
  onPackageChange: (code: string) => void;
  onOpenPrivacy: () => void;
}

const IT_SERVICE_OPTIONS: Array<{ code: string; label: string }> = [
  { code: 'CNTT_VNPT_INVOICE', label: 'Hóa đơn điện tử VNPT Invoice (Tư vấn báo giá)' },
  { code: 'CNTT_VNPT_CA', label: 'Chữ ký số VNPT-CA / SmartCA (Tư vấn báo giá)' },
  { code: 'CNTT_COMBO_DN', label: 'Combo Doanh nghiệp: Fiber + Hóa đơn điện tử + Chữ ký số' },
  { code: 'CNTT_COMBO_HKD', label: 'Combo Hộ kinh doanh: Hóa đơn điện tử + SmartCA' },
];

const DRAFT_STORAGE_KEY = 'vnpt_fiber_lead_draft_v1';

function createIdempotencyKey(): string {
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function RegistrationFormSection({
  packages,
  selectedPackageCode,
  suggestedCustomerType,
  hotline,
  onPackageChange,
  onOpenPrivacy,
}: RegistrationFormSectionProps) {
  const [formData, setFormData] = useState<LeadFormInput>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<LeadFormInput>;
        return {
          full_name: parsed.full_name ?? '',
          phone: parsed.phone ?? '',
          province: parsed.province ?? '',
          ward: parsed.ward ?? '',
          installation_address: parsed.installation_address ?? '',
          package_code: selectedPackageCode || parsed.package_code || '',
          customer_type: parsed.customer_type ?? CUSTOMER_TYPES[0],
          note: parsed.note ?? '',
          consent: Boolean(parsed.consent),
          honeypot: '',
        };
      }
    } catch {
      // Ignore storage access errors
    }
    return {
      full_name: '',
      phone: '',
      province: '',
      ward: '',
      installation_address: '',
      package_code: selectedPackageCode || '',
      customer_type: CUSTOMER_TYPES[0],
      note: '',
      consent: false,
      honeypot: '',
    };
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<LeadSubmissionResponse | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const hasTrackedStart = useRef(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const inFlightRef = useRef(false);

  // Auto-fill package when user clicks a Pricing Card or Table CTA
  useEffect(() => {
    if (selectedPackageCode) {
      setFormData((prev) => ({
        ...prev,
        package_code: selectedPackageCode,
        ...(suggestedCustomerType ? { customer_type: suggestedCustomerType } : {}),
      }));
      setFieldErrors((prev) => {
        if (!prev.package_code) return prev;
        const next = { ...prev };
        delete next.package_code;
        return next;
      });
    }
  }, [selectedPackageCode, suggestedCustomerType]);

  // Persist draft in sessionStorage only when user has typed info
  useEffect(() => {
    try {
      const hasTypedContent = Boolean(
        formData.full_name.trim() ||
          formData.phone.trim() ||
          formData.ward.trim() ||
          formData.installation_address.trim() ||
          formData.note.trim(),
      );
      if (!hasTypedContent) {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      const { honeypot: _h, ...safeDraft } = formData;
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(safeDraft));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData]);

  // Auto-hide the inline success banner after 8 seconds
  useEffect(() => {
    if (!successResult) return;
    const timer = window.setTimeout(() => {
      setSuccessResult(null);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [successResult]);

  const markFormStarted = () => {
    if (!hasTrackedStart.current) {
      hasTrackedStart.current = true;
      trackConversionEvent('form_start', { package_code: formData.package_code });
    }
  };

  const updateField = <K extends keyof LeadFormInput>(field: K, value: LeadFormInput[K]) => {
    markFormStarted();
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === 'package_code' && typeof value === 'string') {
      onPackageChange(value);
    }
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) {
      setSubmitError(null);
    }
    if (successResult) {
      setSuccessResult(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || isSubmitting) return;

    const validation = validateLeadInput(formData);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSubmitError('Vui lòng hoàn thiện các trường thông tin còn thiếu hoặc chưa hợp lệ.');
      trackConversionEvent('form_error', {
        reason: 'client_validation',
        fields: Object.keys(validation.errors),
      });
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    const attribution = getAttributionParams();
    trackConversionEvent('form_submit', {
      package_code: formData.package_code,
      province: formData.province,
      customer_type: formData.customer_type,
    });

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          source: attribution.source,
          campaign: attribution.campaign,
          idempotency_key: idempotencyKeyRef.current,
        }),
      });

      const data = (await response.json()) as LeadSubmissionResponse;

      if (!response.ok || !data.success) {
        if (data.errors) {
          setFieldErrors(data.errors);
        }
        setSubmitError(
          data.message ||
            'Không thể gửi đăng ký lúc này. Thông tin bạn nhập vẫn được giữ nguyên, vui lòng thử lại.',
        );
        trackConversionEvent('form_error', {
          reason: 'server_error',
          status: response.status,
        });
        return;
      }

      setSuccessResult(data);
      trackConversionEvent('form_success', {
        lead_id: data.lead_id,
        package_code: formData.package_code,
        duplicate: Boolean(data.duplicate),
      });

      // Immediately return to a clean registration form ready for a new submission
      idempotencyKeyRef.current = createIdempotencyKey();
      hasTrackedStart.current = false;
      setFormData({
        full_name: '',
        phone: '',
        province: '',
        ward: '',
        installation_address: '',
        package_code: selectedPackageCode || packages[0]?.package_code || '',
        customer_type: CUSTOMER_TYPES[0],
        note: '',
        consent: false,
        honeypot: '',
      });

      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }

      // Return viewport smoothly to the top of the registration form
      requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch {
      setSubmitError(
        'Mất kết nối tạm thời khi gửi thông tin. Toàn bộ dữ liệu bạn đã điền vẫn được giữ nguyên — hãy nhấn gửi lại hoặc gọi trực tiếp Hotline.',
      );
      trackConversionEvent('form_error', { reason: 'network_error' });
    } finally {
      setIsSubmitting(false);
      inFlightRef.current = false;
    }
  };

  const selectedPkgObj = packages.find((p) => p.package_code === formData.package_code);
  const telHref = `tel:${hotline.replace(/\s+/g, '')}`;

  return (
    <section id="dang-ky" ref={sectionRef} className="py-10 sm:py-11 lg:py-10 bg-white scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Column: Consultation Assurance & Selected Package Summary */}
          <ScrollReveal className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="text-[13px] sm:text-sm font-medium text-[#0066B3] mb-1">
                Đăng ký lắp đặt trực tuyến
              </p>
              <h2 className="text-[22px] sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#003B71] leading-snug">
                Nhận tư vấn gói cước &amp; kiểm tra hạ tầng miễn phí
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed sm:leading-snug">
                Để lại thông tin bên cạnh, nhân viên tư vấn sẽ gọi lại xác nhận gói cước phù hợp
                và ưu đãi đang áp dụng tại khu vực của bạn.
              </p>

              {/* Visual Home Wi-Fi Coverage Illustration */}
              <div className="mt-3.5 rounded-xl overflow-hidden bg-[#F7FAFC] border border-slate-200">
                <div className="h-[156px] sm:h-[168px] w-full overflow-hidden bg-[#E6F1FA]">
                  <img
                    src="/assets/aistudio/12911174f8d8198391a54718915adf60_4b74f009.jpg"
                    alt="Kết nối Wi-Fi VNPT đồng thời cho laptop, điện thoại, máy tính bảng và Smart TV trong gia đình"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-4 py-2.5 text-xs text-slate-600 leading-snug">
                  <strong className="font-semibold text-[#003B71]">Khảo sát &amp; tư vấn lắp đặt:</strong>{' '}
                  Gợi ý vị trí đặt Router và mở rộng Wi-Fi Mesh phù hợp cho từng phòng.
                </div>
              </div>

              {/* Selected Package Preview Card */}
              {selectedPkgObj && (
                <div className="mt-3 rounded-xl bg-[#F7FAFC] border border-slate-200 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#0066B3]">Gói cước bạn đang chọn</p>
                      <h3 className="text-sm font-bold text-[#003B71] truncate">
                        {selectedPkgObj.package_name}
                      </h3>
                    </div>
                    <span className="text-sm font-bold text-[#0066B3] tabular-nums whitespace-nowrap shrink-0">
                      {formatVndPrice(selectedPkgObj.monthly_price)}/tháng
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 truncate" title={selectedPkgObj.equipment}>
                    {selectedPkgObj.segment === 'SIM'
                      ? `Data ${selectedPkgObj.download_speed} GB/ngày`
                      : selectedPkgObj.download_speed >= 1000
                        ? `Tốc độ ${selectedPkgObj.download_speed / 1000} Gbps`
                        : `Tốc độ ${selectedPkgObj.download_speed} Mbps`}{' '}
                    · {selectedPkgObj.equipment}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-3">
              {/* Direct Hotline Box */}
              <div className="rounded-xl bg-[#003B71] text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-sky-200">
                    Hỗ trợ tư vấn nhanh qua điện thoại
                  </p>
                  <a
                    href={telHref}
                    className="mt-0.5 inline-flex items-center gap-2 text-xl font-bold text-white hover:text-[#7DD3FC] transition-colors tabular-nums"
                  >
                    <PhoneCall className="w-4 h-4 text-[#00AEEF]" aria-hidden="true" />
                    <span>{hotline}</span>
                  </a>
                </div>
                <p className="text-[11px] text-sky-100/85 leading-snug sm:text-right max-w-[190px]">
                  Tư vấn miễn phí · Kiểm tra hạ tầng theo địa chỉ cụ thể.
                </p>
              </div>

              <div className="mt-2.5 flex items-start gap-2 text-[11px] text-slate-500 leading-snug">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0066B3] shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Thông tin của bạn được bảo mật và chỉ sử dụng để nhân viên tư vấn liên hệ xác nhận
                  nhu cầu lắp đặt Internet VNPT.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Right Column: Registration Form */}
          <ScrollReveal delayMs={90} className="lg:col-span-7 flex">
            <div className="w-full bg-[#F7FAFC] rounded-xl border border-slate-200 p-4 sm:p-6 flex flex-col justify-center">
              <form onSubmit={handleSubmit} noValidate aria-label="Form đăng ký lắp đặt Internet VNPT">
                <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-[#003B71]">Thông tin đăng ký lắp đặt</h3>
                  <p className="text-xs text-slate-500">
                    Các trường có dấu <span className="text-red-600 font-semibold">*</span> là bắt
                    buộc.
                  </p>
                </div>

                {/* Hidden honeypot anti-spam field */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="vnpt-company-website">Website</label>
                  <input
                    id="vnpt-company-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={formData.honeypot || ''}
                    onChange={(e) => setFormData((prev) => ({ ...prev, honeypot: e.target.value }))}
                  />
                </div>

                {successResult && (
                  <div
                    role="status"
                    aria-live="polite"
                    data-testid="lead-success-panel"
                    className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start justify-between gap-2.5 text-xs sm:text-sm text-emerald-900"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 leading-snug">
                        <p className="font-semibold text-emerald-900">
                          {successResult.duplicate
                            ? 'Thông tin đăng ký đã được ghi nhận.'
                            : 'Gửi yêu cầu tư vấn thành công!'}{' '}
                          {successResult.lead_id && (
                            <span
                              data-testid="generated-lead-id"
                              className="font-semibold tabular-nums text-xs text-emerald-700"
                            >
                              (Mã: {successResult.lead_id})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-emerald-800/90 mt-0.5">
                          Nhân viên tư vấn sẽ sớm liên hệ xác nhận. Bạn có thể tiếp tục đăng ký thêm bên dưới.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSuccessResult(null)}
                      aria-label="Đóng thông báo thành công"
                      className="p-1 text-emerald-700/70 hover:text-emerald-900 rounded cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="mb-3 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 flex items-start gap-2 text-xs sm:text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Họ và tên */}
                    <div>
                      <label
                        htmlFor="lead-full-name"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Họ và tên <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="lead-full-name"
                        name="full_name"
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="Ví dụ: Nguyễn Văn An"
                        value={formData.full_name}
                        onChange={(e) => updateField('full_name', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.full_name)}
                        aria-describedby={fieldErrors.full_name ? 'err-full-name' : undefined}
                        className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white placeholder:text-slate-400 transition-colors ${
                          fieldErrors.full_name
                            ? 'border-red-500 bg-red-50/40'
                            : 'border-slate-300 focus:border-[#0066B3]'
                        }`}
                      />
                      {fieldErrors.full_name && (
                        <p id="err-full-name" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.full_name}
                        </p>
                      )}
                    </div>

                    {/* Số điện thoại */}
                    <div>
                      <label
                        htmlFor="lead-phone"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Số điện thoại <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="lead-phone"
                        name="phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="Ví dụ: 0912 345 678"
                        value={formData.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.phone)}
                        aria-describedby={fieldErrors.phone ? 'err-phone' : undefined}
                        className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white placeholder:text-slate-400 tabular-nums transition-colors ${
                          fieldErrors.phone
                            ? 'border-red-500 bg-red-50/40'
                            : 'border-slate-300 focus:border-[#0066B3]'
                        }`}
                      />
                      {fieldErrors.phone && (
                        <p id="err-phone" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    {/* Tỉnh/Thành phố */}
                    <div>
                      <label
                        htmlFor="lead-province"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Tỉnh/Thành phố <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="lead-province"
                        name="province"
                        required
                        value={formData.province}
                        onChange={(e) => updateField('province', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.province)}
                        aria-describedby={fieldErrors.province ? 'err-province' : undefined}
                        className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white transition-colors ${
                          fieldErrors.province
                            ? 'border-red-500 bg-red-50/40'
                            : 'border-slate-300 focus:border-[#0066B3]'
                        }`}
                      >
                        <option value="">-- Chọn Tỉnh/Thành phố --</option>
                        {VIETNAM_PROVINCES.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.province && (
                        <p id="err-province" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.province}
                        </p>
                      )}
                    </div>

                    {/* Phường/Xã */}
                    <div>
                      <label
                        htmlFor="lead-ward"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Phường/Xã / Quận/Huyện
                      </label>
                      <input
                        id="lead-ward"
                        name="ward"
                        type="text"
                        placeholder="Ví dụ: Phường Bến Nghé, Quận 1"
                        value={formData.ward}
                        onChange={(e) => updateField('ward', e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-300 focus:border-[#0066B3] px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white placeholder:text-slate-400 transition-colors"
                      />
                    </div>

                    {/* Địa chỉ lắp đặt chi tiết */}
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="lead-address"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Địa chỉ lắp đặt chi tiết <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="lead-address"
                        name="installation_address"
                        type="text"
                        required
                        autoComplete="street-address"
                        placeholder="Số nhà, tên đường, tòa nhà / chung cư (nếu có)"
                        value={formData.installation_address}
                        onChange={(e) => updateField('installation_address', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.installation_address)}
                        aria-describedby={fieldErrors.installation_address ? 'err-address' : undefined}
                        className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white placeholder:text-slate-400 transition-colors ${
                          fieldErrors.installation_address
                            ? 'border-red-500 bg-red-50/40'
                            : 'border-slate-300 focus:border-[#0066B3]'
                        }`}
                      />
                      {fieldErrors.installation_address && (
                        <p id="err-address" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.installation_address}
                        </p>
                      )}
                    </div>

                    {/* Gói cước quan tâm */}
                    <div>
                      <label
                        htmlFor="lead-package"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Gói cước quan tâm <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="lead-package"
                        name="package_code"
                        required
                        value={formData.package_code}
                        onChange={(e) => updateField('package_code', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.package_code)}
                        aria-describedby={fieldErrors.package_code ? 'err-package' : undefined}
                        className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white transition-colors ${
                          fieldErrors.package_code
                            ? 'border-red-500 bg-red-50/40'
                            : 'border-slate-300 focus:border-[#0066B3]'
                        }`}
                      >
                        <option value="">-- Chọn gói cước / dịch vụ --</option>
                        <optgroup label="Internet cáp quang &amp; SIM VinaPhone">
                          {packages.map((pkg) => (
                            <option key={pkg.package_code} value={pkg.package_code}>
                              {pkg.package_name} (
                              {pkg.segment === 'SIM'
                                ? `${pkg.download_speed} GB/ngày`
                                : pkg.download_speed >= 1000
                                  ? `${pkg.download_speed / 1000} Gbps`
                                  : `${pkg.download_speed} Mbps`}{' '}
                              - {formatVndPrice(pkg.monthly_price)}/tháng)
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Dịch vụ CNTT (Doanh nghiệp &amp; Hộ kinh doanh)">
                          {IT_SERVICE_OPTIONS.map((item) => (
                            <option key={item.code} value={item.code}>
                              {item.label}
                            </option>
                          ))}
                        </optgroup>
                        <option value="TU_VAN_THEM">Chưa rõ – Nhờ nhân viên tư vấn gói phù hợp</option>
                      </select>
                      {fieldErrors.package_code && (
                        <p id="err-package" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.package_code}
                        </p>
                      )}
                    </div>

                    {/* Loại khách hàng */}
                    <div>
                      <label
                        htmlFor="lead-customer-type"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Loại khách hàng
                      </label>
                      <select
                        id="lead-customer-type"
                        name="customer_type"
                        value={formData.customer_type}
                        onChange={(e) => updateField('customer_type', e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-300 focus:border-[#0066B3] px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white transition-colors"
                      >
                        {CUSTOMER_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Ghi chú */}
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="lead-note"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                      >
                        Ghi chú thêm (không bắt buộc)
                      </label>
                      <textarea
                        id="lead-note"
                        name="note"
                        rows={2}
                        placeholder="Ví dụ: Khung giờ thuận tiện nghe máy, nhà có 3 tầng cần tư vấn thêm Wi-Fi Mesh..."
                        value={formData.note}
                        onChange={(e) => updateField('note', e.target.value)}
                        className="w-full rounded-lg border border-slate-300 focus:border-[#0066B3] px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-[#0B1F3A] bg-white placeholder:text-slate-400 transition-colors"
                      />
                    </div>

                    {/* Đồng ý chính sách xử lý dữ liệu cá nhân */}
                    <div className="sm:col-span-2 pt-0.5">
                      <label className="flex items-start gap-2.5 py-1 cursor-pointer">
                        <input
                          id="lead-consent"
                          name="consent"
                          type="checkbox"
                          checked={formData.consent}
                          onChange={(e) => updateField('consent', e.target.checked)}
                          aria-invalid={Boolean(fieldErrors.consent)}
                          aria-describedby={fieldErrors.consent ? 'err-consent' : undefined}
                          className="mt-0.5 h-5 w-5 sm:h-4 sm:w-4 shrink-0 rounded border-slate-300 text-[#0066B3] focus:ring-[#0066B3]"
                        />
                        <span className="text-[13px] sm:text-xs text-slate-600 leading-relaxed sm:leading-snug">
                          Tôi đồng ý cho phép thu thập và xử lý dữ liệu cá nhân (họ tên, số điện
                          thoại, địa chỉ lắp đặt) nhằm mục đích tư vấn và triển khai dịch vụ Internet
                          VNPT theo{' '}
                          <button
                            type="button"
                            onClick={onOpenPrivacy}
                            className="text-[#0066B3] font-semibold underline underline-offset-2 hover:text-[#003B71] cursor-pointer"
                          >
                            Chính sách bảo mật dữ liệu cá nhân
                          </button>
                          . <span className="text-red-600 font-semibold">*</span>
                        </span>
                      </label>
                      {fieldErrors.consent && (
                        <p id="err-consent" className="mt-1 text-xs text-red-600 font-medium">
                          {fieldErrors.consent}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="hover-btn w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-[15px] sm:text-sm font-semibold text-white bg-[#0066B3] hover:bg-[#003B71] disabled:bg-[#0066B3]/60 rounded-lg cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Đang gửi thông tin...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" aria-hidden="true" />
                          <span>Gửi yêu cầu tư vấn miễn phí</span>
                        </>
                      )}
                    </button>
                  </div>
              </form>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
