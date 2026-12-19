import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const bn = (val: number): string => String(val).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

/** Page numbers to show: first, last, current ±1, with gaps marked as null. */
const buildPageList = (page: number, total: number): Array<number | null> => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
};

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
  /** Smaller buttons for tight places (admin tables). */
  compact?: boolean;
  className?: string;
}

/**
 * Shared back / next page bar used everywhere on the site.
 * Mobile: one slim row with small back / next pills and the page count.
 * PC: back button left, page numbers centre, next button right.
 */
export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  onPageChange,
  ariaLabel = 'পেজিনেশন',
  compact = false,
  className = '',
}) => {
  const total = Math.max(1, totalPages);
  const current = Math.min(Math.max(1, page), total);
  const isFirst = current <= 1;
  const isLast = current >= total;
  const pageList = buildPageList(current, total);

  const btnBase = compact
    ? 'h-10 px-4 text-sm rounded-xl'
    : 'h-12 px-5 sm:px-6 text-base rounded-2xl';
  const numSize = compact ? 'w-9 h-9 text-sm rounded-lg' : 'w-10 h-10 sm:w-11 sm:h-11 text-base rounded-xl';

  const backBtn = (
    <button
      type="button"
      disabled={isFirst}
      onClick={() => onPageChange(current - 1)}
      className={`${btnBase} inline-flex items-center justify-center gap-2 font-bold border-2 border-[color:var(--rs-primary)]/25 bg-white text-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary)]/5 hover:border-[color:var(--rs-primary)] active:scale-[0.98] disabled:border-gray-200 disabled:text-gray-300 disabled:bg-white disabled:cursor-not-allowed disabled:active:scale-100 transition-all cursor-pointer`}
    >
      <ChevronLeft className={compact ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={2.5} />
      <span>ব্যাক পেজ</span>
    </button>
  );

  const nextBtn = (
    <button
      type="button"
      disabled={isLast}
      onClick={() => onPageChange(current + 1)}
      className={`${btnBase} inline-flex items-center justify-center gap-2 font-bold bg-[color:var(--rs-primary)] text-white shadow-sm shadow-[color:var(--rs-primary)]/20 hover:bg-[color:var(--rs-primary-dark)] active:scale-[0.98] disabled:bg-gray-100 disabled:text-gray-300 disabled:shadow-none disabled:cursor-not-allowed disabled:active:scale-100 transition-all cursor-pointer`}
    >
      <span>নেক্সট পেজ</span>
      <ChevronRight className={compact ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={2.5} />
    </button>
  );

  const numbers = (
    <div className="flex items-center justify-center gap-1.5 font-numeral-bn tabular-nums">
      {pageList.map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="w-6 text-center text-gray-400 font-bold select-none">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => p !== current && onPageChange(p)}
            aria-current={p === current ? 'page' : undefined}
            aria-label={`পৃষ্ঠা ${bn(p)}`}
            className={`${numSize} inline-flex items-center justify-center font-bold transition-colors cursor-pointer ${
              p === current
                ? 'bg-[color:var(--rs-primary)] text-white shadow-sm shadow-[color:var(--rs-primary)]/20'
                : 'bg-white text-gray-700 border border-gray-200 hover:border-[color:var(--rs-primary)] hover:text-[color:var(--rs-primary)]'
            }`}
          >
            {bn(p)}
          </button>
        ),
      )}
    </div>
  );

  return (
    <nav aria-label={ariaLabel} className={className}>
      {/* Mobile (admin tables): one slim row — small back pill, page count, small next pill */}
      {compact && (
      <div className="sm:hidden flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onPageChange(current - 1)}
          aria-label="ব্যাক পেজ"
          className="h-9 pl-2 pr-3.5 inline-flex items-center gap-1 rounded-full bg-[color:var(--rs-primary)]/[0.07] text-[color:var(--rs-primary)] text-sm font-semibold active:scale-95 disabled:bg-gray-50 disabled:text-gray-300 disabled:active:scale-100 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={2.5} />
          ব্যাক
        </button>
        <span className="text-sm text-gray-500 font-numeral-bn tabular-nums">
          পৃষ্ঠা <span className="font-bold text-[#1A1A1A]">{bn(current)}</span> / {bn(total)}
        </span>
        <button
          type="button"
          disabled={isLast}
          onClick={() => onPageChange(current + 1)}
          aria-label="নেক্সট পেজ"
          className="h-9 pl-3.5 pr-2 inline-flex items-center gap-1 rounded-full bg-[color:var(--rs-primary)] text-white text-sm font-semibold active:scale-95 disabled:bg-gray-100 disabled:text-gray-300 disabled:active:scale-100 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          নেক্সট
          <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
        </button>
      </div>
      )}

      {/* Mobile: app-style card — round back / next, page numbers, thin progress line */}
      {!compact && total > 1 && (
        <div className="sm:hidden mx-4 rounded-[22px] bg-white border border-[#EEEAE3] shadow-[0_3px_10px_rgba(0,0,0,0.05)] px-2 pt-2 pb-2.5 flex flex-col gap-[9px]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onPageChange(current - 1)}
              aria-label="আগের পাতা"
              className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-[color:var(--rs-primary)]/[0.05] text-[color:var(--rs-primary)] active:bg-[color:var(--rs-primary)]/[0.08] disabled:bg-[#F4F3F0] disabled:text-[#C9C6C0] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-[19px] h-[19px]" strokeWidth={2.5} />
            </button>
            <div className="flex-1 flex items-center justify-center gap-0.5 font-numeral-bn tabular-nums">
              {pageList.map((p, i) =>
                p === null ? (
                  <span key={`mgap-${i}`} className="w-3.5 text-center text-[12px] text-[#9CA3AF] select-none">
                    ••
                  </span>
                ) : (
                  <button
                    key={`m-${p}`}
                    type="button"
                    onClick={() => p !== current && onPageChange(p)}
                    aria-current={p === current ? 'page' : undefined}
                    aria-label={`পৃষ্ঠা ${bn(p)}`}
                    className={`min-w-8 h-8 px-1 rounded-full text-[13.5px] font-bold flex items-center justify-center cursor-pointer ${
                      p === current ? 'bg-[color:var(--rs-accent)] text-white' : 'text-[#5B544A]'
                    }`}
                  >
                    {bn(p)}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              disabled={isLast}
              onClick={() => onPageChange(current + 1)}
              aria-label="পরের পাতা"
              className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-[color:var(--rs-primary)] text-white active:bg-[color:var(--rs-primary-dark)] disabled:bg-[#F4F3F0] disabled:text-[#C9C6C0] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-[19px] h-[19px]" strokeWidth={2.5} />
            </button>
          </div>
          <div className="flex items-center gap-2 px-1.5 text-[11px]">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onPageChange(current - 1)}
              className="font-bold text-[color:var(--rs-primary)] disabled:text-[#C9C6C0] cursor-pointer disabled:cursor-not-allowed"
            >
              আগের পাতা
            </button>
            <span className="flex-1 h-1 rounded-full bg-[#F1EEE9] overflow-hidden">
              <span
                className="block h-1 rounded-full bg-[color:var(--rs-accent)]"
                style={{ width: `${(current / total) * 100}%` }}
              />
            </span>
            <span className="text-[#6B7280] font-numeral-bn tabular-nums">
              {bn(current)} / {bn(total)}
            </span>
            <span className="w-px h-2.5 bg-[#E5E1DA]" />
            <button
              type="button"
              disabled={isLast}
              onClick={() => onPageChange(current + 1)}
              className="font-bold text-[color:var(--rs-primary)] disabled:text-[#C9C6C0] cursor-pointer disabled:cursor-not-allowed"
            >
              পরের পাতা
            </button>
          </div>
        </div>
      )}

      {/* PC: back left, numbers centre, next right */}
      <div className="hidden sm:flex items-center justify-between gap-4">
        {backBtn}
        {numbers}
        {nextBtn}
      </div>
    </nav>
  );
};

export default Pagination;
