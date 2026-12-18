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
  Crown,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Search,
  ShieldCheck,
  User as UserIcon,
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

  const handleMobileNav = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
  };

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

        {/* Mobile Header (matches reference mobile top bar) */}
        <div className="flex md:hidden items-center justify-between px-3 h-12">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setMobileSearchOpen(false);
                setMobileMenuOpen(true);
              }}
              aria-label="মেনু খুলুন"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#1A1A1A] rounded-lg active:bg-gray-100 active:scale-92 transition-transform duration-150"
            >
              <Menu className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setMobileSearchOpen((prev) => !prev);
              }}
              aria-label="খুঁজুন"
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg active:bg-gray-100 active:scale-92 transition-all duration-150 ${
                mobileSearchOpen ? 'text-[color:var(--rs-primary)] bg-[color:var(--rs-primary)]/8' : 'text-[#1A1A1A]'
              }`}
            >
              {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center justify-center active:scale-97 transition-transform duration-150"
          >
            <BrandMark siteName={siteName} compact />
          </button>

          <div className="flex items-center gap-0.5">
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
                  className="w-8 h-8 rounded-full object-cover border border-gray-200"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#222222] text-white flex items-center justify-center">
                  <UserIcon className="w-4 h-4" />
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
              className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col justify-between p-5 z-10 overflow-y-auto will-change-transform"
            >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <BrandMark siteName={siteName} compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="মেনু বন্ধ করুন"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-gray-100 active:scale-90 transition-transform duration-150"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4">
                <p className="px-1.5 text-[11px] font-bold text-gray-400 tracking-wide mb-2">
                  প্রয়োজনীয় লিংক
                </p>
                <div className="space-y-2">
                  {MOBILE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleMobileNav(item.id)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] ${
                          isActive
                            ? 'border-[color:var(--rs-primary)]/30 bg-[#F3F8F4] text-[color:var(--rs-primary)]'
                            : 'border-gray-100 bg-[color:var(--rs-soft-bg)]/70 hover:bg-[color:var(--rs-soft-bg)] hover:border-gray-200 text-[#1A1A1A]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                              isActive
                                ? 'bg-[color:var(--rs-primary)] border-[color:var(--rs-primary)] text-white'
                                : 'bg-white border-gray-200/80 text-[color:var(--rs-accent)]'
                            }`}
                          >
                            <Icon className="w-[17px] h-[17px]" strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-[14.5px] leading-tight ${
                                isActive ? 'font-bold text-[color:var(--rs-primary)]' : 'font-semibold text-[#1A1A1A]'
                              }`}
                            >
                              {item.label}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[color:var(--rs-primary)]' : 'text-gray-300'
                          }`}
                        />
                      </button>
                    );
                  })}

                  {(user?.role === 'admin' || user?.role === 'moderator') && (
                    <button
                      type="button"
                      onClick={() => handleMobileNav('admin')}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border text-left transition-all ${
                        activeTab === 'admin'
                          ? 'border-[color:var(--rs-primary)] bg-[color:var(--rs-primary)] text-white'
                          : 'border-[color:var(--rs-primary)]/20 bg-[color:var(--rs-primary)]/8 text-[color:var(--rs-primary)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            activeTab === 'admin'
                              ? 'bg-white/15 text-white'
                              : 'bg-white text-[color:var(--rs-primary)] border border-[color:var(--rs-primary)]/15'
                          }`}
                        >
                          <ShieldCheck className="w-[17px] h-[17px]" strokeWidth={1.75} />
                        </span>
                        <span className="text-[14.5px] font-semibold">
                          {user.role === 'admin' ? 'এডমিন প্যানেল' : 'মোডারেটর প্যানেল'}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-70" />
                    </button>
                  )}
                </div>
              </div>

              {categories.filter((c) => c.isActive !== false).length > 0 && (
                <div className="mt-5 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between px-1 mb-3">
                    <p className="text-xs font-bold text-gray-600">রেসিপি ক্যাটাগরি</p>
                    <span className="font-numeral-bn text-[11px] font-semibold text-[color:var(--rs-primary)] bg-[color:var(--rs-primary)]/8 px-2 py-0.5 rounded-full tabular-nums">
                      {toBengaliDigits(categories.filter((c) => c.isActive !== false).length)}টি
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {categories
                      .filter((c) => c.isActive !== false)
                      .map((cat) => {
                        const isSelected = selectedCategory === cat.name && activeTab === 'recipes';
                        const recipeCount = countCategoryRecipes(cat.name);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              onSelectCategory?.(cat.name);
                            }}
                            className={`flex flex-col items-center justify-center gap-2 p-3 rounded-2xl border text-center transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                              isSelected
                                ? 'bg-[#FDF2F0] border-[color:var(--rs-accent)]/45 ring-1 ring-[color:var(--rs-accent)]/20 shadow-2xs'
                                : 'bg-[#FAF8F5] hover:bg-[#FDF4F1] border-gray-100 hover:border-[#E8C6BD]'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                isSelected
                                  ? 'bg-white border-[color:var(--rs-accent)]/20 shadow-2xs'
                                  : 'bg-white border-gray-200/70'
                              }`}
                            >
                              <CategoryIcon
                                iconKey={cat.iconKey}
                                iconImageUrl={cat.iconImageUrl}
                                name={cat.name}
                                size="sm"
                              />
                            </span>
                            <div className="w-full min-w-0">
                              <p
                                className={`text-[12.5px] leading-snug break-words ${
                                  isSelected
                                    ? 'font-semibold text-[color:var(--rs-accent)]'
                                    : 'font-medium text-[#1A1A1A]'
                                }`}
                              >
                                {cat.name}
                              </p>
                              <p
                                className={`font-numeral-bn text-[11px] font-semibold mt-0.5 tabular-nums ${
                                  isSelected ? 'text-[color:var(--rs-accent)]/85' : 'text-[color:var(--rs-primary)]'
                                }`}
                              >
                                {toBengaliDigits(recipeCount)}টি রেসিপি
                              </p>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-gray-100">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 px-2">
                    <div className="w-9 h-9 rounded-full bg-[color:var(--rs-primary)] text-white flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        user.displayName.charAt(0)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{user.displayName}</p>
                      <p className="font-numeral-bn text-xs font-medium text-[color:var(--rs-primary)] leading-snug tabular-nums">
                        {(() => {
                          if (user.role === 'admin') {
                            return 'এডমিন · সীমাহীন রেসিপি';
                          }
                          const paidActive = isPaidPlanActive(user);
                          const freeUsed = Math.min(
                            freeUsedCount ?? getUserFreeUnlockedIds(user).length,
                            freeQuotaLimit
                          );
                          const premUsed =
                            premiumUsedCount ?? getUserPremiumUnlockedIds(user).length;
                          const premTotal =
                            premiumQuotaLimit ?? getUserPremiumQuota(user);

                          if (paidActive) {
                            const planLabel =
                              user.subscriptionPlan === 'pro' ? 'প্রো প্ল্যান' : 'স্ট্যান্ডার্ড প্ল্যান';
                            return `${planLabel} · কোটা: ${toBengaliDigits(premUsed)}/${toBengaliDigits(premTotal)} টি`;
                          }
                          if (user.subscriptionPlan === 'pro' || user.subscriptionPlan === 'standard') {
                            const planLabel =
                              user.subscriptionPlan === 'pro'
                                ? 'প্রো প্ল্যান (মেয়াদ শেষ)'
                                : 'স্ট্যান্ডার্ড প্ল্যান (মেয়াদ শেষ)';
                            return `${planLabel} · কোটা: ${toBengaliDigits(premUsed)}/${toBengaliDigits(premTotal)} টি`;
                          }
                          return `বেসিক (ফ্রি) · কোটা: ${toBengaliDigits(freeUsed)}/${toBengaliDigits(freeQuotaLimit)} টি`;
                        })()}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <LogOut className="w-4 h-4" />
                    লগআউট করুন
                  </button>
                </div>
              ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full py-2.5 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-semibold active:scale-[0.98] transition-transform duration-150"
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
