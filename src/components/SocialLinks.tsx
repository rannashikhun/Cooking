import React from 'react';
import { Facebook, Instagram, Music2, Youtube } from 'lucide-react';
import { useSiteExtras } from '../utils/siteExtras';

const ITEMS = [
  { key: 'facebook', label: 'ফেসবুক', icon: Facebook },
  { key: 'youtube', label: 'ইউটিউব', icon: Youtube },
  { key: 'instagram', label: 'ইনস্টাগ্রাম', icon: Instagram },
  { key: 'tiktok', label: 'টিকটক', icon: Music2 },
] as const;

/** Round icons for the site's social pages (set in admin: সাইটের তথ্য ও পেমেন্ট). */
export const SocialLinks: React.FC<{ className?: string }> = ({ className }) => {
  const { social } = useSiteExtras();
  const filled = ITEMS.filter((i) => social[i.key]);
  if (!filled.length) return null;
  return (
    <div className={`flex items-center gap-2 ${className || ''}`}>
      {filled.map((i) => {
        const Icon = i.icon;
        return (
          <a
            key={i.key}
            href={social[i.key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={i.label}
            title={i.label}
            className="w-8 h-8 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary)] hover:text-white flex items-center justify-center transition-colors"
          >
            <Icon className="w-4 h-4" />
          </a>
        );
      })}
    </div>
  );
};
