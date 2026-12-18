import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Button, Card, Empty, Input, Loader, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { toBengaliDigits } from '../../lib/format';
import { submitSubscriptionOrder } from '../../lib/service';
import type { PaymentMethodKey } from '../../lib/siteExtras';

type Method = 'বিকাশ' | 'নগদ' | 'রকেট' | 'ব্যাংক';
const METHODS: { key: PaymentMethodKey; name: Method; label: string; color: string }[] = [
  { key: 'bkash', name: 'বিকাশ', label: 'বিকাশ (bKash)', color: '#E2136E' },
  { key: 'nagad', name: 'নগদ', label: 'নগদ (Nagad)', color: '#EC6A1C' },
  { key: 'rocket', name: 'রকেট', label: 'রকেট (Rocket)', color: '#8C3494' },
  { key: 'bank', name: 'ব্যাংক', label: 'ব্যাংক ট্রান্সফার', color: '#1E3A8A' },
];

export default function Checkout() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const { plans, siteSettings, siteExtras, loaded } = useData();
  const { user, updateUser } = useAuth();
  const { colors, radius, theme } = useAppTheme();
  const [method, setMethod] = useState<Method>('বিকাশ');
  const [sender, setSender] = useState('');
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
        action={<Button title="লগইন করুন" onPress={() => router.push('/login')} style={{ marginTop: 8 }} />}
      />
    );
  }

  const isFree = plan.tier === 'basic' && plan.priceAmount === 0;
  const planName = plan.name === 'Basic' ? 'বেসিক' : plan.name;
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
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 20, justifyContent: 'center' }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}>
          <Ionicons name={done === 'active' ? 'checkmark-circle' : 'time'} size={64} color={done === 'active' ? colors.primary : colors.gold} />
          <T bold size={20} center>
            {done === 'active' ? `${planName} প্ল্যান চালু হয়েছে!` : 'আবেদন জমা হয়েছে'}
          </T>
          <T muted center>
            {done === 'active'
              ? 'এখন থেকে রেসিপি দেখা শুরু করুন।'
              : 'এডমিন পেমেন্ট যাচাই করলেই প্ল্যান চালু হবে, আর আপনি নোটিফিকেশন পাবেন।'}
          </T>
          <Button title="রেসিপি দেখুন" onPress={() => router.replace('/recipes')} />
          {done === 'pending' ? <Button title="আমার অর্ডার" variant="outline" onPress={() => router.replace('/orders')} /> : null}
        </Card>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 4 }}>
          <T muted size={13}>
            আপনি নিচ্ছেন
          </T>
          <T bold size={20}>
            {planName} প্ল্যান
          </T>
          <T bold size={18} color={colors.primary}>
            {plan.priceLabel}
            {plan.durationLabel ? ` • ${plan.durationLabel}` : ''}
          </T>
          {plan.recipeLimit ? (
            <T muted size={13}>
              {toBengaliDigits(plan.recipeLimit)}টি রেসিপি দেখা যাবে
            </T>
          ) : null}
        </Card>

        {isFree ? (
          <T muted>নিচের বাটনে চাপলেই আপনার ফ্রি প্ল্যান সাথে সাথে চালু হয়ে যাবে।</T>
        ) : (
          <>
            <Card style={{ gap: 10 }}>
              <T bold>১. এখানে টাকা পাঠান (Send Money)</T>
              {numbers.length === 0 ? (
                <T muted size={13}>
                  টাকা পাঠানোর নম্বর এখনো দেওয়া হয়নি। যোগাযোগ পাতা থেকে আমাদের সাথে কথা বলুন।
                </T>
              ) : null}
              {numbers.map((n) => (
                <View
                  key={n.label}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: n.color, borderRadius: radius, padding: 12 }}
                >
                  <View style={{ flex: 1 }}>
                    <T bold size={13} color={n.color}>
                      {n.label}
                    </T>
                    <T bold size={n.key === 'bank' ? 14 : 17} selectable>
                      {n.number}
                    </T>
                  </View>
                  <Pressable onPress={() => copy(n.number, n.key === 'bank')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name={copied === n.number ? 'checkmark' : 'copy-outline'} size={18} color={n.color} />
                    <T size={13} color={n.color}>
                      {copied === n.number ? 'কপি হয়েছে' : 'কপি'}
                    </T>
                  </Pressable>
                </View>
              ))}
              {siteSettings?.paymentInstructions ? (
                <T muted size={13}>
                  {siteSettings.paymentInstructions}
                </T>
              ) : null}
            </Card>

            <Card style={{ gap: 12 }}>
              <T bold>২. পেমেন্টের তথ্য দিন</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {choices.map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setMethod(m)}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: chosen === m ? colors.primary : '#D1D5DB',
                      backgroundColor: chosen === m ? colors.primary : colors.card,
                    }}
                  >
                    <T bold size={14} color={chosen === m ? '#FFF' : colors.text}>
                      {m}
                    </T>
                  </Pressable>
                ))}
              </View>
              <Input label="যে নম্বর থেকে পাঠিয়েছেন" icon="call-outline" value={sender} onChangeText={setSender} keyboardType="phone-pad" placeholder="01XXXXXXXXX" maxLength={30} />
              <Input label="ট্রানজেকশন আইডি (TxID)" icon="receipt-outline" value={txId} onChangeText={setTxId} autoCapitalize="characters" placeholder="যেমন: 9A7B3C2D1E" maxLength={60} />
              <T muted size={12}>
                যেকোনো একটি দিলেই হবে। তথ্য জমা দিয়ে অল্প সময় অপেক্ষা করুন, যাচাই শেষে প্ল্যান চালু হবে।
              </T>
            </Card>
          </>
        )}

        {error ? (
          <T color={colors.accent} size={14}>
            {error}
          </T>
        ) : null}
        <Button title={isFree ? 'ফ্রি প্ল্যান চালু করুন' : 'তথ্য জমা দিন'} icon="checkmark-done-outline" loading={loading} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
