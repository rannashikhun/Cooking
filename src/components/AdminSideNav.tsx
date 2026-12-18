import React from 'react';

export interface AdminSideNavItem<T extends string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Small count shown on the right (for example unread messages). */
  badge?: number;
  /** Red badge for things that need attention. */
  badgeTone?: 'alert' | 'muted';
}

export interface AdminSideNavGroup<T extends string> {
  title: string;
  items: AdminSideNavItem<T>[];
}

const bnNumber = (n: number) => (n > 99 ? '৯৯+' : n.toLocaleString('bn-BD'));

/**
 * Grouped side menu for the admin customize page, in the same style as the
 * Windows admin app's sidebar. On small screens it turns into a scrolling row.
 */
export function AdminSideNav<T extends string>({
  groups,
  active,
  onSelect,
  title,
  subtitle,
}: {
  groups: AdminSideNavGroup<T>[];
  active: T;
  onSelect: (id: T) => void;
  title: string;
  subtitle?: string;
}) {
  const visible = groups.filter((g) => g.items.length > 0);
  const all = visible.flatMap((g) => g.items);

  const badgeEl = (item: AdminSideNavItem<T>, isActive: boolean) =>
    item.badge ? (
      <span
        className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${
          item.badgeTone === 'alert'
            ? 'bg-[color:var(--rs-accent)] text-white'
            : isActive
              ? 'bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary-dark)]'
              : 'bg-white/15 text-white/80'
        }`}
      >
        {bnNumber(item.badge)}
      </span>
    ) : null;

  return (
    <>
      {/* Wide screens: dark sidebar like the Windows app */}
      <aside className="hidden lg:flex flex-col sticky top-4 self-start rounded-2xl bg-[color:var(--rs-primary-dark)] text-white overflow-hidden max-h-[calc(100vh-2rem)]">
        <div className="px-5 pt-5 pb-4 border-b border-white/10">
          <p className="font-display-bn text-base font-bold leading-tight">{title}</p>
          {subtitle && <p className="text-[11px] text-white/60 mt-0.5">{subtitle}</p>}
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {visible.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-white/45">{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === active;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[14px] text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white text-[color:var(--rs-primary-dark)] font-semibold shadow-sm'
                          : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {badgeEl(item, isActive)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Small screens: one scrolling row */}
      <nav className="lg:hidden -mx-4 sm:mx-0 px-4 sm:px-0 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {all.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`shrink-0 inline-flex items-center gap-2 h-10 px-3.5 rounded-full text-sm whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[color:var(--rs-primary-dark)] text-white font-semibold'
                  : 'bg-white border border-gray-200 text-gray-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
              {item.badge ? (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    item.badgeTone === 'alert'
                      ? 'bg-[color:var(--rs-accent)] text-white'
                      : isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {bnNumber(item.badge)}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </>
  );
}
