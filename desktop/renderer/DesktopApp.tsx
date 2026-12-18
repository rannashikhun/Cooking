import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  Crown,
  ExternalLink,
  FolderTree,
  Home,
  Loader2,
  LogOut,
  Mail,
  Palette,
  PiggyBank,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Type,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { auth, db } from '../../src/firebase';
import { AdminPanel, type AdminTab, type MemberFilterView } from '../../src/components/AdminPanel';
import {
  isPaidPlanActive,
  sortByNewestCreatedAt,
  sortByOrderIndexAsc,
  sortRecipesNewestFirst,
  syncUserProfile,
} from '../../src/services/firestoreService';
import type {
  BlogPost,
  CookingTip,
  Recipe,
  RecipeCategory,
  SiteSettings,
  SubscriptionOrder,
  SubscriptionPlan,
  UserProfile,
} from '../../src/types';
import { SEED_SETTINGS } from '../../src/data/seedData';
import { useSiteTheme } from '../../src/utils/siteTheme';
import { LoginScreen } from './LoginScreen';
import { openSite } from './bridge';
import { Dashboard, type DashboardCounts } from './sections/Dashboard';
import { ThemeSection } from './sections/ThemeSection';
import { HomeSection } from './sections/HomeSection';
import { FinanceSection } from './sections/FinanceSection';
import { AppCustomizeSection } from './sections/AppCustomizeSection';
import { currentMonthKey, incomeFromOrders, monthKeyOfMs, sum } from './finance';

type CustomSection = 'dashboard' | 'theme' | 'home' | 'finance' | 'app';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  custom?: CustomSection;
  tab?: AdminTab;
  memberView?: MemberFilterView;
  adminOnly?: boolean;
  sitePath?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    title: 'শুরু',
    items: [{ id: 'dashboard', label: 'ড্যাশবোর্ড', icon: BarChart3, custom: 'dashboard', adminOnly: true }],
  },
  {
    title: 'কনটেন্ট',
    items: [
      { id: 'recipes', label: 'রেসিপি', icon: UtensilsCrossed, tab: 'recipes', sitePath: 'recipes' },
      { id: 'categories', label: 'ক্যাটাগরি', icon: FolderTree, tab: 'categories', sitePath: 'recipes' },
      { id: 'content', label: 'টিপস ও ব্লগ', icon: BookOpen, tab: 'content', sitePath: 'tips' },
    ],
  },
  {
    title: 'সদস্য ও পেমেন্ট',
    items: [
      { id: 'members-all', label: 'সব সদস্য', icon: Users, tab: 'users', memberView: 'all', adminOnly: true },
      { id: 'members-premium', label: 'প্রিমিয়াম সদস্য', icon: Crown, tab: 'users', memberView: 'premium', adminOnly: true },
      { id: 'members-pending', label: 'পেমেন্ট অনুমোদন', icon: UserCheck, tab: 'users', memberView: 'pending', adminOnly: true },
      { id: 'plans', label: 'সাবস্ক্রিপশন প্ল্যান', icon: CreditCard, tab: 'plans', adminOnly: true, sitePath: 'pricing' },
      { id: 'finance', label: 'আয় ও খরচ', icon: PiggyBank, custom: 'finance', adminOnly: true },
    ],
  },
  {
    title: 'যোগাযোগ',
    items: [{ id: 'messages', label: 'বার্তা', icon: Mail, tab: 'messages', adminOnly: true }],
  },
  {
    title: 'সাইট সাজানো',
    items: [
      { id: 'theme', label: 'রং ও লোগো', icon: Palette, custom: 'theme', adminOnly: true },
      { id: 'home', label: 'হোম পেজ ও ব্যানার', icon: Home, custom: 'home', adminOnly: true, sitePath: '' },
      { id: 'fonts', label: 'ফন্ট', icon: Type, tab: 'fonts', adminOnly: true },
      { id: 'settings', label: 'সাইটের তথ্য ও পেমেন্ট', icon: Wallet, tab: 'settings', adminOnly: true },
    ],
  },
  {
    title: 'অ্যাপ',
    items: [{ id: 'app', label: 'অ্যাপ কাস্টমাইজ', icon: Smartphone, custom: 'app', adminOnly: true }],
  },
  {
    title: 'প্রচার',
    items: [
      { id: 'seo', label: 'SEO', icon: Search, tab: 'seo', adminOnly: true },
      { id: 'social', label: 'সোশ্যাল শেয়ার', icon: Share2, tab: 'social', adminOnly: true },
    ],
  },
  {
    title: 'নিরাপত্তা',
    items: [
      { id: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: ShieldCheck, tab: 'backup', adminOnly: true },
      { id: 'recycle', label: 'রিসাইকেল বিন', icon: Trash2, tab: 'recycle-bin', adminOnly: true },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((g) => g.items);

type AuthState =
  | { kind: 'loading' }
  | { kind: 'signed-out'; notice?: string | null }
  | { kind: 'ready'; user: UserProfile };

export function DesktopApp() {
  const [authState, setAuthState] = useState<AuthState>({ kind: 'loading' });
  useSiteTheme(); // keeps the app colours in step with the site

  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser: User | null) => {
      if (!fbUser) {
        setAuthState((prev) =>
          prev.kind === 'signed-out' ? prev : { kind: 'signed-out', notice: null }
        );
        return;
      }
      setAuthState({ kind: 'loading' });
      try {
        const profile = await syncUserProfile(fbUser);
        if (profile.role === 'admin' || profile.role === 'moderator') {
          setAuthState({ kind: 'ready', user: profile });
        } else {
          await signOut(auth);
          setAuthState({
            kind: 'signed-out',
            notice: 'এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।',
          });
        }
      } catch {
        await signOut(auth).catch(() => {});
        setAuthState({
          kind: 'signed-out',
          notice: 'অ্যাকাউন্ট যাচাই করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
        });
      }
    });
  }, []);

  if (authState.kind === 'loading') {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-[color:var(--rs-primary)]">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-sm text-gray-600">লোড হচ্ছে…</p>
      </div>
    );
  }

  if (authState.kind === 'signed-out') {
    return <LoginScreen notice={authState.notice} />;
  }

  return <AdminShell user={authState.user} />;
}

export function AdminShell({ user }: { user: UserProfile }) {
  const isAdmin = user.role === 'admin';
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<RecipeCategory[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [tips, setTips] = useState<CookingTip[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(SEED_SETTINGS as SiteSettings);
  const [counts, setCounts] = useState<DashboardCounts>({
    members: null,
    premium: null,
    pendingPayments: null,
    unreadMessages: null,
    incomeTotal: null,
    incomeThisMonth: null,
  });
  const [orders, setOrders] = useState<SubscriptionOrder[] | null>(null);

  const navGroups = useMemo(
    () =>
      NAV.map((g) => ({ ...g, items: g.items.filter((i) => isAdmin || !i.adminOnly) })).filter(
        (g) => g.items.length > 0
      ),
    [isAdmin]
  );

  const [activeId, setActiveId] = useState<string>(isAdmin ? 'dashboard' : 'recipes');
  const [lastAdminItemId, setLastAdminItemId] = useState<string>('recipes');
  const active = ALL_ITEMS.find((i) => i.id === activeId) || ALL_ITEMS[1];
  const adminItem = ALL_ITEMS.find((i) => i.id === lastAdminItemId) || ALL_ITEMS[1];

  const goTo = (id: string) => {
    const item = ALL_ITEMS.find((i) => i.id === id);
    if (!item) return;
    setActiveId(id);
    if (item.tab) setLastAdminItemId(id);
  };

  // Site data, read live like the site itself does.
  useEffect(() => {
    const unsubs = [
      onSnapshot(collection(db, 'recipes'), (snap) =>
        setRecipes(sortRecipesNewestFirst(snap.docs.map((d) => ({ ...(d.data() as Recipe), id: d.id }))))
      ),
      onSnapshot(collection(db, 'categories'), (snap) =>
        setCategories(sortByOrderIndexAsc(snap.docs.map((d) => ({ ...(d.data() as RecipeCategory), id: d.id }))))
      ),
      onSnapshot(collection(db, 'subscriptionPlans'), (snap) =>
        setPlans(sortByOrderIndexAsc(snap.docs.map((d) => ({ ...(d.data() as SubscriptionPlan), id: d.id }))))
      ),
      onSnapshot(collection(db, 'tips'), (snap) =>
        setTips(sortByNewestCreatedAt(snap.docs.map((d) => ({ ...(d.data() as CookingTip), id: d.id })), 'tip_'))
      ),
      onSnapshot(collection(db, 'blogPosts'), (snap) =>
        setBlogPosts(sortByNewestCreatedAt(snap.docs.map((d) => ({ ...(d.data() as BlogPost), id: d.id })), 'blog_'))
      ),
      onSnapshot(doc(db, 'siteSettings', 'main'), (snap) => {
        if (snap.exists()) setSiteSettings(snap.data() as SiteSettings);
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  // Numbers for the dashboard (admins only).
  useEffect(() => {
    if (!isAdmin) return;
    const unsubs = [
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const premium = snap.docs.filter((d) => {
            const u = d.data() as UserProfile;
            return u.role !== 'admin' && isPaidPlanActive(u);
          }).length;
          setCounts((c) => ({ ...c, members: snap.size, premium }));
        },
        () => {}
      ),
      onSnapshot(
        collection(db, 'subscriptionOrders'),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as SubscriptionOrder), id: d.id }));
          const income = incomeFromOrders(list);
          const month = currentMonthKey();
          setOrders(list);
          setCounts((c) => ({
            ...c,
            pendingPayments: list.filter((o) => o.status === 'pending').length,
            incomeTotal: sum(income),
            incomeThisMonth: sum(income.filter((i) => monthKeyOfMs(i.dateMs) === month)),
          }));
        },
        () => {}
      ),
      onSnapshot(
        collection(db, 'contactMessages'),
        (snap) =>
          setCounts((c) => ({
            ...c,
            unreadMessages: snap.docs.filter((d) => d.data().status === 'unread').length,
          })),
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  const badgeFor = (id: string): number | null => {
    if (id === 'members-pending') return counts.pendingPayments || null;
    if (id === 'messages') return counts.unreadMessages || null;
    return null;
  };

  const showAdminPanel = !active.custom;
  const initials = (user.displayName || user.email || 'A').trim().charAt(0).toUpperCase();

  return (
    <div className="h-full flex text-gray-800">
      {/* Sidebar */}
      <aside className="w-[248px] shrink-0 h-full flex flex-col bg-[color:var(--rs-primary-dark)] text-white">
        <div className="px-5 pt-5 pb-4 flex items-center gap-3 border-b border-white/10">
          <BrandLogo />
          <div className="min-w-0">
            <p className="font-display-bn text-lg font-bold leading-tight">রান্না শিখুন</p>
            <p className="text-[11px] text-white/60">অ্যাডমিন কন্ট্রোল</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto rs-scroll px-3 py-3 space-y-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-white/45">{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeId;
                  const badge = badgeFor(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goTo(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[14px] text-left transition-colors ${
                        isActive ? 'bg-white text-[color:var(--rs-primary-dark)] font-semibold shadow-sm' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge ? (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[color:var(--rs-accent)] text-white text-[11px] font-bold flex items-center justify-center">
                          {badge > 99 ? '৯৯+' : badge.toLocaleString('bn-BD')}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="px-4 py-3 border-t border-white/10 text-[11px] text-white/45">
          {isAdmin ? 'পূর্ণ অ্যাডমিন' : 'মডারেটর'} · সংস্করণ ১.১.০
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        <header className="h-16 shrink-0 flex items-center gap-4 px-6 bg-white border-b border-gray-200">
          <h1 className="flex-1 font-display-bn text-xl font-bold text-gray-900 truncate">{active.label}</h1>
          <button
            type="button"
            onClick={() => openSite(active.sitePath ?? '')}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
          >
            <ExternalLink className="w-4 h-4" />
            সাইট খুলুন
          </button>
          <div className="flex items-center gap-2.5 pl-4 border-l border-gray-200">
            {user.photoURL ? (
              <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-[color:var(--rs-primary)] text-white text-sm font-bold flex items-center justify-center">
                {initials}
              </span>
            )}
            <div className="leading-tight max-w-[180px]">
              <p className="text-sm font-semibold text-gray-900 truncate">{user.displayName || 'অ্যাডমিন'}</p>
              <p className="text-[11px] text-gray-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              title="লগআউট"
              className="ml-1 w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto rs-scroll bg-[#f5f6f3]">
          {active.custom === 'dashboard' && (
            <Dashboard recipes={recipes} counts={counts} onGo={goTo} />
          )}
          {active.custom === 'finance' && <FinanceSection orders={orders} />}
          {active.custom === 'app' && <AppCustomizeSection />}
          {active.custom === 'theme' && <ThemeSection />}
          {active.custom === 'home' && <HomeSection />}

          {/* One admin panel stays loaded, so its lists and drafts are kept while moving around. */}
          <div className={showAdminPanel ? 'px-6 py-5' : 'hidden'}>
            <AdminPanel
              currentUser={user}
              recipes={recipes}
              categories={categories}
              plans={plans}
              tips={tips}
              blogPosts={blogPosts}
              siteSettings={siteSettings}
              onSiteSettingsSaved={(updated) => setSiteSettings(updated)}
              onNavigate={(route) => openSite(route.page === 'home' ? '' : route.page)}
              desktopSection={{ tab: adminItem.tab || 'recipes', memberView: adminItem.memberView }}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function BrandLogo() {
  const { logoUrl } = useSiteTheme();
  return (
    <span className="w-10 h-10 rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0">
      {logoUrl ? (
        <img src={logoUrl} alt="" className="w-full h-full object-contain" />
      ) : (
        <img src="./logo-icon.png" alt="" className="w-8 h-8 object-contain" />
      )}
    </span>
  );
}

