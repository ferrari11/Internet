interface VnptLogoProps {
  inverted?: boolean;
  className?: string;
}

export function VnptLogo({ inverted = false, className = '' }: VnptLogoProps) {
  const primaryFill = inverted ? '#FFFFFF' : '#0066B3';
  const accentFill = inverted ? '#7DD3FC' : '#00AEEF';
  const textColor = inverted ? 'text-white' : 'text-[#003B71]';

  return (
    <span className={`group inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-6 h-6 min-[380px]:w-7 min-[380px]:h-7 sm:w-8 sm:h-8 shrink-0 hover-icon-pop"
      >
        <circle cx="18" cy="18" r="16.5" stroke={primaryFill} strokeWidth="2.2" />
        <path
          d="M7.5 19.5C11 12.5 19.5 9.5 28.5 11.5C23 14.5 18 19.5 15 26.5C12.5 23 10.5 20.5 7.5 19.5Z"
          fill={primaryFill}
        />
        <path
          d="M14 25.5C17.5 19.5 22.5 15.8 29 14.2C26.2 19.5 21.8 24.4 16.5 27.5L14 25.5Z"
          fill={accentFill}
        />
      </svg>
      <span className={`text-[13px] min-[380px]:text-sm sm:text-base lg:text-xl font-bold tracking-tight leading-none ${textColor}`}>
        INTERNET CÁP QUANG
      </span>
    </span>
  );
}
