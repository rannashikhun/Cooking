import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Phone, ShieldCheck } from 'lucide-react';
import { submitSubscriptionOrder } from '../services/firestoreService';
import { getResponsiveTypographyClass } from '../utils/typography';
import type { PageRoute, SiteSettings, SubscriptionPlan, UserProfile } from '../types';

interface CheckoutPageProps {
  plan: SubscriptionPlan | undefined;
  user: UserProfile | null;
  siteSettings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
  onRequireAuth?: (planId: string) => void;
  onOrderComplete: (status: 'active' | 'pending', planName: string) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  plan,
  user,
  siteSettings,
  onNavigate,
  onRequireAuth,
  onOrderComplete,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<'বিকাশ' | 'নগদ' | 'রকেট' | 'ব্যাংক'>('বিকাশ');
  const [senderNumber, setSenderNumber] = useState('');
  const [txId, setTxId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<'active' | 'pending' | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          className="h-12 px-6 rounded-2xl bg-[#1B4D24] hover:bg-[#143A1B] text-white text-base font-bold cursor-pointer transition-colors"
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
    'w-full h-11 pr-3 text-base text-[#1A1A1A] bg-[#F7F7F4] border border-transparent rounded-xl placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-[#1B4D24] focus:ring-4 focus:ring-[#1B4D24]/10 transition-all';
  const labelCls = 'block text-sm font-semibold text-gray-700 mb-1.5';
  const stepTitleCls = 'flex items-center gap-2 text-sm sm:text-base font-bold text-[#1A1A1A]';
  const stepNumCls = 'w-6 h-6 rounded-full bg-[#1B4D24] text-white text-xs flex items-center justify-center shrink-0';
  const showPaymentSteps = !submittedStatus && !!user && !isFree;
  const noteText = isFree
    ? 'বাটনে ক্লিক করলেই আপনার ফ্রি প্ল্যান সাথে সাথে চালু হয়ে যাবে।'
    : 'তথ্য জমা দিয়ে অনুগ্রহ করে অল্প সময় অপেক্ষা করুন—যাচাই শেষেই আপনার প্ল্যান চালু হয়ে যাবে।';

  return (
    <section className={`${checkoutTypoClass} max-w-[1000px] mx-auto px-4 sm:px-6 py-3 md:py-8`}>
      {/* Top row: back link + title */}
      <div className="flex items-center gap-2 mb-3 md:mb-5">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'pricing' })}
          aria-label="সব সদস্যপদ প্ল্যানে ফিরুন"
          title="সব সদস্যপদ প্ল্যানে ফিরুন"
          className="w-9 h-9 -ml-1 shrink-0 rounded-full flex items-center justify-center text-gray-600 hover:text-[#1B4D24] hover:bg-[#1B4D24]/5 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display-bn text-lg md:text-2xl font-bold text-[#1A1A1A] leading-snug">
          {planDisplayName} প্ল্যান — পেমেন্ট ও ভেরিফিকেশন
        </h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'pricing' })}
          className="hidden md:inline-flex ml-auto items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-[#1B4D24] cursor-pointer transition-colors"
        >
          সব সদস্যপদ প্ল্যানে ফিরুন
        </button>
      </div>

      <div className="flex flex-col md:grid md:grid-cols-[320px_1fr] gap-3 md:gap-6 items-stretch">
        {/* Left: plan summary + where to send money */}
        <aside className="w-full space-y-3 md:space-y-4">
          <div className="rounded-2xl bg-[#F3F7F2] px-4 py-3 md:p-5">
            <div className="flex items-center justify-between gap-3 md:block">
              <div>
                <p className="hidden md:block text-xs font-semibold text-gray-500">নির্বাচিত প্ল্যান</p>
                <p className="font-display-bn text-base md:text-xl font-bold text-[#1B4D24] md:mt-0.5">{planDisplayName}</p>
                <p className="text-xs md:text-sm text-gray-500">{plan.durationLabel}</p>
              </div>
              <div className="text-right md:text-left md:mt-4 md:pt-4 md:border-t md:border-[#1B4D24]/10 md:flex md:items-baseline md:justify-between">
                <span className="hidden md:inline text-sm text-gray-600">মোট মূল্য</span>
                <span className="text-xl md:text-2xl font-bold text-[#1B4D24] tabular-nums">{plan.priceLabel}</span>
              </div>
            </div>
            <p className="hidden md:flex items-start gap-2 text-xs text-gray-500 leading-relaxed mt-4">
              <ShieldCheck className="w-4 h-4 text-[#1B4D24] shrink-0" />
              <span>{noteText}</span>
            </p>
          </div>

          {showPaymentSteps && (
            <div className="space-y-2.5 md:rounded-2xl md:border md:border-gray-100 md:p-5">
              <h2 className={stepTitleCls}>
                <span className={stepNumCls}>১</span>
                পেমেন্ট পাঠানোর নম্বরসমূহ:
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-1 gap-2">
                <div className="px-3 py-2 rounded-xl bg-white border border-gray-200">
                  <p className="text-xs font-semibold text-[#E2136E]">বিকাশ (bKash)</p>
                  <p className="text-sm md:text-base font-bold text-[#1A1A1A] tabular-nums">
                    {siteSettings.paymentBkashNumber || '০১৭১১-০০০০০০ (পার্সোনাল)'}
                  </p>
                </div>
                <div className="px-3 py-2 rounded-xl bg-white border border-gray-200">
                  <p className="text-xs font-semibold text-[#EC1C24]">নগদ (Nagad)</p>
                  <p className="text-sm md:text-base font-bold text-[#1A1A1A] tabular-nums">
                    {siteSettings.paymentNagadNumber || '০১৭১১-০০০০০০ (পার্সোনাল)'}
                  </p>
                </div>
              </div>
              <p className="text-xs md:text-sm text-gray-500 leading-relaxed">
                {siteSettings.paymentInstructions ||
                  'উপরের বিকাশ বা নগদ নম্বরে নির্ধারিত টাকা Send Money করে নিচের ফর্মে আপনার প্রেরক নম্বর অথবা ট্রানজেকশন আইডি (TxID) জমা দিন।'}
              </p>
            </div>
          )}
        </aside>

        {/* Right: form / status */}
        <div className="w-full md:rounded-2xl md:border md:border-gray-100 md:shadow-[0_10px_40px_rgba(0,0,0,0.05)] md:p-6">
          {submittedStatus === 'pending' && (
            <div className="p-5 rounded-2xl bg-[#FFFBEB] border border-[#D4A017]/40 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#D4A017]/20 text-[#9A7209] flex items-center justify-center">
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
                className="h-11 px-6 rounded-xl bg-[#1B4D24] hover:bg-[#143A1B] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                প্রোফাইলে স্ট্যাটাস দেখুন
              </button>
            </div>
          )}

          {submittedStatus === 'active' && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 mx-auto text-[#1B4D24]" />
              <h2 className="text-lg font-bold text-[#1B4D24]">{planDisplayName} প্ল্যান সক্রিয় হয়েছে!</h2>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'recipes' })}
                className="h-11 px-6 rounded-xl bg-[#1B4D24] hover:bg-[#143A1B] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                রেসিপি দেখুন
              </button>
            </div>
          )}

          {!submittedStatus && !user && (
            <div className="p-5 rounded-2xl bg-[#FAFAF8] border border-gray-200 text-center space-y-4">
              <p className="text-sm sm:text-base font-medium text-gray-800 leading-relaxed">
                সাবস্ক্রিপশন আবেদন করার আগে অনুগ্রহ করে আপনার অ্যাকাউন্টে লগইন বা নিবন্ধন করুন। লগইন করলেই আবার এই পেমেন্ট পেজে ফিরে আসবেন।
              </p>
              <button
                type="button"
                onClick={goToLogin}
                className="h-11 px-6 rounded-xl bg-[#1B4D24] hover:bg-[#143A1B] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                লগইন / নিবন্ধন পেজে যান
              </button>
            </div>
          )}

          {!submittedStatus && user && (
            <form onSubmit={handleSubmit} className="space-y-4 md:space-y-5">
              {!isFree && (
                <>
                  {/* Step 2: Method */}
                  <div className="space-y-2.5">
                    <h2 className={stepTitleCls}>
                      <span className={stepNumCls}>২</span>
                      যে মাধ্যমে টাকা পাঠিয়েছেন
                    </h2>
                    <div className="grid grid-cols-4 gap-2">
                      {(['বিকাশ', 'নগদ', 'রকেট', 'ব্যাংক'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`h-10 px-1 rounded-xl border text-sm font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                            paymentMethod === method
                              ? 'border-[#1B4D24] bg-[#1B4D24] text-white'
                              : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {paymentMethod === method && <CheckCircle2 className="hidden sm:block w-4 h-4" />}
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 3: Proof */}
                  <div className="space-y-2.5">
                    <h2 className={stepTitleCls}>
                      <span className={stepNumCls}>৩</span>
                      টাকা পাঠানোর প্রমাণ
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
                      প্রমাণ হিসেবে যে নম্বর থেকে টাকা পাঠিয়েছেন সেই নম্বর অথবা ট্রানজেকশন আইডি (TxID)—যেকোনো একটি বা দুটিই দিতে পারেন।
                    </p>

                    <div className="grid grid-cols-2 items-end gap-2.5 md:gap-4">
                      <div className="min-w-0">
                        <label className={labelCls}>
                          আপনার {paymentMethod} নম্বর <span className="text-gray-400 font-normal text-xs">(ঐচ্ছিক)</span>
                        </label>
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
                        <label className={labelCls}>
                          ট্রানজেকশন আইডি (TxID) <span className="text-gray-400 font-normal text-xs">(ঐচ্ছিক)</span>
                        </label>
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
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 leading-relaxed">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-[#1B4D24] hover:bg-[#143A1B] active:scale-[0.99] text-white text-base font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
              >
                <CheckCircle2 className="w-5 h-5" />
                {loading
                  ? 'জমা হচ্ছে...'
                  : isFree
                    ? 'ফ্রি প্ল্যান অ্যাক্টিভেট করুন'
                    : 'ভেরিফিকেশনের জন্য জমা দিন'}
              </button>
              <p className="md:hidden flex items-start gap-1.5 text-xs text-gray-500 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#1B4D24] shrink-0" />
                <span>{noteText}</span>
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
