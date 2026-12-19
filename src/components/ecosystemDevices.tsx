import type { OrbitDeviceItem } from './DeviceOrbitCarousel.tsx';

export interface EcosystemDevice {
  id: string;
  name: string;
  caption: string;
  illustration: 'router' | 'mesh' | 'ont' | 'camera' | 'tvbox';
}

export const ECOSYSTEM_DEVICES: EcosystemDevice[] = [
  {
    id: 'router-wifi-6',
    name: 'Router Wi-Fi 6',
    caption: 'Trang bị theo gói',
    illustration: 'router',
  },
  {
    id: 'wifi-mesh',
    name: 'Wi-Fi Mesh VNPT',
    caption: 'Mở rộng vùng phủ',
    illustration: 'mesh',
  },
  {
    id: 'modem-ont',
    name: 'Modem Quang ONT',
    caption: 'Đường truyền quang',
    illustration: 'ont',
  },
  {
    id: 'smart-camera',
    name: 'Camera An Ninh',
    caption: 'Giám sát thông minh',
    illustration: 'camera',
  },
  {
    id: 'mytv-box',
    name: 'MyTV Smart Box',
    caption: 'Giải trí độ nét cao',
    illustration: 'tvbox',
  },
];

export function DeviceIllustration({
  type,
  compact = false,
}: {
  type: EcosystemDevice['illustration'];
  compact?: boolean;
}) {
  const sizeClass = compact ? 'w-24 h-20 sm:w-28 sm:h-22' : 'w-28 h-24 sm:w-32 sm:h-24';

  switch (type) {
    case 'router':
      return (
        <svg viewBox="0 0 140 110" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="routerBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B365D" />
              <stop offset="100%" stopColor="#0B1F3A" />
            </linearGradient>
            <linearGradient id="routerTop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2B4C7E" />
              <stop offset="100%" stopColor="#122847" />
            </linearGradient>
          </defs>
          <ellipse cx="70" cy="96" rx="46" ry="6" fill="#003B71" fillOpacity="0.12" />
          <rect x="33" y="24" width="5" height="44" rx="2.5" fill="#0F2644" />
          <rect x="52" y="18" width="5" height="48" rx="2.5" fill="#163258" />
          <rect x="83" y="18" width="5" height="48" rx="2.5" fill="#163258" />
          <rect x="102" y="24" width="5" height="44" rx="2.5" fill="#0F2644" />
          <path d="M24 68 L36 56 L104 56 L116 68 Z" fill="url(#routerTop)" />
          <rect x="24" y="68" width="92" height="20" rx="5" fill="url(#routerBody)" />
          <rect x="30" y="71" width="80" height="2.2" rx="1.1" fill="#00AEEF" />
          <circle cx="42" cy="80" r="2" fill="#7DD3FC" />
          <circle cx="52" cy="80" r="2" fill="#00AEEF" />
          <circle cx="62" cy="80" r="2" fill="#00AEEF" />
          <circle cx="72" cy="80" r="2" fill="#38BDF8" />
          <rect x="88" y="78.5" width="16" height="3" rx="1.5" fill="#234570" />
        </svg>
      );

    case 'mesh':
      return (
        <svg viewBox="0 0 140 110" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="meshCylinder" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#E6EEF6" />
              <stop offset="45%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#D8E5F2" />
            </linearGradient>
          </defs>
          <ellipse cx="70" cy="95" rx="34" ry="6" fill="#003B71" fillOpacity="0.12" />
          <rect x="76" y="34" width="32" height="54" rx="8" fill="#E3EDF7" stroke="#CBD9E8" strokeWidth="1" />
          <ellipse cx="92" cy="36" rx="15" ry="4.5" fill="#F8FBFE" stroke="#00AEEF" strokeWidth="1.2" />
          <rect x="36" y="24" width="44" height="68" rx="10" fill="url(#meshCylinder)" stroke="#CBD9E8" strokeWidth="1.2" />
          <ellipse cx="58" cy="27" rx="21" ry="6" fill="#FFFFFF" stroke="#00AEEF" strokeWidth="1.8" />
          <ellipse cx="58" cy="27" rx="13" ry="3.2" fill="#F0F7FC" />
          <circle cx="58" cy="79" r="2.2" fill="#0066B3" />
        </svg>
      );

    case 'ont':
      return (
        <svg viewBox="0 0 140 110" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="ontTop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E3EDF7" />
            </linearGradient>
            <linearGradient id="ontFront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5F9FC" />
              <stop offset="100%" stopColor="#DCE7F3" />
            </linearGradient>
          </defs>
          <ellipse cx="70" cy="94" rx="48" ry="6" fill="#003B71" fillOpacity="0.12" />
          <path d="M22 64 L38 42 L102 42 L118 64 Z" fill="url(#ontTop)" stroke="#CBD9E8" strokeWidth="1.2" />
          <rect x="22" y="64" width="96" height="22" rx="6" fill="url(#ontFront)" stroke="#C6D6E8" strokeWidth="1.2" />
          <line x1="48" y1="50" x2="92" y2="50" stroke="#C5D5E6" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="44" y1="55" x2="96" y2="55" stroke="#C5D5E6" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="38" cy="75" r="2.2" fill="#00AEEF" />
          <circle cx="48" cy="75" r="2.2" fill="#0066B3" />
          <circle cx="58" cy="75" r="2.2" fill="#00AEEF" />
          <circle cx="68" cy="75" r="2.2" fill="#94A3B8" />
          <rect x="86" y="72.5" width="18" height="5" rx="2.5" fill="#003B71" fillOpacity="0.14" />
        </svg>
      );

    case 'camera':
      return (
        <svg viewBox="0 0 140 110" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="camShell" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DCE7F3" />
            </linearGradient>
            <radialGradient id="camLens" cx="40%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#265083" />
              <stop offset="60%" stopColor="#0B1F3A" />
              <stop offset="100%" stopColor="#040D1A" />
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="96" rx="26" ry="5.5" fill="#003B71" fillOpacity="0.12" />
          <path d="M50 88 C50 82, 90 82, 90 88 L90 92 C90 95, 50 95, 50 92 Z" fill="#D8E5F2" stroke="#C2D3E5" strokeWidth="1" />
          <rect x="65" y="74" width="10" height="12" rx="3" fill="#CBD9E8" />
          <rect x="44" y="20" width="52" height="56" rx="16" fill="url(#camShell)" stroke="#C6D6E8" strokeWidth="1.2" />
          <rect x="52" y="29" width="36" height="36" rx="12" fill="#0F2644" />
          <circle cx="70" cy="47" r="12" fill="url(#camLens)" stroke="#234A78" strokeWidth="1.5" />
          <circle cx="70" cy="47" r="5" fill="#00AEEF" fillOpacity="0.35" />
          <circle cx="67" cy="44" r="2" fill="#FFFFFF" fillOpacity="0.7" />
          <circle cx="70" cy="69" r="1.8" fill="#00AEEF" />
        </svg>
      );

    case 'tvbox':
      return (
        <svg viewBox="0 0 140 110" className={sizeClass} aria-hidden="true">
          <defs>
            <linearGradient id="boxTop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B3E6E" />
              <stop offset="100%" stopColor="#0B2242" />
            </linearGradient>
          </defs>
          <ellipse cx="64" cy="95" rx="40" ry="5.5" fill="#003B71" fillOpacity="0.12" />
          <ellipse cx="107" cy="95" rx="11" ry="3.5" fill="#003B71" fillOpacity="0.1" />
          <path d="M22 72 L36 56 L92 56 L104 72 Z" fill="url(#boxTop)" />
          <rect x="22" y="72" width="82" height="17" rx="5" fill="#0B1F3A" />
          <rect x="54" y="79" width="18" height="2.8" rx="1.4" fill="#00AEEF" />
          <rect x="98" y="34" width="18" height="58" rx="6" fill="#FFFFFF" stroke="#C4D4E6" strokeWidth="1.2" />
          <circle cx="107" cy="43" r="2.2" fill="#0066B3" />
          <circle cx="107" cy="54" r="5" fill="#EEF5FC" stroke="#B7CCE2" strokeWidth="1" />
          <circle cx="107" cy="54" r="2" fill="#003B71" />
          <rect x="103" y="65" width="8" height="2.2" rx="1" fill="#CBD9E8" />
          <rect x="103" y="71" width="8" height="2.2" rx="1" fill="#CBD9E8" />
          <rect x="103" y="77" width="8" height="2.2" rx="1" fill="#CBD9E8" />
        </svg>
      );
  }
}

export function buildEcosystemOrbitItems(compact = false): OrbitDeviceItem[] {
  return ECOSYSTEM_DEVICES.map((device) => ({
    id: device.id,
    name: device.name,
    caption: device.caption,
    renderIllustration: () => <DeviceIllustration type={device.illustration} compact={compact} />,
  }));
}
