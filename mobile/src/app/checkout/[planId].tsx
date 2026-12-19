import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { Gradient } from '../../components/Brand';
import { planDisplayName } from '../../components/PlanCard';
import { Button, Empty, Input, Loader, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { toBengaliDigits } from '../../lib/format';
import { submitSubscriptionOrder } from '../../lib/service';
import { PAY_LOGOS } from '../../lib/payLogos';
import type { PaymentMethodKey } from '../../lib/siteExtras';

type Method = 'বিকাশ' | 'নগদ' | 'রকেট' | 'ব্যাংক';
const METHODS: { key: PaymentMethodKey; name: Method; label: string; color: string; tint: string }[] = [
  { key: 'bkash', name: 'বিকাশ', label: 'বিকাশ (bKash)', color: '#E2136E', tint: '#FDEEF5' },
  { key: 'nagad', name: 'নগদ', label: 'নগদ (Nagad)', color: '#EC6A1C', tint: '#FEF1E8' },
  { key: 'rocket', name: 'রকেট', label: 'রকেট (Rocket)', color: '#8C3494', tint: '#F6EEF8' },
  { key: 'bank', name: 'ব্যাংক', label: 'ব্যাংক ট্রান্সফার', color: '#1E3A8A', tint: '#EEF2FB' },
];

export default function Checkout() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const { plans, siteSettings, siteExtras, loaded } = useData();
  const { user, updateUser } = useAuth();
  const { colors, radius, theme } = useAppTheme();
  const [method, setMethod] = useState<Method>('বিকাশ');
  const [sender, setSender] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const proofY = useRef(0);
  const [kbOpen, setKbOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  // Keep the proof boxes above the keyboard while typing.
  const showProof = () => {
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, proofY.current - 12), animated: true }), 320);
  };
  const [txId, setTxId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'active' | 'pending' | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  if (!theme.purchasesEnabled) return <Empty icon="pricetags-outline" title="এখন অ্যাপে প্ল্যান কেনা বন্ধ আছে" />;
  if (!loaded) return <Loader />;
  const plan = plans.find((p) => p.id === planId);
  if (!plan) {
    return (
      <Empty
        icon="alert-circle-outline"
        title="প্ল্যান পাওয়া যায়নি"
        action={<Button title="প্ল্যান দেখুন" onPress={() => router.replace('/plans')} style={{ marginTop: 8 }} />}
      />
    );
  }
  if (!user) {
    return (
      <Empty
        icon="log-in-outline"
        title="আগে লগইন করুন"
        text="প্ল্যান কিনতে আপনার একাউন্ট লাগবে।"
        action={<Button title="লগইন করুন" onPress={() => router.replace({ pathname: '/login', params: { next: `/checkout/${plan.id}` } })} style={{ marginTop: 8 }} />}
      />
    );
  }

  const isFree = plan.tier === 'basic' && plan.priceAmount === 0;
  const planName = planDisplayName(plan);
  const noteText = isFree
    ? 'বাটনে চাপলেই আপনার ফ্রি প্ল্যান সাথে সাথে চালু হয়ে যাবে।'
    : 'তথ্য জমা দিয়ে অল্প সময় অপেক্ষা করুন, যাচাই শেষেই আপনার প্ল্যান চালু হয়ে যাবে।';
  const enabled = METHODS.filter((m) => siteExtras.methods[m.key]);
  const choices = (enabled.length ? enabled : METHODS).map((m) => m.name);
  const chosen: Method = choices.includes(method) ? method : choices[0];
  const numbers = enabled
    .map((m) => ({
      ...m,
      number: (
        m.key === 'bkash'
          ? siteSettings?.paymentBkashNumber
          : m.key === 'nagad'
            ? siteSettings?.paymentNagadNumber
            : m.key === 'rocket'
              ? siteExtras.rocketNumber
              : siteExtras.bankDetails
      )?.trim() || '',
    }))
    .filter((m) => m.number);

  const copy = async (value: string, raw = false) => {
    const clean = raw ? value.trim() : value.replace(/\s*\(.*\)\s*/g, '').trim();
    await Clipboard.setStringAsync(clean);
    setCopied(value);
    setTimeout(() => setCopied((c) => (c === value ? null : c)), 1500);
  };

  const submit = async () => {
    const s = sender.trim();
    const t = txId.trim();
    if (!isFree) {
      if (!s && !t) return setError('প্রমাণ হিসেবে প্রেরক নম্বর অথবা ট্রানজেকশন আইডি (TxID), যেকোনো একটি বা দুটিই লিখুন।');
      if (s && s.length < 6) return setError('সঠিক প্রেরক নম্বর লিখুন (কমপক্ষে ৬ অক্ষর)।');
      if (t && t.length < 3) return setError('সঠিক ট্রানজেকশন আইডি লিখুন (কমপক্ষে ৩ অক্ষর)।');
    }
    setError(null);
    setLoading(true);
    try {
      const res = await submitSubscriptionOrder({
        user,
        plan,
        paymentMethod: isFree ? 'ফ্রি' : chosen,
        senderNumber: isFree ? '-' : s,
        transactionId: isFree ? `FREE_${Date.now()}` : t,
      });
      if (res.status === 'active') updateUser({ subscriptionPlan: plan.tier, subscriptionStatus: 'active' });
      else updateUser({ lastOrderId: res.orderId });
      setDone(res.status);
    } catch {
      setError('আবেদন জমা দেওয়া যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    const ok = done === 'active';
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 20, justifyContent: 'center' }}>
        <View
          style={{
            alignItems: 'center',
            gap: 12,
            paddingVertical: 28,
            paddingHorizontal: 20,
            borderRadius: 18,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            backgroundColor: ok ? '#F1F8F2' : '#FFFBEB',
            borderColor: ok ? colors.primary + '4D' : '#E5B83B80',
          }}
        >
          <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? colors.primary + '1A' : '#E5B83B33' }}>
            <Ionicons name={ok ? 'checkmark-circle' : 'time-outline'} size={32} color={ok ? colors.primary : '#9A7209'} />
          </View>
          <T bold size={19} center color={ok ? colors.primary : '#1A1A1A'}>
            {ok ? `${planName} প্ল্যান সক্রিয় হয়েছে!` : 'পেমেন্টের প্রমাণ সফলভাবে জমা হয়েছে!'}
          </T>
          <T center size={14} color="#374151">
            {ok
              ? 'এখন থেকে রেসিপি দেখা শুরু করুন।'
              : `আপনার পাঠানো তথ্য${sender.trim() ? ` (প্রেরক: ${sender.trim()})` : ''}${txId.trim() ? ` (TxID: ${txId.trim()})` : ''} এডমিন যাচাই করছেন। অনুমোদন হলেই প্ল্যান চালু হবে, আর আপনি নোটিফিকেশন পাবেন।`}
          </T>
          <Button title={ok ? 'রেসিপি দেখুন' : 'প্রোফাইলে স্ট্যাটাস দেখুন'} onPress={() => router.replace(ok ? '/recipes' : '/profile')} style={{ alignSelf: 'stretch' }} />
          {!ok ? <Button title="আমার অর্ডার" variant="outline" onPress={() => router.replace('/orders')} style={{ alignSelf: 'stretch' }} /> : null}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: kbOpen ? 220 : 32 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        automaticallyAdjustKeyboardInsets
      >
        {/* Order summary, like the site */}
        <View style={{ borderRadius: 18, overflow: 'hidden', backgroundColor: '#FFF', elevation: 2, shadowColor: '#101828', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}>
          <View style={{ paddingHorizontal: 18, paddingVertical: 18, overflow: 'hidden' }}>
            <Gradient from={colors.primary} to="#2D6A3A" />
            <View pointerEvents="none" style={{ position: 'absolute', right: -32, top: -32, width: 112, height: 112, borderRadius: 56, backgroundColor: 'rgba(255,255,255,0.10)' }} />
            <View pointerEvents="none" style={{ position: 'absolute', right: 40, bottom: -40, width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.06)' }} />
            <T size={12} color="rgba(255,255,255,0.72)">নির্বাচিত প্ল্যান</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 }}>
              <View style={{ flexShrink: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialCommunityIcons name="crown" size={19} color="#F4C430" />
                  <T bold size={20} color="#FFF">{planName}</T>
                </View>
                {plan.durationLabel ? <T size={12.5} color="rgba(255,255,255,0.78)">{plan.durationLabel}</T> : null}
              </View>
              <T bold size={26} color="#FFF">{plan.priceLabel}</T>
            </View>
          </View>
          <View style={{ paddingHorizontal: 18, paddingVertical: 12, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={13} color="#4B5563">মোট মূল্য</T>
              <T bold size={13.5} color="#1A1A1A">{plan.priceLabel}</T>
            </View>
            {plan.recipeLimit ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T size={13} color="#4B5563">প্রিমিয়াম রেসিপি</T>
                <T bold size={13.5} color="#1A1A1A">{toBengaliDigits(plan.recipeLimit)}টি</T>
              </View>
            ) : null}
          </View>
        </View>

        {!isFree ? (
          <>
            <StepBox bg="#FDF8FB" border="#E9C9DA" num="১" title="এই নম্বরে টাকা পাঠান" hint="Send Money করুন">
              {numbers.length === 0 ? (
                <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 12 }}>
                  <T size={13} color="#4B5563">টাকা পাঠানোর নম্বর এখনো দেওয়া হয়নি। যোগাযোগ পাতা থেকে আমাদের সাথে কথা বলুন।</T>
                </View>
              ) : null}
              {numbers.map((n) => (
                <View key={n.label} style={{ flexDirection: 'row', alignItems: n.key === 'bank' ? 'flex-start' : 'center', gap: 12, backgroundColor: '#FFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#F0EDF2' }}>
                  <MethodMark k={n.key} color={n.color} tint={n.tint} />
                  <View style={{ flex: 1 }}>
                    <T bold size={12} color={n.color}>{n.label}</T>
                    <T bold size={n.key === 'bank' ? 13.5 : 16.5} color="#1A1A1A" selectable>{n.number}</T>
                  </View>
                  <Pressable onPress={() => copy(n.number, n.key === 'bank')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: copied === n.number ? colors.primary + '14' : '#F7F7F8' }}>
                    <Ionicons name={copied === n.number ? 'checkmark' : 'copy-outline'} size={15} color={copied === n.number ? colors.primary : '#6B7280'} />
                    <T bold size={12} color={copied === n.number ? colors.primary : '#6B7280'}>{copied === n.number ? 'কপি হয়েছে' : 'কপি'}</T>
                  </Pressable>
                </View>
              ))}
              {siteSettings?.paymentInstructions ? <T size={12} color="#6B7280">{siteSettings.paymentInstructions}</T> : null}
            </StepBox>

            <StepBox bg="#F5F8FC" border="#CFDCEB" num="২" title="যে মাধ্যমে টাকা পাঠিয়েছেন">
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {choices.map((m) => {
                  const on = chosen === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMethod(m)}
                      style={{ flex: 1, height: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: on ? colors.primary : '#FFF', borderWidth: 1, borderColor: on ? colors.primary : '#E5EAF0' }}
                    >
                      {(() => {
                        const key = METHODS.find((x) => x.name === m)?.key;
                        const logo = key ? PAY_LOGOS[key] : undefined;
                        return logo ? (
                          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }}>
                            <Image source={logo} style={{ width: 16, height: 16 }} resizeMode="contain" />
                          </View>
                        ) : on ? (
                          <Ionicons name="checkmark-circle" size={15} color="#FFF" />
                        ) : null;
                      })()}
                      <T bold size={13.5} color={on ? '#FFF' : '#374151'}>{m}</T>
                    </Pressable>
                  );
                })}
              </View>
            </StepBox>

            <View onLayout={(e) => (proofY.current = e.nativeEvent.layout.y)}>
              <StepBox bg="#F4F9F5" border="#C9DFCD" num="৩" title="টাকা পাঠানোর প্রমাণ" hint="নিচের যেকোনো একটি দিলেই হবে">
                <Input label={`আপনার ${chosen} নম্বর`} icon="call-outline" value={sender} onChangeText={setSender} onFocus={showProof} keyboardType="phone-pad" placeholder="017XXXXXXXX" maxLength={30} />
                <Input label="ট্রানজেকশন আইডি (TxID)" icon="receipt-outline" value={txId} onChangeText={setTxId} onFocus={showProof} autoCapitalize="characters" placeholder="যেমন: BH89K2L01P" maxLength={60} />
              </StepBox>
            </View>
          </>
        ) : null}

        {error ? (
          <View style={{ backgroundColor: '#FEF2F2', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
            <T size={13.5} color="#B91C1C">{error}</T>
          </View>
        ) : null}
        <Button title={isFree ? 'ফ্রি প্ল্যান অ্যাক্টিভেট করুন' : 'ভেরিফিকেশনের জন্য জমা দিন'} icon="checkmark-circle-outline" loading={loading} onPress={submit} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingHorizontal: 8 }}>
          <Ionicons name="shield-checkmark-outline" size={15} color={colors.primary} />
          <T size={12} color="#6B7280" style={{ flexShrink: 1, textAlign: 'center' }}>{noteText}</T>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function StepBox({ bg, border, num, title, hint, children }: { bg: string; border: string; num: string; title: string; hint?: string; children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ backgroundColor: bg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: border, borderRadius: 16, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' }}>
          <T bold size={13.5} color={colors.primary}>{num}</T>
        </View>
        <View style={{ flexShrink: 1 }}>
          <T bold size={14.5} color="#1A1A1A">{title}</T>
          {hint ? <T size={12} color="#6B7280">{hint}</T> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** Same-size mark for each way to pay: the brand's own logo where we have it, else its name in its colours. */
function MethodMark({ k, color, tint, size = 38 }: { k: PaymentMethodKey; color: string; tint: string; size?: number }) {
  const logo = PAY_LOGOS[k];
  if (logo) {
    return (
      <View style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: color + '33', alignItems: 'center', justifyContent: 'center' }}>
        <Image source={logo} style={{ width: size * 0.74, height: size * 0.74 }} resizeMode="contain" />
      </View>
    );
  }
  if (k === 'bkash' || k === 'nagad' || k === 'rocket') {
    const word = k === 'bkash' ? 'bKash' : k === 'nagad' ? 'Nagad' : 'Rocket';
    return (
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -10, top: -10, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.18)' }} />
        <T bold size={word.length > 5 ? 9 : 10.5} color="#FFF" style={{ letterSpacing: -0.2 }}>{word}</T>
      </View>
    );
  }
  return (
    <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="business-outline" size={18} color={color} />
    </View>
  );
}
