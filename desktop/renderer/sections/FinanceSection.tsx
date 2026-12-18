import { useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import type { SubscriptionOrder } from '../../../src/types';
import {
  EXPENSE_AMOUNT_MAX,
  EXPENSE_NOTE_MAX,
  addExpense,
  currentMonthKey,
  deleteExpense,
  formatTaka,
  incomeFromOrders,
  monthKeyOfMs,
  subscribeExpenses,
  sum,
  todayIso,
  updateExpense,
  type ExpenseEntry,
} from '../finance';
import { toBn } from '../bridge';
import { Card, saveErrorText } from './ui';

const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_BN[(m || 1) - 1]} ${toBn(y)}`;
};

const dateLabel = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${toBn(d)} ${MONTHS_BN[m - 1]} ${toBn(y)}`;
};

const msLabel = (ms: number) => {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${toBn(d.getDate())} ${MONTHS_BN[d.getMonth()]} ${toBn(d.getFullYear())}`;
};

type ExpensesState =
  | { kind: 'loading' }
  | { kind: 'ready'; list: ExpenseEntry[] }
  | { kind: 'blocked' }
  | { kind: 'error' };

interface FormState {
  editingId: string | null;
  amount: string;
  date: string;
  note: string;
}

const emptyForm = (): FormState => ({ editingId: null, amount: '', date: todayIso(), note: '' });

const toAsciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

export function FinanceSection({ orders }: { orders: SubscriptionOrder[] | null }) {
  const [expenses, setExpenses] = useState<ExpensesState>({ kind: 'loading' });
  const [period, setPeriod] = useState<string>('all'); // 'all' or 'YYYY-MM'
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(
    () =>
      subscribeExpenses(
        (list) => setExpenses({ kind: 'ready', list }),
        (code) => setExpenses(code === 'permission-denied' ? { kind: 'blocked' } : { kind: 'error' })
      ),
    []
  );

  const income = useMemo(() => incomeFromOrders(orders || []), [orders]);
  const expenseList = expenses.kind === 'ready' ? expenses.list : [];

  // Months that have any income or expense, newest first, plus this month.
  const months = useMemo(() => {
    const set = new Set<string>([currentMonthKey()]);
    income.forEach((i) => i.dateMs && set.add(monthKeyOfMs(i.dateMs)));
    expenseList.forEach((e) => e.date && set.add(e.date.slice(0, 7)));
    return [...set].sort().reverse();
  }, [income, expenseList]);

  const inPeriodIncome = period === 'all' ? income : income.filter((i) => monthKeyOfMs(i.dateMs) === period);
  const inPeriodExpenses = period === 'all' ? expenseList : expenseList.filter((e) => e.date.startsWith(period));
  const incomeTotal = sum(inPeriodIncome);
  const expenseTotal = sum(inPeriodExpenses);
  const profit = incomeTotal - expenseTotal;
  const periodText = period === 'all' ? 'শুরু থেকে এ পর্যন্ত' : monthLabel(period);

  const startEdit = (e: ExpenseEntry) => {
    setMsg(null);
    setForm({ editingId: e.id, amount: String(e.amount), date: e.date || todayIso(), note: e.note });
  };

  const submit = async () => {
    setMsg(null);
    const amount = Number(toAsciiDigits(form.amount).replace(/,/g, '').trim());
    if (!Number.isFinite(amount) || amount <= 0) {
      setMsg({ tone: 'err', text: 'টাকার পরিমাণ লিখুন, ০-এর বেশি।' });
      return;
    }
    if (amount > EXPENSE_AMOUNT_MAX) {
      setMsg({ tone: 'err', text: 'পরিমাণটা অনেক বড়। আবার দেখুন।' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setMsg({ tone: 'err', text: 'তারিখ বাছুন।' });
      return;
    }
    const note = form.note.trim();
    if (!note) {
      setMsg({ tone: 'err', text: 'কী বাবদ খরচ, এক লাইনে লিখুন।' });
      return;
    }
    setBusy(true);
    try {
      const input = { amount: Math.round(amount * 100) / 100, date: form.date, note };
      if (form.editingId) {
        await updateExpense(form.editingId, input);
        setMsg({ tone: 'ok', text: 'খরচটা বদলানো হয়েছে।' });
      } else {
        await addExpense(input);
        setMsg({ tone: 'ok', text: 'খরচ লেখা হয়েছে।' });
      }
      setForm(emptyForm());
    } catch (e) {
      setMsg({ tone: 'err', text: saveErrorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e: ExpenseEntry) => {
    if (!window.confirm(`"${e.note}" (${formatTaka(e.amount)}) খরচটা মুছে ফেলবেন? এটা আর ফেরত আনা যাবে না।`)) return;
    setMsg(null);
    try {
      await deleteExpense(e.id);
      if (form.editingId === e.id) setForm(emptyForm());
      setMsg({ tone: 'ok', text: 'খরচটা মুছে ফেলা হয়েছে।' });
    } catch (err) {
      setMsg({ tone: 'err', text: saveErrorText(err) });
    }
  };

  const inputCls =
    'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[color:var(--rs-primary)]/30 focus:border-[color:var(--rs-primary)]';

  const stats = [
    { label: 'মোট আয়', value: orders === null ? '…' : formatTaka(incomeTotal), sub: `অনুমোদিত পেমেন্ট ${toBn(inPeriodIncome.length)}টি`, icon: TrendingUp, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'মোট খরচ', value: expenses.kind === 'ready' ? formatTaka(expenseTotal) : '…', sub: `খরচ ${toBn(inPeriodExpenses.length)}টি`, icon: TrendingDown, tone: 'text-[color:var(--rs-accent)] bg-[color:var(--rs-accent)]/10' },
    { label: profit < 0 ? 'ক্ষতি' : 'লাভ (আয় − খরচ)', value: orders === null || expenses.kind !== 'ready' ? '…' : formatTaka(Math.abs(profit)), sub: periodText, icon: Wallet, tone: 'text-[color:var(--rs-primary)] bg-[color:var(--rs-primary)]/10', loss: profit < 0 },
  ];

  return (
    <div className="px-6 py-6 space-y-6 max-w-[1400px]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-gray-600">হিসাব দেখুন:</span>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="h-9 rounded-lg border border-gray-300 px-2 text-sm bg-white"
        >
          <option value="all">শুরু থেকে এ পর্যন্ত</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-5">
              <div className="flex items-start justify-between">
                <p className="text-sm text-gray-500">{s.label}</p>
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.tone}`}>
                  <Icon className="w-[18px] h-[18px]" />
                </span>
              </div>
              <p className={`mt-2 text-3xl font-bold ${s.loss ? 'text-red-600' : 'text-gray-900'}`}>{s.value}</p>
              <p className="mt-1 text-xs text-gray-500">{s.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-6 items-start">
        <Card title="খরচের হিসাব" hint="সাইট চালাতে যা খরচ হয় (ডোমেইন, বিজ্ঞাপন, বাজার ইত্যাদি) এখানে লিখে রাখুন। শুধু অ্যাডমিন দেখতে পারবেন।">
          {expenses.kind === 'blocked' ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 leading-relaxed">
              খরচ রাখার জায়গাটা এখনো চালু হয়নি। Firebase-এর ডেটাবেসের নিয়মে (Firestore Rules) একটা ছোট অংশ যোগ করতে হবে।
              যোগ করার পর এই পাতা নিজে থেকেই কাজ করবে।
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-[160px_170px_1fr] gap-3 items-end">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">টাকা</span>
                  <input
                    className={inputCls}
                    inputMode="decimal"
                    placeholder="যেমন: ৫০০"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">তারিখ</span>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.date}
                    max="2100-12-31"
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  />
                </label>
                <label className="block">
                  <span className="flex justify-between text-sm font-medium text-gray-700">
                    কী বাবদ
                    <span className="text-xs font-normal text-gray-400">
                      {form.note.length}/{EXPENSE_NOTE_MAX}
                    </span>
                  </span>
                  <input
                    className={inputCls}
                    maxLength={EXPENSE_NOTE_MAX}
                    placeholder="যেমন: ফেসবুক বিজ্ঞাপন"
                    value={form.note}
                    onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && submit()}
                  />
                </label>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy || expenses.kind !== 'ready'}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[color:var(--rs-primary)] text-white text-sm font-semibold hover:bg-[color:var(--rs-primary-dark)] disabled:opacity-40"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : form.editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {form.editingId ? 'বদল সেভ করুন' : 'খরচ যোগ করুন'}
                </button>
                {form.editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm(emptyForm());
                      setMsg(null);
                    }}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <X className="w-4 h-4" /> বাতিল
                  </button>
                )}
                {msg && (
                  <span className={`text-sm ${msg.tone === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</span>
                )}
              </div>

              <div className="mt-5 border-t border-gray-100">
                {expenses.kind === 'loading' && <p className="py-5 text-sm text-gray-500">লোড হচ্ছে…</p>}
                {expenses.kind === 'error' && (
                  <p className="py-5 text-sm text-red-600">খরচের তালিকা আনা যায়নি। ইন্টারনেট দেখে আবার খুলুন।</p>
                )}
                {expenses.kind === 'ready' && inPeriodExpenses.length === 0 && (
                  <p className="py-5 text-sm text-gray-500">{periodText} কোনো খরচ লেখা নেই।</p>
                )}
                <ul className="divide-y divide-gray-100">
                  {inPeriodExpenses.map((e) => (
                    <li
                      key={e.id}
                      className={`py-3 flex items-center gap-3 ${form.editingId === e.id ? 'bg-amber-50/60 -mx-2 px-2 rounded-lg' : ''}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{e.note}</p>
                        <p className="text-xs text-gray-500">{dateLabel(e.date)}</p>
                      </div>
                      <p className="text-sm font-bold text-gray-900">{formatTaka(e.amount)}</p>
                      <button
                        type="button"
                        title="বদলান"
                        onClick={() => startEdit(e)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="মুছুন"
                        onClick={() => remove(e)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </Card>

        <Card title="আয়ের তালিকা" hint="সদস্যদের যে পেমেন্টগুলো আপনি অনুমোদন দিয়েছেন। তারিখটা সদস্য যেদিন পেমেন্ট পাঠিয়েছেন।">
          {orders === null && <p className="py-5 text-sm text-gray-500">লোড হচ্ছে…</p>}
          {orders !== null && inPeriodIncome.length === 0 && (
            <p className="py-5 text-sm text-gray-500">{periodText} কোনো অনুমোদিত পেমেন্ট নেই।</p>
          )}
          <ul className="divide-y divide-gray-100">
            {inPeriodIncome.slice(0, 100).map((i) => (
              <li key={i.id} className="py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{i.userName}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {i.planName} · {i.paymentMethod} · {msLabel(i.dateMs)}
                  </p>
                </div>
                <p className="text-sm font-bold text-emerald-700">{formatTaka(i.amount)}</p>
              </li>
            ))}
          </ul>
          {inPeriodIncome.length > 100 && (
            <p className="pt-3 text-xs text-gray-500">সবচেয়ে নতুন ১০০টি দেখানো হচ্ছে। মোট হিসাবে সবগুলো ধরা আছে।</p>
          )}
        </Card>
      </div>
    </div>
  );
}
