import {
  BookOpen,
  Crown,
  Home,
  Lock,
  Mail,
  Palette,
  Plus,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type { Recipe } from '../../../src/types';
import { toBn } from '../bridge';
import { formatTaka } from '../finance';

export interface DashboardCounts {
  members: number | null;
  premium: number | null;
  pendingPayments: number | null;
  unreadMessages: number | null;
  /** Approved payments, in taka: all time and this month. */
  incomeTotal: number | null;
  incomeThisMonth: number | null;
}

interface DashboardProps {
  recipes: Recipe[];
  counts: DashboardCounts;
  onGo: (id: string) => void;
}

const num = (n: number | null) => (n === null ? '…' : toBn(n));

export function Dashboard({ recipes, counts, onGo }: DashboardProps) {
  const premiumRecipes = recipes.filter((r) => r.isPremium).length;
  const freeRecipes = recipes.length - premiumRecipes;

  const cards = [
    { label: 'মোট রেসিপি', value: num(recipes.length), sub: `ফ্রি ${toBn(freeRecipes)} · প্রিমিয়াম ${toBn(premiumRecipes)}`, icon: UtensilsCrossed, go: 'recipes' },
    { label: 'মোট সদস্য', value: num(counts.members), sub: 'নিবন্ধিত সব অ্যাকাউন্ট', icon: Users, go: 'members-all' },
    { label: 'প্রিমিয়াম সদস্য', value: num(counts.premium), sub: 'চালু থাকা প্ল্যান', icon: Crown, go: 'members-premium' },
    { label: 'অনুমোদনের অপেক্ষায়', value: num(counts.pendingPayments), sub: 'পেমেন্ট দেখে অনুমোদন দিন', icon: UserCheck, go: 'members-pending', alert: (counts.pendingPayments || 0) > 0 },
    { label: 'না-পড়া বার্তা', value: num(counts.unreadMessages), sub: 'যোগাযোগ ফর্ম থেকে', icon: Mail, go: 'messages', alert: (counts.unreadMessages || 0) > 0 },
    {
      label: 'মোট আয়',
      value: counts.incomeTotal === null ? '…' : formatTaka(counts.incomeTotal),
      sub:
        counts.incomeThisMonth === null
          ? 'অনুমোদিত পেমেন্ট থেকে'
          : `এই মাসে ${formatTaka(counts.incomeThisMonth)} · চাপলে খরচের হিসাব`,
      icon: Wallet,
      go: 'finance',
    },
  ];

  const shortcuts = [
    { label: 'নতুন রেসিপি যোগ করুন', icon: Plus, go: 'recipes' },
    { label: 'টিপস বা ব্লগ লিখুন', icon: BookOpen, go: 'content' },
    { label: 'সাইটের রং ও লোগো', icon: Palette, go: 'theme' },
    { label: 'হোম পেজ ও ব্যানার', icon: Home, go: 'home' },
  ];

  const latest = recipes.slice(0, 6);

  return (
    <div className="px-6 py-6 space-y-6 max-w-[1400px]">
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onGo(c.go)}
              className="text-left bg-white rounded-2xl border border-gray-200 p-5 hover:border-[color:var(--rs-primary)]/40 hover:shadow-sm transition"
            >
              <div className="flex items-start justify-between">
                <p className="text-sm text-gray-500">{c.label}</p>
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    c.alert ? 'bg-[color:var(--rs-accent)]/10 text-[color:var(--rs-accent)]' : 'bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
              </div>
              <p className={`mt-2 text-3xl font-bold ${c.alert ? 'text-[color:var(--rs-accent)]' : 'text-gray-900'}`}>{c.value}</p>
              <p className="mt-1 text-xs text-gray-500">{c.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
        <section className="bg-white rounded-2xl border border-gray-200">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-display-bn text-base font-bold text-gray-900">সাম্প্রতিক রেসিপি</h2>
            <button type="button" onClick={() => onGo('recipes')} className="text-sm text-[color:var(--rs-primary)] hover:underline">
              সব দেখুন
            </button>
          </div>
          <ul className="divide-y divide-gray-100">
            {latest.length === 0 && <li className="px-5 py-6 text-sm text-gray-500">এখনো কোনো রেসিপি নেই।</li>}
            {latest.map((r) => (
              <li key={r.id} className="px-5 py-3 flex items-center gap-3">
                <img src={r.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{r.title}</p>
                  <p className="text-xs text-gray-500 truncate">{r.category}</p>
                </div>
                {r.isPremium ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                    <Lock className="w-3 h-3" /> প্রিমিয়াম
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">ফ্রি</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-display-bn text-base font-bold text-gray-900 mb-3">দ্রুত কাজ</h2>
          <div className="space-y-2">
            {shortcuts.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => onGo(s.go)}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl bg-[color:var(--rs-soft-bg)] border border-gray-100 hover:border-[color:var(--rs-primary)]/40 text-sm text-gray-800"
                >
                  <Icon className="w-[18px] h-[18px] text-[color:var(--rs-primary)]" />
                  {s.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
