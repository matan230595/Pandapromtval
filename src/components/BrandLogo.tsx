import React from 'react';
import brandLogoImg from '../assets/images/pandaprompt_brand_logo_1797933840786.jpg';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface BrandLogoProps {
  size?: BrandLogoSize;
  showWordmark?: boolean;
  wordmarkText?: string;
  subtitle?: string;
  className?: string;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-16 h-16 rounded-2xl',
  xl: 'w-20 h-20 sm:w-24 sm:h-24 rounded-3xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showWordmark = false,
  wordmarkText = 'PandaPrompt',
  subtitle,
  className = '',
}) => {
  const iconElement = (
    <div
      className={`${SIZE_CLASSES[size]} relative overflow-hidden shrink-0 bg-[#1a2240] ring-1 ring-slate-900/10 dark:ring-white/15 shadow-sm select-none ${
        showWordmark ? '' : className
      }`}
    >
      <img
        src={brandLogoImg}
        alt="לוגו PandaPrompt פנדה"
        referrerPolicy="no-referrer"
        draggable={false}
        className="w-full h-full object-cover scale-[1.34] pointer-events-none"
      />
    </div>
  );

  if (!showWordmark) {
    return iconElement;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      {iconElement}
      <div className="min-w-0">
        <span className="block font-extrabold tracking-tight text-[15px] text-slate-900 dark:text-white truncate leading-tight">
          {wordmarkText}
        </span>
        {subtitle && (
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
