import React from 'react';
import { ArrowRight, ChefHat, ChevronRight, Clock, Crown, Heart, Leaf, Search, Star, X } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import type { Recipe, RecipeCategory } from '../types';

/*
 * Small building blocks that give the MOBILE site the same look as the
 * native রান্না শিখুন app. Everything here is only used inside mobile-only
 * (md:hidden / lg:hidden) blocks, so the PC layout stays exactly as it was.
 * Colours come from the site's own theme variables (siteSettings/siteTheme),
 * never from the app's settings.
 */

export const toBn = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

export const SECTION_COLORS = {
  featured: '#E0A21B',
  categories: '#2E86DE',
  premium: '#8E44AD',
  free: '#1E9E4A',
  tips: '#F26B1D',
  blog: '#C2185B',
};

export const CHIP_DOTS = ['#E0A21B', '#2E86DE', '#8E44AD', '#1E9E4A', '#F26B1D', '#C2185B', '#0EA5A4', '#B92B27'];

export const findCategory = (categories: RecipeCategory[] | undefined, name: string) =>
  (categories || []).find((c) => c.name.trim() === (name || '').trim());

/* ---------- Free / premium badge (same pills as the app) ---------- */
export const AccessBadge: React.FC<{ premium: boolean; small?: boolean }> = ({ premium, small }) => {
  const circle = small ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  const icon = small ? 'w-2.5 h-2.5' : 'w-3 h-3';
  const text = small ? 'text-[10px]' : 'text-[11px]';
  if (premium) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-[#F4C430]/40 ${small ? 'pl-0.5 pr-2 py-0.5' : 'pl-1 pr-2.5 py-[3px]'}`}
        style={{ background: 'rgba(24,19,12,0.78)' }}
      >
        <span className={`${circle} rounded-full bg-[#F4C430] flex items-center justify-center`}>
          <Crown className={`${icon} text-[#5A3E00]`} strokeWidth={2.6} />
        </span>
        <span className={`${text} font-bold text-[#FCE7A8]`}>প্রিমিয়াম</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-[#CFE3D3] bg-white/95 ${small ? 'pl-0.5 pr-2 py-0.5' : 'pl-1 pr-2.5 py-[3px]'}`}
    >
      <span className={`${circle} rounded-full bg-[#E8F5EA] flex items-center justify-center`}>
        <Leaf className={`${icon} text-[#1E7B34]`} strokeWidth={2.6} />
      </span>
      <span className={`${text} font-bold text-[#1E7B34]`}>ফ্রি</span>
    </span>
  );
};

/* ---------- Time / difficulty / rating row ---------- */
export const RecipeMeta: React.FC<{ recipe: Recipe; full?: boolean }> = ({ recipe, full }) => (
  <div className="flex items-center gap-3 text-[12px] text-[#6B7280] mt-1.5 min-w-0">
    {recipe.cookTime && (
      <span className="inline-flex items-center gap-1 shrink-0">
        <Clock className="w-[13px] h-[13px]" />
        {recipe.cookTime}
      </span>
    )}
    {full && recipe.difficulty && (
      <span className="inline-flex items-center gap-1 shrink-0">
        <ChefHat className="w-[13px] h-[13px]" />
        {recipe.difficulty}
      </span>
    )}
    {Number.isFinite(recipe.rating) && recipe.rating > 0 && (
      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
        <Star className="w-[13px] h-[13px] fill-[#E5B83B] text-[#E5B83B]" />
        {toBn(recipe.rating.toFixed(1))}
      </span>
    )}
  </div>
);

const FavButton: React.FC<{ active: boolean; onToggle: () => void }> = ({ active, onToggle }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    aria-label="প্রিয় তালিকায় রাখুন"
    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/92 shadow-sm flex items-center justify-center active:scale-90 transition-transform"
  >
    <Heart className={`w-4 h-4 ${active ? 'fill-[#E0245E] text-[#E0245E]' : 'text-[#6B7280]'}`} />
  </button>
);

/* ---------- Recipe cards: feature / list / grid / wide ---------- */
export const AppRecipeCard: React.FC<{
  recipe: Recipe;
  layout: 'feature' | 'list' | 'grid' | 'wide';
  onClick: () => void;
  categories?: RecipeCategory[];
  width?: number;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}> = ({ recipe, layout, onClick, categories, width, isFavorite, onToggleFavorite }) => {
  const cat = findCategory(categories, recipe.category);

  if (layout === 'feature') {
    return (
      <article
        onClick={onClick}
        className="mx-4 mb-4 rounded-[18px] bg-white border border-[#EFE9DF] shadow-[0_2px_10px_rgba(40,30,15,0.06)] overflow-hidden cursor-pointer active:scale-[0.99] transition-transform"
      >
        <div className="relative aspect-[16/10] bg-[#F3F0EA]">
          <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" loading="lazy" className="w-full h-full object-cover" />
          <div className="absolute top-2.5 left-2.5">
            <AccessBadge premium={recipe.isPremium} />
          </div>
          {onToggleFavorite && <FavButton active={Boolean(isFavorite)} onToggle={onToggleFavorite} />}
          {recipe.category && (
            <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 pl-1 pr-2.5 py-[3px] rounded-full bg-white/95 text-[11.5px] font-bold text-[#3D352B]">
              <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size="sm" className="w-[18px]! h-[18px]!" />
              {recipe.category}
            </span>
          )}
        </div>
        <div className="px-3.5 pt-[11px] pb-[13px]">
          <h3 className="text-[16.5px] font-bold text-[#1F1A14] leading-snug line-clamp-2">{recipe.title}</h3>
          {recipe.subtitle && <p className="text-[12.5px] text-[#6B7280] mt-0.5 truncate">{recipe.subtitle}</p>}
          <RecipeMeta recipe={recipe} full />
        </div>
      </article>
    );
  }

  if (layout === 'list') {
    return (
      <article
        onClick={onClick}
        className="mx-4 mb-2.5 p-[9px] rounded-2xl bg-white border border-[#EFE9DF] flex items-center gap-3 cursor-pointer active:scale-[0.99] transition-transform"
      >
        <div className="relative w-[118px] h-[100px] rounded-xl overflow-hidden bg-[#F3F0EA] shrink-0">
          <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" loading="lazy" className="w-full h-full object-cover" />
          <div className="absolute top-1.5 left-1.5">
            <AccessBadge premium={recipe.isPremium} small />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          {recipe.category && (
            <p className="flex items-center gap-1 text-[11px] font-bold text-[color:var(--rs-primary)] truncate">
              <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size="sm" className="w-4! h-4!" />
              {recipe.category}
            </p>
          )}
          <h3 className="text-[15px] font-bold text-[#1F1A14] leading-snug line-clamp-2 mt-0.5">{recipe.title}</h3>
          <RecipeMeta recipe={recipe} />
        </div>
        <ChevronRight className="w-4 h-4 text-[#C9C2B6] shrink-0" />
      </article>
    );
  }

  const imgH = layout === 'wide' ? 'h-[170px]' : 'h-[118px]';
  return (
    <article
      onClick={onClick}
      style={{ width: width ?? (layout === 'wide' ? 260 : 170) }}
      className="shrink-0 rounded-2xl bg-white border border-[#EFE9DF] overflow-hidden cursor-pointer active:scale-[0.98] transition-transform snap-start"
    >
      <div className={`relative ${imgH} bg-[#F3F0EA]`}>
        <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" loading="lazy" className="w-full h-full object-cover" />
        <div className="absolute top-2 left-2">
          <AccessBadge premium={recipe.isPremium} small />
        </div>
      </div>
      <div className="px-2.5 pt-2 pb-2.5">
        <h3 className="text-[14px] font-bold text-[#1F1A14] leading-snug line-clamp-2 min-h-[40px]">{recipe.title}</h3>
        <RecipeMeta recipe={recipe} />
      </div>
    </article>
  );
};

/* ---------- "আরও ..." card at the end of a row ---------- */
export const MoreCard: React.FC<{ label: string; onClick: () => void; width?: number; height?: number }> = ({
  label,
  onClick,
  width = 150,
  height,
}) => (
  <button
    type="button"
    onClick={onClick}
    style={{ width, minHeight: height }}
    className="shrink-0 self-stretch rounded-2xl border-[1.5px] border-dashed border-[color:var(--rs-primary)]/55 bg-[color:var(--rs-primary)]/[0.04] flex flex-col items-center justify-center gap-2.5 px-3 cursor-pointer active:scale-[0.98] transition-transform snap-start"
  >
    <span className="w-[46px] h-[46px] rounded-full bg-[color:var(--rs-primary)] text-white flex items-center justify-center">
      <ArrowRight className="w-5 h-5" />
    </span>
    <span className="text-[13.5px] font-bold text-[color:var(--rs-primary)] text-center leading-snug">{label}</span>
  </button>
);

/* ---------- Section heading: colour bar + title + "সব দেখুন ›" ---------- */
export const SectionTitle: React.FC<{
  title: string;
  color?: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  tag?: string;
}> = ({ title, color, subtitle, actionLabel, onAction, tag }) => (
  <div className="flex items-center justify-between gap-3 px-4 mt-[22px] mb-2.5">
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="w-1 h-[22px] rounded-full shrink-0" style={{ background: color || 'var(--rs-accent)' }} />
        <h2 className="text-[18px] font-bold text-[#1F1A14] truncate">{title}</h2>
        {tag && (
          <span className="px-2 py-[1px] rounded-full bg-[color:var(--rs-accent)] text-white text-[10.5px] font-bold shrink-0">{tag}</span>
        )}
      </div>
      {subtitle && <p className="text-[12px] text-[#6B7280] mt-0.5 pl-3">{subtitle}</p>}
    </div>
    {actionLabel && onAction && (
      <button type="button" onClick={onAction} className="text-[13px] font-bold text-[color:var(--rs-primary)] shrink-0 cursor-pointer">
        {actionLabel} ›
      </button>
    )}
  </div>
);

/* ---------- Pill search box ---------- */
export const AppSearchBox: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder = 'রেসিপি খুঁজুন...' }) => (
  <label className="flex items-center h-[42px] rounded-full bg-white border border-[#ECE8E1] pl-3.5 pr-1.5 gap-2">
    <Search className="w-[17px] h-[17px] text-[#9A938A] shrink-0" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="flex-1 min-w-0 h-10 bg-transparent text-[14.5px] text-[#1F1A14] placeholder:text-[#A39C92] outline-none [&::-webkit-search-cancel-button]:hidden"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="মুছে দিন"
        className="w-7 h-7 rounded-full bg-[#F2EFEA] flex items-center justify-center shrink-0 cursor-pointer"
      >
        <X className="w-[15px] h-[15px] text-[#6B655E]" />
      </button>
    )}
  </label>
);

/* ---------- Centered "আরও রেসিপি দেখুন" pill between two lines ---------- */
export const MoreRecipesButton: React.FC<{ label?: string; onClick: () => void }> = ({
  label = 'আরও রেসিপি দেখুন',
  onClick,
}) => (
  <div className="flex items-center gap-3 px-4 mt-2 mb-1">
    <span className="flex-1 h-px bg-[#E9E5DE]" />
    <button
      type="button"
      onClick={onClick}
      className="h-[38px] pl-4 pr-1 rounded-full border border-[color:var(--rs-primary)]/20 bg-white inline-flex items-center gap-2.5 text-[13.5px] font-bold text-[color:var(--rs-primary)] cursor-pointer active:scale-[0.98] transition-transform"
    >
      {label}
      <span className="w-7 h-7 rounded-full bg-[color:var(--rs-primary)] text-white flex items-center justify-center">
        <ArrowRight className="w-4 h-4" />
      </span>
    </button>
    <span className="flex-1 h-px bg-[#E9E5DE]" />
  </div>
);

/* ---------- Horizontal scroll row ---------- */
export const HRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex gap-3 overflow-x-auto px-4 pb-1 snap-x scroll-px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {children}
  </div>
);

export const AppEmpty: React.FC<{ title: string; text?: string }> = ({ title, text }) => (
  <div className="mx-4 my-6 text-center py-10 px-4 rounded-2xl bg-white border border-[#EFE9DF]">
    <span className="mx-auto w-12 h-12 rounded-full bg-[#F4F2EE] flex items-center justify-center mb-3">
      <Search className="w-5 h-5 text-[#9A938A]" />
    </span>
    <p className="text-[15px] font-bold text-[#1F1A14]">{title}</p>
    {text && <p className="text-[13px] text-[#6B7280] mt-1">{text}</p>}
  </div>
);
