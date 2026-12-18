import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { SiteThemeConfig } from '../utils/siteTheme';

interface HomeBannerProps {
  banner: SiteThemeConfig['banner'];
  onButtonClick: () => void;
}

/** Optional home page banner, set from the admin desktop app. */
export const HomeBanner: React.FC<HomeBannerProps> = ({ banner, onButtonClick }) => {
  if (!banner.show || (!banner.imageUrl && !banner.title && !banner.text)) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-4 md:pt-6">
      <div className="relative overflow-hidden rounded-2xl md:rounded-3xl bg-[color:var(--rs-primary)] min-h-[150px] md:min-h-[230px] flex items-end">
        {banner.imageUrl && (
          <img
            src={banner.imageUrl}
            alt={banner.title || ''}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
        <div className="relative w-full p-5 md:p-8 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <div className="max-w-2xl">
            {banner.title && (
              <h2 className="font-display-bn text-xl md:text-3xl font-bold text-white leading-snug">
                {banner.title}
              </h2>
            )}
            {banner.text && (
              <p className="mt-1.5 text-sm md:text-base text-white/90 leading-relaxed">{banner.text}</p>
            )}
          </div>
          {banner.buttonText && (
            <button
              type="button"
              onClick={onButtonClick}
              className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[color:var(--rs-primary)] text-sm font-bold shadow-sm hover:bg-white/90 transition-colors cursor-pointer whitespace-nowrap"
            >
              {banner.buttonText}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
