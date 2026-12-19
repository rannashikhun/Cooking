import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Crown,
  Heart,
  Leaf,
  Lightbulb,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MessagesSquare,
  Newspaper,
  Phone,
  Receipt,
  ShieldCheck,
  User as UserIcon,
  UserPen,
} from 'lucide-react';
import type { PageRoute, Recipe, SubscriptionOrder, UserProfile } from '../types';

/**
 * Mobile profile page in the app's style (green profile card with counts, member card with quota bars,
 * "talk to admin" card and grouped menu rows). PC keeps its own profile layout.
 */

const toBn = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const PLAN_NAMES: Record<string, string> = { basic: 'বেসিক', standard: 'স্ট্যান্ডার্ড', pro: 'প্রো' };
const ORDER_STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: 'অনুমোদিত', cls: 'text-emerald-700 bg-emerald-50' },
  pending: { label: 'যাচাই চলছে', cls: 'text-[#9A6B00] bg-[#FFF6DF]' },
  rejected: { label: 'বাতিল', cls: 'text-red-600 bg-red-50' },
  revoked: { label: 'স্থগিত', cls: 'text-red-600 bg-red-50' },
};

const GREEN_CARD = 'linear-gradient(135deg, var(--rs-primary) 0%, #2D6A3A 100%)';

const MenuGroup: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2">
    {title && <p className="px-1.5 text-[12.5px] font-bold tracking-wide text-[#8A847A]">{title}</p>}
    <div className="bg-white rounded-[18px] border border-[#EFEAE2] overflow-hidden divide-y divide-[#F4F1EC]">
      {children}
    </div>
  </div>
);

const MenuRow: React.FC<{
  icon: React.ElementType;
  label: string;
  hint?: string;
  tint?: string;
  onClick: () => void;
  open?: boolean;
  expandable?: boolean;
}> = ({ icon: Icon, label, hint, tint, onClick, open, expandable }) => {
  const c = tint || 'var(--rs-primary)';
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3.5 py-3 text-left bg-white active:bg-[#FAF8F4] cursor-pointer"
    >
      <span className="relative w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 overflow-hidden">
        <span className="absolute inset-0 opacity-[0.09]" style={{ background: c }} />
        <Icon className="relative w-[19px] h-[19px]" style={{ color: c }} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-bold text-[#1F2937] leading-snug">{label}</span>
        {hint && <span className="block text-[11.5px] text-[#8A847A] leading-snug">{hint}</span>}
      </span>
      {expandable ? (
        <ChevronDown className={`w-[17px] h-[17px] text-[#C3BDB3] transition-transform ${open ? 'rotate-180' : ''}`} />
      ) : (
        <ChevronRight className="w-[17px] h-[17px] text-[#C3BDB3]" />
      )}
    </button>
  );
};

const QuotaBar: React.FC<{ label: string; used: number; total: number; light: boolean }> = ({
  label,
  used,
  total,
  light,
}) => {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  return (
    <div className="flex-1 space-y-1.5">
      <div className="flex justify-between text-[11.5px]">
        <span className={light ? 'text-white/85' : 'text-[#7A746B]'}>{label}</span>
        <span className={`font-bold ${light ? 'text-white' : 'text-[#1F2937]'}`}>
          {toBn(used)}
          {total > 0 ? `/${toBn(total)}` : ''}
        </span>
      </div>
      <div className={`h-[5px] rounded-full overflow-hidden ${light ? 'bg-white/25' : 'bg-[#EEE9E0]'}`}>
        <div
          className={`h-full rounded-full ${light ? 'bg-white' : 'bg-[color:var(--rs-primary)]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

interface MobileProfileProps {
  user: UserProfile | null;
  recipes: Recipe[];
  orders: SubscriptionOrder[];
  freeUsed: number;
  freeLimit: number;
  premiumUsed: number;
  premiumQuota: number;
  paidActive: boolean;
  expired: boolean;
  expiresDateLabel: string | null;
  contact: string;
  photoBusy: boolean;
  photoMsg: string | null;
  photoErr: string | null;
  onAvatarClick: () => void;
  onNavigate: (route: PageRoute) => void;
  onLogout: () => void;
}

export const MobileProfile: React.FC<MobileProfileProps> = ({
  user,
  recipes,
  orders,
  freeUsed,
  freeLimit,
  premiumUsed,
  premiumQuota,
  paidActive,
  expired,
  expiresDateLabel,
  contact,
  photoBusy,
  photoMsg,
  photoErr,
  onAvatarClick,
  onNavigate,
  onLogout,
}) => {
  const [open, setOpen] = useState<'history' | 'orders' | null>(null);
  const privacyUrl = `${import.meta.env.BASE_URL}privacy.html`;

  const moreGroup = (
    <MenuGroup title="আরও">
      <MenuRow icon={Lightbulb} label="রান্নার টিপস" tint="#C69214" onClick={() => onNavigate({ page: 'tips' })} />
      <MenuRow icon={Newspaper} label="ব্লগ" tint="#2563EB" onClick={() => onNavigate({ page: 'blog' })} />
      <MenuRow icon={Phone} label="যোগাযোগ ও আমাদের কথা" onClick={() => onNavigate({ page: 'contact' })} />
      <MenuRow
        icon={ShieldCheck}
        label="গোপনীয়তা নীতি"
        tint="#6B7280"
        onClick={() => window.open(privacyUrl, '_blank', 'noopener')}
      />
    </MenuGroup>
  );
  const membershipGroup = (
    <MenuGroup>
      <MenuRow
        icon={Crown}
        label="মেম্বারশিপ প্ল্যান"
        hint="প্রিমিয়াম রেসিপি খুলুন"
        tint="#C69214"
        onClick={() => onNavigate({ page: 'pricing' })}
      />
    </MenuGroup>
  );

  if (!user) {
    return (
      <section className="md:hidden bg-[#FAFAF8] px-4 pt-4 pb-8 space-y-[18px]">
        <div className="relative overflow-hidden rounded-3xl p-[22px] flex flex-col items-center gap-2.5 text-center" style={{ background: GREEN_CARD }}>
          <span className="absolute -right-8 -top-8 w-[130px] h-[130px] rounded-full bg-white/[0.08]" />
          <span className="w-[70px] h-[70px] rounded-full bg-white/15 flex items-center justify-center">
            <UserIcon className="w-[34px] h-[34px] text-white fill-white" />
          </span>
          <p className="text-[19px] font-bold text-white">স্বাগতম!</p>
          <p className="text-[13.5px] leading-[22px] text-white/90">
            লগইন করলে প্রিয় রেসিপি, প্ল্যান আর নোটিফিকেশন সব জায়গায় একসাথে থাকবে।
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'login' })}
            className="mt-1.5 inline-flex items-center gap-1.5 bg-white px-[26px] py-[11px] rounded-full text-[15px] font-bold text-[color:var(--rs-primary)] cursor-pointer"
          >
            <LogIn className="w-[18px] h-[18px]" />
            লগইন / একাউন্ট খুলুন
          </button>
        </div>
        {membershipGroup}
        {moreGroup}
      </section>
    );
  }

  const isAdmin = user.role === 'admin';
  const isStaff = isAdmin || user.role === 'moderator';
  const planName = PLAN_NAMES[user.subscriptionPlan] || user.subscriptionPlan;
  const paidExpired = expired && user.subscriptionPlan !== 'basic';
  const favCount = (user.favoriteRecipeIds || []).length;

  // Recently viewed recipes, newest first, each once.
  const recipeById = new Map(recipes.map((r) => [r.id, r]));
  const seen = new Set<string>();
  const history: Recipe[] = [];
  for (const h of user.viewedHistory || []) {
    if (seen.has(h.recipeId)) continue;
    seen.add(h.recipeId);
    const r = recipeById.get(h.recipeId);
    if (r) history.push(r);
  }
  const viewedCount = seen.size;

  const card = paidActive
    ? { bg: 'linear-gradient(135deg, #A9780A 0%, #E2B73B 100%)', text: 'text-white', sub: 'text-white/85', light: true }
    : { bg: 'linear-gradient(135deg, #FFFDF8 0%, #F6EFDF 100%)', text: 'text-[#2C1108]', sub: 'text-[#7A6F60]', light: false };

  const Stat = ({ n, label }: { n: number; label: string }) => (
    <div className="flex-1 flex flex-col items-center py-2 rounded-[14px] bg-white/[0.12]">
      <span className="text-[17px] font-bold text-white leading-tight">{toBn(n)}</span>
      <span className="text-[11px] text-white/85">{label}</span>
    </div>
  );

  return (
    <section className="md:hidden bg-[#FAFAF8] px-4 pt-4 pb-8 space-y-[18px]">
      {/* Profile card */}
      <div className="relative overflow-hidden rounded-3xl p-[18px] space-y-4" style={{ background: GREEN_CARD }}>
        <span className="absolute -right-10 -top-10 w-[150px] h-[150px] rounded-full bg-white/[0.07]" />
        <span className="absolute left-[90px] -bottom-[60px] w-[120px] h-[120px] rounded-full bg-[#F4C430]/10" />
        <div className="relative flex items-center gap-3.5">
          <button
            type="button"
            onClick={onAvatarClick}
            disabled={photoBusy}
            aria-label="প্রোফাইল ছবি বদলান"
            className="relative shrink-0 p-[3px] rounded-full bg-white/25 cursor-pointer disabled:opacity-70"
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-[68px] h-[68px] rounded-full object-cover bg-white"
              />
            ) : (
              <span className="w-[68px] h-[68px] rounded-full bg-[#EAF2EB] text-[color:var(--rs-primary)] flex items-center justify-center text-2xl font-bold">
                {(user.displayName || 'ব').charAt(0)}
              </span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center text-[color:var(--rs-primary)]">
              {photoBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
            </span>
          </button>
          <div className="flex-1 min-w-0 space-y-0.5">
            <p className="text-[18.5px] font-bold text-white truncate">{user.displayName || 'ব্যবহারকারী'}</p>
            {contact && (
              <p className="text-[12.5px] text-white/85 truncate flex items-center gap-1">
                {contact.includes('@') ? <Mail className="w-3 h-3 shrink-0" /> : <Phone className="w-3 h-3 shrink-0" />}
                <span className="truncate">{contact}</span>
              </p>
            )}
            <span className="mt-1 inline-flex items-center gap-1.5 bg-white/15 px-[9px] py-0.5 rounded-full text-[11.5px] font-bold text-white">
              {paidActive || isAdmin ? (
                <Crown className="w-[13px] h-[13px] text-[#F4C430] fill-[#F4C430]" />
              ) : (
                <Leaf className="w-3 h-3 text-[#CDE7C9] fill-[#CDE7C9]" />
              )}
              {isAdmin ? 'এডমিন' : user.role === 'moderator' ? 'মোডারেটর' : paidActive ? `${planName} সদস্য` : 'বেসিক সদস্য'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'edit-profile' })}
            aria-label="প্রোফাইল এডিট"
            className="w-[38px] h-[38px] rounded-full bg-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <UserPen className="w-[19px] h-[19px] text-[color:var(--rs-primary)]" />
          </button>
        </div>
        <div className="relative flex gap-2">
          <Stat n={favCount} label="প্রিয় রেসিপি" />
          <Stat n={viewedCount} label="দেখা রেসিপি" />
          <Stat n={premiumUsed} label="প্রিমিয়াম খোলা" />
        </div>
      </div>

      {(photoMsg || photoErr) && (
        <p
          className={`px-3 py-2.5 rounded-xl text-sm font-semibold ${
            photoErr ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-[color:var(--rs-primary)]'
          }`}
        >
          {photoErr || photoMsg}
        </p>
      )}

      {/* Member card */}
      {!isAdmin && (
        <div
          className={`relative overflow-hidden rounded-[22px] p-[18px] space-y-3.5 ${paidActive ? '' : 'border border-[#EDE3CC]'}`}
          style={{ background: card.bg }}
        >
          <Crown
            className={`absolute -right-5 -bottom-8 w-[130px] h-[130px] ${
              paidActive ? 'text-white opacity-[0.18]' : 'text-[#C69214] opacity-[0.08]'
            }`}
            fill="currentColor"
          />
          <div className="relative flex items-center gap-2.5">
            <span
              className={`w-10 h-10 rounded-[13px] flex items-center justify-center ${
                paidActive ? 'bg-white/20' : 'bg-[#FBF1D8]'
              }`}
            >
              <Crown className={`w-[22px] h-[22px] ${paidActive ? 'text-white' : 'text-[#C69214]'}`} fill="currentColor" />
            </span>
            <div className="flex-1 min-w-0">
              <p className={`text-[11.5px] tracking-wide ${card.sub}`}>সদস্য কার্ড</p>
              <p className={`text-[17px] font-bold ${card.text}`}>
                {paidActive
                  ? `${planName} প্ল্যান`
                  : paidExpired
                    ? `${planName} প্ল্যানের মেয়াদ শেষ`
                    : 'বেসিক (ফ্রি) প্ল্যান'}
              </p>
            </div>
            {paidActive && expiresDateLabel && (
              <div className="text-right">
                <p className={`text-[10.5px] ${card.sub}`}>মেয়াদ</p>
                <p className={`text-[12.5px] font-bold ${card.text}`}>{expiresDateLabel}</p>
              </div>
            )}
          </div>
          <div className="relative flex gap-3.5">
            <QuotaBar label="ফ্রি রেসিপি" used={Math.min(freeUsed, freeLimit)} total={freeLimit} light={card.light} />
            <QuotaBar label="প্রিমিয়াম" used={premiumUsed} total={premiumQuota} light={card.light} />
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'pricing' })}
            className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer ${
              paidActive ? 'bg-white text-[#8A6206]' : 'bg-[#C69214] text-white'
            }`}
          >
            <Crown className="w-[15px] h-[15px]" fill="currentColor" />
            {paidActive ? 'প্ল্যান আপগ্রেড / কোটা বাড়ান' : paidExpired ? 'প্ল্যান রিনিউ করুন' : 'প্রিমিয়াম প্ল্যান দেখুন'}
          </button>
        </div>
      )}

      {/* Talk to admin */}
      <button
        type="button"
        onClick={() => onNavigate({ page: 'notifications', tab: 'messages' })}
        className="w-full flex items-center gap-3.5 p-4 rounded-[20px] bg-[#F1F6EF] border border-[color:var(--rs-primary)]/15 text-left cursor-pointer active:opacity-90"
      >
        <span className="w-[52px] h-[52px] rounded-[18px] flex items-center justify-center shrink-0" style={{ background: GREEN_CARD }}>
          <MessagesSquare className="w-[25px] h-[25px] text-white" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15.5px] font-bold text-[#1F2937]">এডমিনের সাথে কথা বলুন</span>
          <span className="block text-[12.5px] leading-[19px] text-[#5B6B5E]">
            রেসিপি, পেমেন্ট বা যেকোনো প্রশ্নে সরাসরি বার্তা পাঠান
          </span>
        </span>
        <span className="w-[34px] h-[34px] rounded-full bg-white flex items-center justify-center shrink-0">
          <ArrowRight className="w-[17px] h-[17px] text-[color:var(--rs-primary)]" />
        </span>
      </button>

      <MenuGroup title="আমার রান্নাঘর">
        <MenuRow icon={Heart} label="প্রিয় রেসিপি" tint="#E0245E" onClick={() => onNavigate({ page: 'favorites' })} />
        <MenuRow
          icon={Clock}
          label="সম্প্রতি দেখা রেসিপি"
          tint="#7C3AED"
          expandable
          open={open === 'history'}
          onClick={() => setOpen(open === 'history' ? null : 'history')}
        />
        {open === 'history' && (
          <div className="bg-[#FBFAF8] px-3 py-2.5 space-y-2">
            {history.length === 0 ? (
              <p className="text-[13px] text-[#8A847A] text-center py-3">এখনো কোনো রেসিপি দেখা হয়নি।</p>
            ) : (
              history.slice(0, 12).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onNavigate({ page: 'recipe-detail', id: r.id })}
                  className="w-full flex items-center gap-3 p-2 rounded-xl bg-white border border-[#F0ECE5] text-left cursor-pointer"
                >
                  <img src={r.imageUrl} alt={r.title} className="w-12 h-12 rounded-lg object-cover bg-[#F3F1ED] shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] font-bold text-[#1F2937] truncate">{r.title}</span>
                    <span className="block text-[11.5px] text-[#8A847A]">
                      {r.category}
                      {r.isPremium ? ' · প্রিমিয়াম' : ' · ফ্রি'}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C3BDB3] shrink-0" />
                </button>
              ))
            )}
          </div>
        )}
        <MenuRow
          icon={Receipt}
          label="আমার অর্ডার"
          hint={orders.length ? `${toBn(orders.length)}টি লেনদেন` : undefined}
          tint="#0EA5E9"
          expandable
          open={open === 'orders'}
          onClick={() => setOpen(open === 'orders' ? null : 'orders')}
        />
        {open === 'orders' && (
          <div className="bg-[#FBFAF8] px-3 py-2.5 space-y-2">
            {orders.length === 0 ? (
              <p className="text-[13px] text-[#8A847A] text-center py-3">এখনো কোনো পেমেন্ট জমা দেওয়া হয়নি।</p>
            ) : (
              orders.map((o) => {
                const st = ORDER_STATUS[o.status] || { label: o.status, cls: 'text-gray-600 bg-gray-100' };
                return (
                  <div key={o.id} className="p-3 rounded-xl bg-white border border-[#F0ECE5] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[#1F2937]">
                        {o.planName === 'Basic' ? 'বেসিক' : o.planName} প্ল্যান
                      </span>
                      <span className="text-[14px] font-bold text-[color:var(--rs-primary)]">{toBn(o.amount)} টাকা</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[#8A847A] break-all">
                        {o.paymentMethod} · TxID: {o.transactionId || '-'}
                      </span>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold ${st.cls}`}>{st.label}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
        <MenuRow icon={UserPen} label="প্রোফাইল এডিট" onClick={() => onNavigate({ page: 'edit-profile' })} />
        {isStaff && (
          <MenuRow
            icon={ShieldCheck}
            label={isAdmin ? 'এডমিন প্যানেল' : 'মোডারেটর প্যানেল'}
            tint="#B45309"
            onClick={() => onNavigate({ page: 'admin' })}
          />
        )}
      </MenuGroup>

      {isAdmin && membershipGroup}
      {moreGroup}

      <MenuGroup title="একাউন্ট">
        <MenuRow
          icon={LogOut}
          label="লগআউট"
          tint="#374151"
          onClick={() => {
            if (window.confirm('আপনি কি লগআউট করতে চান?')) onLogout();
          }}
        />
      </MenuGroup>
    </section>
  );
};
