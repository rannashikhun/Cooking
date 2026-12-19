import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Clock, Copy, Crown, Landmark, Phone, ShieldCheck, Smartphone } from 'lucide-react';
import { useSiteExtras, type PaymentMethodKey } from '../utils/siteExtras';
import { submitSubscriptionOrder } from '../services/firestoreService';
import { getResponsiveTypographyClass } from '../utils/typography';
import type { PageRoute, SiteSettings, SubscriptionPlan, UserProfile } from '../types';
import bkashLogo from '../assets/pay/bkash.png';
import nagadLogo from '../assets/pay/nagad.png';
import rocketLogo from '../assets/pay/rocket.png';
import bankLogo from '../assets/pay/bank.png';

/** Brand logos for the payment methods (shown on mobile, like the app). */
const PAY_LOGOS: Record<string, string> = {
  bkash: bkashLogo,
  nagad: nagadLogo,
  rocket: rocketLogo,
  bank: bankLogo,
  'বিকাশ': bkashLogo,
  'নগদ': nagadLogo,
  'রকেট': rocketLogo,
  'ব্যাংক': bankLogo,
};

interface CheckoutPageProps {
  plan: SubscriptionPlan | undefined;
  user: UserProfile | null;
  siteSettings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
  onRequireAuth?: (planId: string) => void;
  onOrderComplete: (status: 'active' | 'pending', planName: string) => void;
}

type PaymentMethodName = 'বিকাশ' | 'নগদ' | 'রকেট' | 'ব্যাংক';

const PAYMENT_METHODS: { key: PaymentMethodKey; name: PaymentMethodName; label: string; color: string; tint: string }[] = [
  { key: 'bkash', name: 'বিকাশ', label: 'বিকাশ (bKash)', color: '#E2136E', tint: 'bg-[#FDEEF5]' },
  { key: 'nagad', name: 'নগদ', label: 'নগদ (Nagad)', color: '#EC6A1C', tint: 'bg-[#FEF1E8]' },
  { key: 'rocket', name: 'রকেট', label: 'রকেট (Rocket)', color: '#8C3494', tint: 'bg-[#F6EEF8]' },
  { key: 'bank', name: 'ব্যাংক', label: 'ব্যাংক ট্রান্সফার', color: '#1E3A8A', tint: 'bg-[#EEF2FB]' },
];

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  plan,
  user,
  siteSettings,
  onNavigate,
  onRequireAuth,
  onOrderComplete,
}) => {
  const extras = useSiteExtras();
  const methodChoices = (() => {
    const on = PAYMENT_METHODS.filter((m) => extras.methods[m.key]).map((m) => m.name);
    return on.length ? on : PAYMENT_METHODS.map((m) => m.name);
  })();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodName>('বিকাশ');
  useEffect(() => {
    if (!methodChoices.includes(paymentMethod)) setPaymentMethod(methodChoices[0]);
  }, [methodChoices.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [senderNumber, setSenderNumber] = useState('');
  const [txId, setTxId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<'active' | 'pending' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const checkoutTypoClass = getResponsiveTypographyClass(
    siteSettings.checkoutFontFamily,
    siteSettings.checkoutFontMobile,
    siteSettings.checkoutFontSize,
    siteSettings.checkoutFontSizeMobile
  );

  if (!plan) {
    return (
      <section className={`${checkoutTypoClass} max-w-lg mx-auto px-4 py-16 text-center space-y-5`}>
        <h1 className="font-display-bn text-2xl md:text-3xl font-bold">প্ল্যান পাওয়া যায়নি</h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'pricing' })}
          className="h-12 px-6 rounded-2xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-base font-bold cursor-pointer transition-colors"
        >
          সদস্যপদ পেজে যান
        </button>
      </section>
    );
  }

  const isFree = plan.tier === 'basic' && plan.priceAmount === 0;

  const goToLogin = () => {
    if (onRequireAuth) {
      onRequireAuth(plan.id);
    } else {
      onNavigate({ page: 'login' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      goToLogin();
      return;
    }

    const cleanSender = senderNumber.trim();
    const cleanTx = txId.trim();

    if (!isFree) {
      if (!cleanSender && !cleanTx) {
        setError('অনুগ্রহ করে প্রমাণ হিসেবে প্রেরক নম্বর অথবা ট্রানজেকশন আইডি (TxID)—যেকোনো একটি বা দুটিই লিখুন।');
        return;
      }
      if (cleanSender && cleanSender.length < 6) {
        setError('সঠিক প্রেরক নম্বর লিখুন (কমপক্ষে ৬ অক্ষরের হতে হবে)।');
        return;
      }
      if (cleanTx && cleanTx.length < 3) {
        setError('সঠিক ট্রানজেকশন আইডি (TxID) লিখুন (কমপক্ষে ৩ অক্ষরের হতে হবে)।');
        return;
      }
    }

    setError(null);
    setLoading(true);
    try {
      const result = await submitSubscriptionOrder({
        user,
        plan,
        paymentMethod: isFree ? 'ফ্রি' : paymentMethod,
        senderNumber: isFree ? '-' : cleanSender,
        transactionId: isFree ? `FREE_${Date.now()}` : cleanTx,
      });
      setSubmittedStatus(result.status);
      onOrderComplete(result.status, plan.name);
    } catch {
      setError('আবেদন জমা দেওয়া যায়নি। অনুগ্রহ করে তথ্য যাচাই করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  const cleanSenderDisplay = senderNumber.trim();
  const cleanTxDisplay = txId.trim();

  const planDisplayName = plan.name === 'Basic' ? 'বেসিক' : plan.name;
  const inputCls =
    'w-full h-11 pr-3 text-base text-[#1A1A1A] bg-white border border-gray-200 rounded-xl placeholder:text-gray-400 placeholder:text-sm focus:outline-none focus:border-[color:var(--rs-primary)] focus:ring-4 focus:ring-[color:var(--rs-primary)]/10 transition-all';
  const labelCls = 'block text-xs sm:text-sm font-semibold text-gray-600 mb-1.5';
  const showPaymentSteps = !submittedStatus && !!user && !isFree;
  const noteText = isFree
    ? 'বাটনে ক্লিক করলেই আপনার ফ্রি প্ল্যান সাথে সাথে চালু হয়ে যাবে।'
    : 'তথ্য জমা দিয়ে অনুগ্রহ করে অল্প সময় অপেক্ষা করুন—যাচাই শেষেই আপনার প্ল্যান চালু হয়ে যাবে।';
  const paymentNumbers = PAYMENT_METHODS.filter((m) => extras.methods[m.key])
    .map((m) => ({
      ...m,
      number: (
        m.key === 'bkash'
          ? siteSettings.paymentBkashNumber
          : m.key === 'nagad'
            ? siteSettings.paymentNagadNumber
            : m.key === 'rocket'
              ? extras.rocketNumber
              : extras.bankDetails
      )?.trim() || '',
    }))
    .filter((m) => m.number);
  const copyNumber = (value: string, raw = false) => {
    const clean = raw ? value.trim() : value.replace(/\s*\(.*\)\s*/g, '').trim();
    navigator.clipboard?.writeText(clean).then(
      () => {
        setCopied(value);
        window.setTimeout(() => setCopied((cur) => (cur === value ? null : cur)), 1500);
      },
      () => {}
    );
  };

  const StepHead = ({ num, title, hint }: { num: string; title: string; hint?: string }) => (
    <div className="flex items-center gap-2.5 mb-3">
      <span className="w-7 h-7 rounded-full bg-white text-[color:var(--rs-primary)] text-sm font-bold flex items-center justify-center shadow-sm ring-1 ring-black/5 shrink-0">
        {num}
      </span>
      <div className="min-w-0">
        <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A] leading-tight">{title}</h2>
        {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
      </div>
    </div>
  );

  return (
    <section className={`${checkoutTypoClass} max-w-[1000px] mx-auto px-4 sm:px-6 py-4 md:py-8`}>
      {/* Top row */}
      <div className="flex items-center gap-2 mb-4 md:mb-6">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'pricing' })}
          aria-label="সব সদস্যপদ প্ল্যানে ফিরুন"
          title="সব সদস্যপদ প্ল্যানে ফিরুন"
          className="w-9 h-9 -ml-1 shrink-0 rounded-full flex items-center justify-center text-gray-600 hover:text-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary)]/5 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display-bn text-lg md:text-2xl font-bold text-[#1A1A1A] leading-snug">
            {planDisplayName} প্ল্যান — পেমেন্ট ও ভেরিফিকেশন
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'pricing' })}
          className="hidden md:inline-flex ml-auto items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-[color:var(--rs-primary)] cursor-pointer transition-colors"
        >
          সব সদস্যপদ প্ল্যানে ফিরুন
        </button>
      </div>

      <div className="flex flex-col md:grid md:grid-cols-[300px_1fr] gap-4 md:gap-6 items-start">
        {/* Left: order summary */}
        <aside className="w-full md:sticky md:top-24 rounded-2xl overflow-hidden bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_28px_rgba(16,24,40,0.07)]">
          <div className="relative bg-gradient-to-br from-[color:var(--rs-primary)] to-[#2D6A3A] text-white px-5 py-4 md:py-6 overflow-hidden">
            <span className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
            <span className="absolute right-10 -bottom-10 w-20 h-20 rounded-full bg-white/5" aria-hidden="true" />
            <div className="relative flex items-center justify-between gap-3 md:block">
              <div>
                <p className="hidden md:block text-xs font-medium text-white/70">নির্বাচিত প্ল্যান</p>
                <p className="flex items-center gap-1.5 font-display-bn text-lg md:text-2xl font-bold md:mt-1">
                  <Crown className="w-4 h-4 md:w-5 md:h-5 text-[#F4C430]" />
                  {planDisplayName}
                </p>
                <p className="text-xs md:text-sm text-white/75">{plan.durationLabel}</p>
              </div>
              <p className="text-2xl md:text-3xl font-bold tabular-nums md:mt-4">{plan.priceLabel}</p>
            </div>
          </div>
          <div className="hidden md:block px-5 py-4 space-y-3 text-sm">
            <div className="flex items-center justify-between text-gray-600">
              <span>মোট মূল্য</span>
              <span className="font-bold text-[#1A1A1A] tabular-nums">{plan.priceLabel}</span>
            </div>
            <p className="flex items-start gap-2 text-xs text-gray-500 leading-relaxed pt-3 border-t border-dashed border-gray-200">
              <ShieldCheck className="w-4 h-4 text-[color:var(--rs-primary)] shrink-0" />
              <span>{noteText}</span>
            </p>
          </div>
        </aside>

        {/* Right: steps / status */}
        <div className="w-full space-y-3 md:space-y-4">
          {submittedStatus === 'pending' && (
            <div className="p-6 rounded-2xl bg-[#FFFBEB] border border-dashed border-[color:var(--rs-gold)]/50 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-[color:var(--rs-gold)]/20 text-[#9A7209] flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[#1A1A1A]">পেমেন্টের প্রমাণ সফলভাবে জমা হয়েছে!</h2>
              <p className="text-sm text-gray-700 leading-relaxed">
                আপনার প্রেরিত তথ্য (
                {cleanSenderDisplay && (
                  <>
                    প্রেরক নম্বর: <span className="font-bold tabular-nums">{cleanSenderDisplay}</span>
                    {cleanTxDisplay ? ' · ' : ''}
                  </>
                )}
                {cleanTxDisplay && (
                  <>
                    TxID: <span className="font-bold">{cleanTxDisplay}</span>
                  </>
                )}
                ) এডমিন যাচাই করছেন। অনুমোদন হওয়ার সাথে সাথেই আপনার প্রিমিয়াম রেসিপি আনলক হয়ে যাবে।
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'profile' })}
                className="h-11 px-6 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                প্রোফাইলে স্ট্যাটাস দেখুন
              </button>
            </div>
          )}

          {submittedStatus === 'active' && (
            <div className="p-6 rounded-2xl bg-[#F1F8F2] border border-dashed border-[color:var(--rs-primary)]/30 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 mx-auto text-[color:var(--rs-primary)]" />
              <h2 className="text-lg font-bold text-[color:var(--rs-primary)]">{planDisplayName} প্ল্যান সক্রিয় হয়েছে!</h2>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'recipes' })}
                className="h-11 px-6 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                রেসিপি দেখুন
              </button>
            </div>
          )}

          {!submittedStatus && !user && (
            <div className="p-6 rounded-2xl bg-[#F7F7FA] border border-dashed border-gray-300 text-center space-y-4">
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                সাবস্ক্রিপশন আবেদন করার আগে অনুগ্রহ করে আপনার অ্যাকাউন্টে লগইন বা নিবন্ধন করুন। লগইন করলেই আবার এই পেমেন্ট পেজে ফিরে আসবেন।
              </p>
              <button
                type="button"
                onClick={goToLogin}
                className="h-11 px-6 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                লগইন / নিবন্ধন পেজে যান
              </button>
            </div>
          )}

          {showPaymentSteps && (
            <div className="rounded-2xl bg-[#FDF8FB] border border-dashed border-[#E9C9DA] p-3.5 sm:p-5">
              <StepHead num="১" title="এই নম্বরে টাকা পাঠান" hint="Send Money করুন" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {paymentNumbers.length === 0 && (
                  <p className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-white text-sm text-gray-600">
                    টাকা পাঠানোর নম্বর এখনো দেওয়া হয়নি। যোগাযোগ পাতা থেকে আমাদের সাথে কথা বলুন।
                  </p>
                )}
                {paymentNumbers.map((pm) => (
                  <div
                    key={pm.label}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                      pm.key === 'bank' ? 'sm:col-span-2 items-start' : ''
                    }`}
                  >
                    <img
                      src={PAY_LOGOS[pm.key]}
                      alt=""
                      className="md:hidden w-9 h-9 rounded-lg bg-white border border-gray-100 object-contain p-0.5 shrink-0"
                    />
                    <span className={`hidden md:flex w-9 h-9 rounded-lg ${pm.tint} items-center justify-center shrink-0`}>
                      {pm.key === 'bank' ? (
                        <Landmark className="w-4 h-4" style={{ color: pm.color }} />
                      ) : (
                        <Smartphone className="w-4 h-4" style={{ color: pm.color }} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold" style={{ color: pm.color }}>
                        {pm.label}
                      </p>
                      {pm.key === 'bank' ? (
                        <p className="text-sm font-semibold text-[#1A1A1A] whitespace-pre-line break-words">{pm.number}</p>
                      ) : (
                        <p className="text-sm sm:text-base font-bold text-[#1A1A1A] tabular-nums break-words leading-snug">{pm.number}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => copyNumber(pm.number, pm.key === 'bank')}
                      aria-label={`${pm.label} নম্বর কপি করুন`}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold text-gray-500 hover:text-[color:var(--rs-primary)] hover:bg-gray-50 inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      {copied === pm.number ? <Check className="w-3.5 h-3.5 text-[color:var(--rs-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === pm.number ? 'কপি হয়েছে' : 'কপি'}
                    </button>
                  </div>
                ))}
              </div>
              {siteSettings.paymentInstructions && (
                <p className="mt-2.5 text-xs text-gray-500 leading-relaxed">{siteSettings.paymentInstructions}</p>
              )}
            </div>
          )}

          {!submittedStatus && user && (
            <form onSubmit={handleSubmit} className="space-y-3 md:space-y-4">
              {!isFree && (
                <>
                  {/* Step 2: Method */}
                  <div className="rounded-2xl bg-[#F5F8FC] border border-dashed border-[#CFDCEB] p-3.5 sm:p-5">
                    <StepHead num="২" title="যে মাধ্যমে টাকা পাঠিয়েছেন" />
                    <div
                      className="grid gap-2"
                      style={{ gridTemplateColumns: `repeat(${methodChoices.length}, minmax(0, 1fr))` }}
                    >
                      {methodChoices.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`h-10 px-1 rounded-xl text-sm font-semibold cursor-pointer transition-all flex items-center justify-center gap-1 ${
                            paymentMethod === method
                              ? 'bg-[color:var(--rs-primary)] text-white shadow-sm'
                              : 'bg-white text-gray-700 shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:text-[color:var(--rs-primary)]'
                          }`}
                        >
                          {paymentMethod === method && <CheckCircle2 className="hidden md:block w-4 h-4" />}
                          <img
                            src={PAY_LOGOS[method]}
                            alt=""
                            className="md:hidden w-5 h-5 rounded-[5px] bg-white object-contain shrink-0"
                          />
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 3: Proof */}
                  <div className="rounded-2xl bg-[#F4F9F5] border border-dashed border-[#C9DFCD] p-3.5 sm:p-5">
                    <StepHead num="৩" title="টাকা পাঠানোর প্রমাণ" hint="নিচের যেকোনো একটি দিলেই হবে" />
                    <div className="grid grid-cols-2 items-end gap-2.5 md:gap-4">
                      <div className="min-w-0">
                        <label className={labelCls}>আপনার {paymentMethod} নম্বর</label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="017XXXXXXXX"
                            className={`${inputCls} pl-9`}
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className={labelCls}>ট্রানজেকশন আইডি (TxID)</label>
                        <input
                          type="text"
                          value={txId}
                          onChange={(e) => setTxId(e.target.value)}
                          placeholder="যেমন: BH89K2L01P"
                          className={`${inputCls} pl-3`}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 text-sm text-red-700 leading-relaxed">{error}</div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] active:scale-[0.99] text-white text-base font-bold flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(27,77,36,0.25)] cursor-pointer transition-all disabled:opacity-60"
              >
                <CheckCircle2 className="w-5 h-5" />
                {loading
                  ? 'জমা হচ্ছে...'
                  : isFree
                    ? 'ফ্রি প্ল্যান অ্যাক্টিভেট করুন'
                    : 'ভেরিফিকেশনের জন্য জমা দিন'}
              </button>
              <p className="md:hidden flex items-start justify-center gap-1.5 text-xs text-gray-500 leading-relaxed text-center">
                <ShieldCheck className="w-4 h-4 text-[color:var(--rs-primary)] shrink-0" />
                <span>{noteText}</span>
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
