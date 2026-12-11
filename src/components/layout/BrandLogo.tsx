import React from 'react';

interface BrandLogoProps {
  inverted?: boolean;
  compact?: boolean;
}

/**
 * Minimal architectural book-inspired geometric mark + READORA wordmark.
 */
export function BrandLogo({ inverted = false, compact = false }: BrandLogoProps) {
  const stroke = inverted ? '#F5F4EF' : '#172B3A';
  const accent = inverted ? '#A3C1B7' : '#55796F';
  const textColor = inverted ? 'text-[#F5F4EF]' : 'text-[#172B3A]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2.5" y="4" width="10.5" height="19.5" rx="1.5" stroke={stroke} strokeWidth="1.8" />
        <rect x="15" y="4" width="10.5" height="19.5" rx="1.5" stroke={stroke} strokeWidth="1.8" />
        <path d="M13 6.5V23.5" stroke={accent} strokeWidth="1.8" />
        <path d="M5.5 9.5H10" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M5.5 13H10" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.65" />
        <path d="M18 9.5H22.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.65" />
        <path d="M18 13H22.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className={`text-lg font-bold tracking-[0.06em] ${textColor}`}>READORA</span>
      )}
    </span>
  );
}
