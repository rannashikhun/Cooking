import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Heart,
  LayoutGrid,
  Lightbulb,
  Link2,
  Crown,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Search,
  ShieldCheck,
  User as UserIcon,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { BrandMark } from './BrandMark';
import { CategoryIcon } from './CategoryIcon';
import { AdminMessengerPanel } from './AdminMessengerPanel';
import { UserAdminChatPanel } from './UserAdminChatPanel';
import {
  FREE_RECIPE_LIMIT,
  getUserFreeUnlockedIds,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
} from '../services/firestoreService';
import type { ActiveTab, Recipe, RecipeCategory, UserNotification, UserProfile } from '../types';

interface HeaderProps {
  siteName: string;
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  user: UserProfile | null;
  onOpenAuth: (returnTab?: 'profile') => void;
  onLogout: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  announcementText?: string;
  showAnnouncement?: boolean;
  notifications?: UserNotification[];
  unreadDirectMessagesCount?: number;
  adminContactEmail?: string;
  adminPhotoUrl?: string;
  adminDisplayName?: string;
  onNotificationClick?: (notif: UserNotification) => void;
  onMarkAllNotificationsRead?: () => void;
  onOpenNotificationsPage?: (tab: 'notifications' | 'messages') => void;
  categories?: RecipeCategory[];
  recipes?: Recipe[];
  selectedCategory?: string;
  onSelectCategory?: (categoryName: string) => void;
  freeUsedCount?: number;
  freeQuotaLimit?: number;
  premiumUsedCount?: number;
  premiumQuotaLimit?: number;
}

const toBengaliDigits = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

function formatNotifTime(ts: unknown): string {
  try {
    let date: Date | null = null;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    }
    if (!date) return 'এইমাত্র';
    return date.toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

const DESKTOP_NAV: Array<{ id: ActiveTab; label: string }> = [
  { id: 'home', label: 'হোম' },
  { id: 'recipes', label: 'রেসিপি' },
  { id: 'tips', label: 'টিপস' },
  { id: 'pricing', label: 'সদস্যপদ' },
  { id: 'blog', label: 'ব্লগ' },
  { id: 'contact', label: 'যোগাযোগ' },
];

const MOBILE_NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'pricing', label: 'সদস্যপদ', subtitle: 'প্ল্যান ও সাবস্ক্রিপশন', icon: Crown },
  { id: 'blog', label: 'ব্লগ', subtitle: 'রান্নার গল্প ও টিপস', icon: BookOpen },
  { id: 'contact', label: 'যোগাযোগ', subtitle: 'সরাসরি বার্তা ও সহায়তা', icon: Mail },
];

const HereTag: React.FC<{ color: string }> = ({ color }) => (
  <span
    className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-white text-[9.5px] font-bold shrink-0"
    style={{ background: color }}
  >
    <span className="w-1 h-1 rounded-full bg-white" />
    এখানে
  </span>
);

export const Header: React.FC<HeaderProps> = ({
  siteName,
  activeTab,
  onNavigate,
  user,
  onOpenAuth,
  onLogout,
  searchQuery,
  onSearchChange,
  announcementText,
  showAnnouncement,
  notifications = [],
  unreadDirectMessagesCount = 0,
  adminContactEmail,
  adminPhotoUrl,
  adminDisplayName,
  onNotificationClick,
  onMarkAllNotificationsRead,
  onOpenNotificationsPage,
  categories = [],
  recipes = [],
  selectedCategory = 'সব',
  onSelectCategory,
  freeUsedCount,
  freeQuotaLimit = FREE_RECIPE_LIMIT,
  premiumUsedCount,
  premiumQuotaLimit,
}) => {
  const countCategoryRecipes = (categoryName: string): number => {
    const clean = categoryName.trim();
    return recipes.filter((r) => {
      if ((r.category || '').trim() === clean) return true;
      if (clean === 'মিষ্টান্ন' && r.category === 'মিষ্টি') return true;
      if (
        clean === 'মাছের রেসিপি' &&
        (r.title.includes('মাছ') || r.title.includes('ইলিশ') || r.title.includes('চিংড়ি'))
      ) {
        return true;
      }
      if (
        clean === 'মাংসের রেসিপি' &&
        (r.title.includes('মাটন') || r.title.includes('মাংস') || r.title.includes('মুরগি'))
      ) {
        return true;
      }
      if (
        clean === 'ভাত ও পোলাও' &&
        (r.title.includes('ভাত') || r.title.includes('পোলাও') || r.title.includes('বিরিয়ানি'))
      ) {
        return true;
      }
      if (clean === 'সবজি রেসিপি' && (r.title.includes('আলু') || r.title.includes('সবজি'))) {
        return true;
      }
      if (
        clean === 'চাইনিজ রেসিপি' &&
        (r.cuisine === 'চাইনিজ' ||
          r.title.includes('চাইনিজ') ||
          r.title.includes('নুডলস') ||
          r.title.includes('ফ্রাইড রাইস'))
      ) {
        return true;
      }
      return false;
    }).length;
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifPanelTab, setNotifPanelTab] = useState<'notifications' | 'messages'>('notifications');
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const desktopBellBtnRef = useRef<HTMLButtonElement>(null);
  const mobileBellBtnRef = useRef<HTMLButtonElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const totalBellUnreadCount = unreadCount + unreadDirectMessagesCount;

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        desktopBellBtnRef.current?.contains(target) ||
        mobileBellBtnRef.current?.contains(target)
      ) {
        return;
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileSearchOpen) return;
    const timer = window.setTimeout(() => {
      mobileSearchInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [mobileSearchOpen]);

  const [drawerTab, setDrawerTab] = useState<'cats' | 'links'>('cats');

  const drawerQuotaText = (() => {
    if (!user) return '';
    if (user.role === 'admin') return 'এডমিন · সীমাহীন রেসিপি';
    const paidActive = isPaidPlanActive(user);
    const freeUsed = Math.min(freeUsedCount ?? getUserFreeUnlockedIds(user).length, freeQuotaLimit);
    const premUsed = premiumUsedCount ?? getUserPremiumUnlockedIds(user).length;
    const premTotal = premiumQuotaLimit ?? getUserPremiumQuota(user);
    if (paidActive || user.subscriptionPlan === 'pro' || user.subscriptionPlan === 'standard') {
      const planLabel = user.subscriptionPlan === 'pro' ? 'প্রো প্ল্যান' : 'স্ট্যান্ডার্ড প্ল্যান';
      return `${planLabel}${paidActive ? '' : ' (মেয়াদ শেষ)'} · কোটা: ${toBengaliDigits(premUsed)}/${toBengaliDigits(premTotal)} টি`;
    }
    return `বেসিক (ফ্রি) · কোটা: ${toBengaliDigits(freeUsed)}/${toBengaliDigits(freeQuotaLimit)} টি`;
  })();

  // Links tab of the mobile menu. Membership is always listed on the site.
  const drawerLinks: Array<{
    key: string;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    go: () => void;
    active?: boolean;
    badge?: number;
  }> = [
    { key: 'tips', label: 'রান্নার টিপস', subtitle: 'ছোট ছোট কাজের কৌশল', icon: Lightbulb, go: () => onNavigate('tips'), active: activeTab === 'tips' },
    ...MOBILE_NAV_ITEMS.map((item) => ({
      key: item.id,
      label: item.label,
      subtitle: item.subtitle,
      icon: item.icon,
      go: () => onNavigate(item.id),
      active: activeTab === item.id,
    })),
    ...(user
      ? [
          {
            key: 'favorites',
            label: 'প্রিয় রেসিপি',
            subtitle: 'আপনার সংরক্ষিত রেসিপি',
            icon: Heart,
            go: () => onNavigate('favorites'),
            active: activeTab === 'favorites',
          },
          {
            key: 'messages',
            label: 'এডমিনের সাথে কথা',
            subtitle: 'বার্তা ও নোটিফিকেশন',
            icon: MessageCircle,
            go: () => (onOpenNotificationsPage ? onOpenNotificationsPage('messages') : onNavigate('notifications')),
            active: activeTab === 'notifications',
            badge: unreadDirectMessagesCount,
          },
        ]
      : []),
    ...(user?.role === 'admin' || user?.role === 'moderator'
      ? [
          {
            key: 'admin',
            label: user.role === 'admin' ? 'এডমিন প্যানেল' : 'মোডারেটর প্যানেল',
            subtitle: 'সাইট পরিচালনা',
            icon: ShieldCheck,
            go: () => onNavigate('admin'),
            active: activeTab === 'admin',
          },
        ]
      : []),
    {
      key: 'privacy',
      label: 'গোপনীয়তা নীতি',
      subtitle: 'আপনার তথ্য কীভাবে রাখা হয়',
      icon: FileText,
      go: () => window.location.assign(`${import.meta.env.BASE_URL}privacy.html`),
    },
  ];

  useEffect(() => {
    if (!mobileMenuOpen) return;
    // Open on the tab that holds the page the person is on.
    setDrawerTab(['tips', 'pricing', 'blog', 'contact', 'favorites', 'notifications', 'admin'].includes(activeTab) ? 'links' : 'cats');
  }, [mobileMenuOpen, activeTab]);

  return (
    <>
      {showAnnouncement && announcementText && (
        <div className="bg-[color:var(--rs-primary)] text-white text-xs sm:text-sm py-1.5 px-4 text-center font-medium">
          {announcementText}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100">
        {/* Desktop Header */}
        <div className="hidden md:flex max-w-6xl mx-auto px-6 h-[72px] items-center justify-between gap-4 lg:gap-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--rs-primary)] rounded-lg shrink-0"
          >
            <BrandMark siteName={siteName} />
          </button>

          <nav className="flex items-center gap-4 lg:gap-6 text-[15px] font-medium text-[#2A2A2A]" aria-label="মূল মেনু">
            {DESKTOP_NAV.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[color:var(--rs-accent)] font-semibold'
                      : 'text-[#333333] hover:text-[color:var(--rs-accent)]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[color:var(--rs-accent)] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Desktop Search Box placed directly left of Login / Account */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (activeTab !== 'recipes') {
                  onNavigate('recipes');
                }
              }}
              className="relative"
            >
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  onSearchChange(val);
                  if (val.trim() && activeTab !== 'recipes') {
                    onNavigate('recipes');
                  }
                }}
                placeholder="রেসিপি খুঁজুন..."
                aria-label="রেসিপি খুঁজুন"
                className="w-40 lg:w-52 pl-9 pr-7 py-1.5 text-[13px] bg-[color:var(--rs-soft-bg)] border border-gray-200 hover:border-gray-300 focus:border-[color:var(--rs-primary)] focus:bg-white rounded-full focus:outline-none transition-colors placeholder:text-gray-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="সার্চ মুছুন"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {(user?.role === 'admin' || user?.role === 'moderator') && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-[color:var(--rs-primary)] text-white'
                    : 'bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary)]/20'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                {user.role === 'admin' ? 'এডমিন প্যানেল' : 'মোডারেটর প্যানেল'}
              </button>
            )}

            {user && (
              <button
                ref={desktopBellBtnRef}
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="নোটিফিকেশন"
                aria-expanded={notifOpen}
                className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  notifOpen || activeTab === 'notifications'
                    ? 'border-[color:var(--rs-primary)] bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)]'
                    : 'border-gray-200 hover:border-gray-300 bg-white text-[#1A1A1A]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {totalBellUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[color:var(--rs-accent)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {totalBellUnreadCount > 9 ? '৯+' : toBengaliDigits(totalBellUnreadCount)}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D8D3CA] hover:border-[color:var(--rs-primary)] bg-white text-sm font-medium text-[#1A1A1A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] flex items-center justify-center text-xs font-bold">
                    {user.displayName.charAt(0)}
                  </span>
                )}
                <span className="max-w-[110px] truncate">{user.displayName}</span>
                {user.subscriptionPlan !== 'basic' && (
                  <Crown className="w-3.5 h-3.5 text-[color:var(--rs-gold)] shrink-0" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth()}
                className={`text-[14px] font-semibold py-1.5 px-4 rounded-full border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'login'
                    ? 'border-[color:var(--rs-accent)] bg-[#FDF5F3] text-[color:var(--rs-accent)]'
                    : 'border-[#D8D3CA] bg-white text-[#1A1A1A] hover:border-[color:var(--rs-primary)] hover:text-[color:var(--rs-primary)]'
                }`}
              >
                লগইন/নিবন্ধন
              </button>
            )}
          </div>
        </div>

        {/* Mobile Header (app-style top bar: menu left, logo centre, bell + profile right) */}
        <div className="flex md:hidden items-center px-1.5 h-[54px]">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setMobileSearchOpen(false);
                setMobileMenuOpen(true);
              }}
              aria-label="মেনু খুলুন"
              className="w-11 h-11 flex items-center justify-center text-[#1A1A1A] rounded-xl active:bg-gray-100 transition-colors duration-150"
            >
              <Menu className="w-[26px] h-[26px]" />
            </button>
          </div>

          <div className="flex-1 flex justify-center min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center justify-center active:scale-97 transition-transform duration-150"
            >
              <BrandMark siteName={siteName} compact />
            </button>
          </div>

          <div className="flex items-center">
            {user && (
              <button
                ref={mobileBellBtnRef}
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                aria-label="নোটিফিকেশন"
                aria-expanded={notifOpen}
                className={`relative min-w-[40px] min-h-[44px] flex items-center justify-center rounded-lg active:bg-gray-100 active:scale-92 transition-all duration-150 ${
                  notifOpen || activeTab === 'notifications'
                    ? 'text-[color:var(--rs-primary)] bg-[color:var(--rs-primary)]/8'
                    : 'text-[#1A1A1A]'
                }`}
              >
                <Bell className="w-5 h-5" />
                {totalBellUnreadCount > 0 && (
                  <span className="absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[color:var(--rs-accent)] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {totalBellUnreadCount > 9 ? '৯+' : toBengaliDigits(totalBellUnreadCount)}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => (user ? onNavigate('profile') : onOpenAuth('profile'))}
              aria-label="প্রোফাইল"
              className="min-w-[40px] min-h-[44px] flex items-center justify-center text-[#1A1A1A] rounded-lg active:bg-gray-100 active:scale-92 transition-transform duration-150"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover p-px border-[1.5px] border-[color:var(--rs-primary)]/35"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#222222] text-white flex items-center justify-center">
                  <UserIcon className="w-4 h-4 fill-white" />
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Notifications Popover Dropdown (Desktop & Mobile) */}
        <AnimatePresence>
          {notifOpen && user && (
            <motion.div
              ref={notifContainerRef}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="fixed md:absolute top-13 md:top-[74px] right-2 sm:right-6 left-2 sm:left-auto sm:w-96 z-50 bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden origin-top-right"
            >
            <div className="px-3.5 pt-3 pb-2.5 border-b border-gray-100 bg-[color:var(--rs-soft-bg)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-gray-200 flex-1">
                  <button
                    type="button"
                    onClick={() => setNotifPanelTab('notifications')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      notifPanelTab === 'notifications'
                        ? 'bg-[color:var(--rs-primary)] text-white shadow-2xs'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>নোটিফিকেশন</span>
                    {unreadCount > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tabular-nums ${
                          notifPanelTab === 'notifications'
                            ? 'bg-white/20 text-white'
                            : 'bg-[color:var(--rs-accent)] text-white'
                        }`}
                      >
                        {toBengaliDigits(unreadCount)}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifPanelTab('messages')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      notifPanelTab === 'messages'
                        ? 'bg-[color:var(--rs-primary)] text-white shadow-2xs'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>মেসেজ</span>
                    {unreadDirectMessagesCount > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tabular-nums ${
                          notifPanelTab === 'messages'
                            ? 'bg-white/20 text-white'
                            : 'bg-[color:var(--rs-accent)] text-white'
                        }`}
                      >
                        {toBengaliDigits(unreadDirectMessagesCount)}
                      </span>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="বন্ধ করুন"
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {notifPanelTab === 'notifications' && unreadCount > 0 && onMarkAllNotificationsRead && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    সব পড়া হয়েছে চিহ্নিত করুন
                  </button>
                </div>
              )}
            </div>

            {notifPanelTab === 'messages' ? (
              <>
                {user.role === 'admin' ? (
                  <AdminMessengerPanel
                    adminUser={user}
                    siteName={siteName}
                    compact
                  />
                ) : (
                  <UserAdminChatPanel
                    user={user}
                    siteName={siteName}
                    adminContactEmail={adminContactEmail}
                    adminPhotoUrl={adminPhotoUrl}
                    adminDisplayName={adminDisplayName}
                    compact
                  />
                )}
                <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      if (onOpenNotificationsPage) {
                        onOpenNotificationsPage('messages');
                      } else {
                        onNavigate('notifications');
                      }
                    }}
                    className="text-xs font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer"
                  >
                    বড় স্ক্রিনে সকল মেসেজ দেখুন →
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-500">
                      এখনো কোনো নোটিফিকেশন নেই। আপনার মন্তব্যের উত্তর, পেমেন্ট আপডেট বা মেয়াদ রিমাইন্ডার এখানে দেখা যাবে।
                    </div>
                  ) : (
                    notifications.slice(0, 3).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (n.type === 'admin_message') {
                            onNotificationClick?.(n);
                            setNotifPanelTab('messages');
                            return;
                          }
                          setNotifOpen(false);
                          onNotificationClick?.(n);
                        }}
                        className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors cursor-pointer hover:bg-gray-50 ${
                          n.isRead ? 'bg-white' : 'bg-[#F3F8F4]'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            n.type === 'admin_message'
                              ? 'bg-[color:var(--rs-primary)] text-white'
                              : n.type === 'comment_reply'
                                ? 'bg-[color:var(--rs-primary)]/12 text-[color:var(--rs-primary)]'
                                : n.type === 'payment_approved'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : n.type === 'payment_rejected' || n.type === 'free_limit_reached'
                                    ? 'bg-red-100 text-red-600'
                                    : n.type === 'pro_limit_reached'
                                      ? 'bg-amber-100 text-[#9A6E04]'
                                      : n.type === 'plan_expiry_reminder'
                                        ? 'bg-orange-100 text-orange-700'
                                        : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {n.type === 'admin_message' ? (
                            <MessageCircle className="w-4 h-4" />
                          ) : n.type === 'comment_reply' ? (
                            <MessageSquare className="w-4 h-4" />
                          ) : n.type === 'payment_approved' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : n.type === 'payment_rejected' ? (
                            <XCircle className="w-4 h-4" />
                          ) : n.type === 'free_limit_reached' || n.type === 'plan_expiry_reminder' ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : n.type === 'pro_limit_reached' ? (
                            <Crown className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#1A1A1A] truncate">{n.title}</p>
                            {!n.isRead && (
                              <span className="text-[10px] font-bold text-[color:var(--rs-accent)] shrink-0">নতুন</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-0.5 line-clamp-2 leading-relaxed">
                            {n.message}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-1">{formatNotifTime(n.createdAt)}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      if (onOpenNotificationsPage) {
                        onOpenNotificationsPage('notifications');
                      } else {
                        onNavigate('notifications');
                      }
                    }}
                    className="text-xs font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer"
                  >
                    সকল নোটিফিকেশন দেখুন →
                  </button>
                </div>
              </>
            )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Expandable Search Bar */}
        <AnimatePresence initial={false}>
          {mobileSearchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden overflow-hidden border-t border-gray-100 bg-white"
            >
              <div className="px-3 pb-3">
                <div className="relative mt-2">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={mobileSearchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      if (activeTab !== 'home' && activeTab !== 'recipes') {
                        onNavigate('recipes');
                      }
                    }}
                    placeholder="রেসিপি খুঁজুন (যেমন: বিরিয়ানি, ইলিশ)..."
                    className="w-full pl-10 pr-9 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)] transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-[310px] max-w-[84vw] bg-white h-full shadow-2xl rounded-r-[22px] flex flex-col z-10 overflow-hidden will-change-transform"
            >
              {/* Top: logo + close */}
              <div className="flex items-center justify-between px-4 pt-4 pb-3">
                <BrandMark siteName={siteName} compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="মেনু বন্ধ করুন"
                  className="w-[38px] h-[38px] rounded-xl bg-[#F5F5F4] flex items-center justify-center active:scale-95 transition-transform"
                >
                  <X className="w-5 h-5 text-[#1A1A1A]" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-4">
                {/* Profile card */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (user) onNavigate('profile');
                    else onOpenAuth('profile');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl border border-[color:var(--rs-primary)]/15 bg-[color:var(--rs-primary)]/[0.06] text-left active:scale-[0.99] transition-transform"
                >
                  <span className="w-11 h-11 rounded-full bg-[color:var(--rs-primary)] text-white flex items-center justify-center shrink-0 overflow-hidden">
                    {user?.photoURL ? (
                      <img src={user.photoURL} alt={user.displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-5 h-5 fill-white" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-[#1F1A14] truncate">
                      {user ? user.displayName : 'লগইন / নতুন একাউন্ট'}
                    </span>
                    <span className="block text-[12px] text-[#6B7280] truncate">
                      {user ? 'আমার প্রোফাইল দেখুন' : 'প্রিয় রেসিপি সব জায়গায় একসাথে'}
                    </span>
                    {user && (
                      <span className="block font-numeral-bn text-[11px] font-semibold text-[color:var(--rs-primary)] truncate tabular-nums mt-0.5">
                        {drawerQuotaText}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[color:var(--rs-primary)] shrink-0" />
                </button>

                {/* Segmented tabs */}
                <div className="mt-4 p-1 rounded-[14px] bg-[#F4F2EE] grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'cats', label: 'ক্যাটাগরি', icon: LayoutGrid },
                      { id: 'links', label: 'প্রয়োজনীয় লিংক', icon: Link2 },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const on = drawerTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDrawerTab(t.id)}
                        className={`h-9 rounded-[11px] inline-flex items-center justify-center gap-1.5 text-[13px] font-bold transition-colors ${
                          on ? 'bg-white text-[color:var(--rs-primary)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]' : 'text-[#6B7280]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {drawerTab === 'cats' ? (
                  <div className="mt-3 space-y-2">
                    {[
                      { id: '__all', name: 'সব রেসিপি', count: recipes.length, all: true, iconKey: undefined as string | undefined, iconImageUrl: undefined as string | undefined },
                      ...categories
                        .filter((c) => c.isActive !== false)
                        .map((c) => ({ id: c.id, name: c.name, count: countCategoryRecipes(c.name), all: false, iconKey: c.iconKey, iconImageUrl: c.iconImageUrl })),
                    ].map((row) => {
                      const on =
                        activeTab === 'recipes' &&
                        (row.all ? selectedCategory === 'সব' : selectedCategory.trim() === row.name.trim());
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onSelectCategory?.(row.all ? 'সব' : row.name);
                          }}
                          className={`relative w-full flex items-center gap-3 pl-3 pr-2.5 py-2 rounded-2xl border text-left overflow-hidden active:scale-[0.99] transition-transform ${
                            on ? 'bg-[#FBEDEA] border-[color:var(--rs-accent)]/50' : 'bg-white border-[#F0EEEA]'
                          }`}
                        >
                          {on && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[color:var(--rs-accent)]" />}
                          <span
                            className={`w-[34px] h-[34px] rounded-[10px] flex items-center justify-center shrink-0 ${
                              row.all ? 'bg-[color:var(--rs-primary)] text-white' : 'bg-white border border-[#ECE8E1]'
                            }`}
                          >
                            {row.all ? (
                              <UtensilsCrossed className="w-[17px] h-[17px]" />
                            ) : (
                              <CategoryIcon iconKey={row.iconKey} iconImageUrl={row.iconImageUrl} name={row.name} size="sm" className="w-6! h-6!" />
                            )}
                          </span>
                          <span className={`flex-1 min-w-0 text-[14px] truncate ${on ? 'font-bold text-[color:var(--rs-accent)]' : 'font-semibold text-[#1F1A14]'}`}>
                            {row.name}
                          </span>
                          {on ? (
                            <HereTag color="var(--rs-accent)" />
                          ) : (
                            <span className="font-numeral-bn px-2 py-0.5 rounded-full bg-[#F1EEE8] text-[11px] font-semibold text-[#6B7280] tabular-nums shrink-0">
                              {toBengaliDigits(row.count)}টি
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-[#C9C2B6] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {drawerLinks.map((item) => {
                      const Icon = item.icon;
                      const on = Boolean(item.active);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            item.go();
                          }}
                          className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl border text-left active:scale-[0.99] transition-transform ${
                            on
                              ? 'bg-[color:var(--rs-primary)]/[0.07] border-[color:var(--rs-primary)]/35'
                              : 'bg-[#FAF9F7] border-[#F0EEEA]'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                              on
                                ? 'bg-[color:var(--rs-primary)] border-[color:var(--rs-primary)] text-white'
                                : 'bg-white border-[#E7E5E0] text-[color:var(--rs-accent)]'
                            }`}
                          >
                            <Icon className="w-[17px] h-[17px]" strokeWidth={1.9} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className={`block text-[14.5px] leading-tight truncate ${on ? 'font-bold text-[color:var(--rs-primary)]' : 'font-semibold text-[#1F1A14]'}`}>
                              {item.label}
                            </span>
                            <span className="block text-[11.5px] text-[#6B7280] mt-0.5 truncate">{item.subtitle}</span>
                          </span>
                          {item.badge ? (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[color:var(--rs-accent)] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums shrink-0">
                              {item.badge > 9 ? '৯+' : toBengaliDigits(item.badge)}
                            </span>
                          ) : on ? (
                            <HereTag color="var(--rs-primary)" />
                          ) : null}
                          <ChevronRight className={`w-4 h-4 shrink-0 ${on ? 'text-[color:var(--rs-primary)]' : 'text-[#C9C2B6]'}`} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom: logout / login */}
              <div className="px-4 pt-3 pb-5 border-t border-[#F0EEEA]">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full h-11 flex items-center justify-center gap-2 rounded-[14px] border border-[color:var(--rs-accent)]/25 bg-[color:var(--rs-accent)]/[0.04] text-[14px] font-bold text-[color:var(--rs-accent)] active:scale-[0.99] transition-transform"
                  >
                    <LogOut className="w-4 h-4" />
                    লগআউট
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full h-11 rounded-[14px] bg-[color:var(--rs-primary)] text-white text-[14px] font-bold active:scale-[0.99] transition-transform"
                  >
                    লগইন / নিবন্ধন করুন
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
