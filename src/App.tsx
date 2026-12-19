import { useCallback, useEffect, useState } from 'react';
import type { PackageItem, SiteConfig } from './types/vnpt.ts';
import { trackConversionEvent } from './lib/analytics.ts';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { BenefitsSection } from './components/BenefitsSection.tsx';
import { PackagesSection } from './components/PackagesSection.tsx';
import { ItServicesSection, type ItServiceOptionCode } from './components/ItServicesSection.tsx';
import { WhyVnptAndProcessSection } from './components/WhyVnptAndProcessSection.tsx';
import { RegistrationFormSection } from './components/RegistrationFormSection.tsx';
import { FaqSection } from './components/FaqSection.tsx';
import { FinalCtaAndFooter } from './components/FinalCtaAndFooter.tsx';
import { LegalModal } from './components/LegalModal.tsx';
import { AdminPortalModal } from './components/AdminPortalModal.tsx';
import { SectionAutoAdvance } from './components/SectionAutoAdvance.tsx';
import { buildCleanPublicUrl, isPrivateAdminLocation } from './lib/adminRoute.ts';

const FALLBACK_CONFIG: SiteConfig = {
  website_name: 'VNPT Fiber Internet',
  hotline: '0944116667',
  business_email: 'cskh-internet@vnpt-partner.vn',
  default_lead_status: 'MOI_DANG_KY',
  partner_notice:
    'Kênh tiếp nhận thông tin tư vấn và hỗ trợ đăng ký lắp đặt dịch vụ Internet cáp quang VNPT, SIM VinaPhone và giải pháp CNTT doanh nghiệp trực tuyến.',
};

function readCurrentAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return isPrivateAdminLocation({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  });
}

export default function App() {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState<string | null>(null);
  const [config, setConfig] = useState<SiteConfig>(FALLBACK_CONFIG);
  const [selectedPackageCode, setSelectedPackageCode] = useState('');
  const [suggestedCustomerType, setSuggestedCustomerType] = useState<string>('');
  const [legalModalMode, setLegalModalMode] = useState<'privacy' | 'terms' | null>(null);
  const [adminOpen, setAdminOpen] = useState<boolean>(readCurrentAdminRoute);

  const loadPackages = useCallback(async () => {
    setPackagesLoading(true);
    setPackagesError(null);
    try {
      const res = await fetch('/api/packages');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = (await res.json()) as { packages: PackageItem[] };
      const list = Array.isArray(data.packages) ? data.packages : [];
      setPackages(list);
      setSelectedPackageCode((prev) => prev || list.find((p) => p.is_featured)?.package_code || list[0]?.package_code || '');
    } catch {
      setPackagesError('Không thể tải bảng gói cước lúc này. Vui lòng thử lại.');
    } finally {
      setPackagesLoading(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const data = (await res.json()) as SiteConfig;
        setConfig((prev) => ({ ...prev, ...data }));
      }
    } catch {
      // Retain safe fallback config
    }
  }, []);

  useEffect(() => {
    trackConversionEvent('page_view', { path: window.location.pathname });
    loadConfig();
    loadPackages();
  }, [loadConfig, loadPackages]);

  useEffect(() => {
    const syncAdminRoute = () => {
      setAdminOpen(readCurrentAdminRoute());
    };
    window.addEventListener('hashchange', syncAdminRoute);
    window.addEventListener('popstate', syncAdminRoute);
    return () => {
      window.removeEventListener('hashchange', syncAdminRoute);
      window.removeEventListener('popstate', syncAdminRoute);
    };
  }, []);

  const handleCloseAdmin = () => {
    setAdminOpen(false);
    if (typeof window !== 'undefined' && readCurrentAdminRoute()) {
      const cleanUrl = buildCleanPublicUrl({
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      });
      window.history.replaceState(null, '', cleanUrl);
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRegisterClick = (sourceLabel: string) => {
    trackConversionEvent('click_register', { cta_source: sourceLabel });
    scrollToSection('dang-ky');
  };

  const handleViewPackages = () => {
    trackConversionEvent('view_package', { action: 'scroll_to_packages' });
    scrollToSection('goi-cuoc');
  };

  const handleSelectPackage = (pkg: PackageItem, origin: 'card' | 'table') => {
    setSelectedPackageCode(pkg.package_code);
    trackConversionEvent('view_package', {
      package_code: pkg.package_code,
      package_name: pkg.package_name,
      origin,
    });
    trackConversionEvent('click_register', {
      cta_source: `package_${origin}`,
      package_code: pkg.package_code,
    });
    scrollToSection('dang-ky');
  };

  const handleSelectItService = (
    serviceCode: ItServiceOptionCode,
    customerType: 'Doanh nghiệp nhỏ' | 'Hộ kinh doanh',
  ) => {
    setSelectedPackageCode(serviceCode);
    setSuggestedCustomerType(customerType);
    trackConversionEvent('click_register', {
      cta_source: 'it_services_section',
      package_code: serviceCode,
    });
    scrollToSection('dang-ky');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F9FC] text-[#0B1F3A] overflow-x-clip">
      <SectionAutoAdvance disabled={adminOpen || legalModalMode !== null} />
      <Header hotline={config.hotline} onRegisterClick={handleRegisterClick} />

      <main className="flex-1">
        <HeroSection
          onRegisterClick={handleRegisterClick}
          onViewPackagesClick={handleViewPackages}
        />

        <BenefitsSection
          onExplorePackages={handleViewPackages}
          onRegisterClick={handleRegisterClick}
        />

        <PackagesSection
          packages={packages}
          loading={packagesLoading}
          error={packagesError}
          selectedPackageCode={selectedPackageCode}
          onSelectPackage={handleSelectPackage}
          onRetryLoad={loadPackages}
        />

        <ItServicesSection onSelectItService={handleSelectItService} />

        <WhyVnptAndProcessSection onRegisterClick={handleRegisterClick} />

        <RegistrationFormSection
          packages={packages}
          selectedPackageCode={selectedPackageCode}
          suggestedCustomerType={suggestedCustomerType}
          hotline={config.hotline}
          onPackageChange={setSelectedPackageCode}
          onOpenPrivacy={() => setLegalModalMode('privacy')}
        />

        <FaqSection />
      </main>

      <FinalCtaAndFooter
        config={config}
        onRegisterClick={handleRegisterClick}
        onOpenPrivacy={() => setLegalModalMode('privacy')}
        onOpenTerms={() => setLegalModalMode('terms')}
      />

      <LegalModal mode={legalModalMode} onClose={() => setLegalModalMode(null)} />

      {adminOpen && (
        <AdminPortalModal
          open={adminOpen}
          config={config}
          onClose={handleCloseAdmin}
          onPackagesUpdated={loadPackages}
          onConfigUpdated={loadConfig}
        />
      )}
    </div>
  );
}
