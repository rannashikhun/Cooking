import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from '../lib/nav';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Gradient } from '../components/Brand';
import { Avatar, Button, Empty, Input, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { auth } from '../lib/firebase';
import { friendlyAuthError, toBengaliDigits } from '../lib/format';
import {
  canAddRecoveryEmail,
  getPhoneLogin,
  isPhoneAuthEmail,
  isValidRecoveryEmail,
  phoneIdFromAuthEmail,
  requestRecoveryEmail,
  syncPhoneLogin,
  type PhoneLogin,
} from '../lib/recoveryEmail';
import type { UserProfile } from '../lib/types';
import { formatUserContact, updateUserProfileDetails } from '../lib/service';

const MAX_PHOTO_CHARS = 135000;

async function shrinkToDataUrl(uri: string): Promise<string> {
  for (const [size, q] of [
    [360, 0.82],
    [300, 0.7],
    [240, 0.6],
  ] as const) {
    const out = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: size, height: size } }], {
      compress: q,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    const url = `data:image/jpeg;base64,${out.base64}`;
    if (url.length <= MAX_PHOTO_CHARS) return url;
  }
  throw new Error('ছবিটা অনেক বড়, অন্য ছবি দিন।');
}

const toAsciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

export default function EditProfile() {
  const { user, updateUser } = useAuth();
  const { colors } = useAppTheme();
  const toast = useToast();
  const [name, setName] = useState(user?.displayName || '');
  const [address, setAddress] = useState(user?.address || '');
  const [age, setAge] = useState(user?.age ? toBengaliDigits(user.age) : '');
  const [photo, setPhoto] = useState<string | undefined>(user?.photoURL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return <Empty icon="log-in-outline" title="আগে লগইন করুন" />;

  const pick = async () => {
    setError(null);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (res.canceled || !res.assets?.[0]) return;
    try {
      setPhoto(await shrinkToDataUrl(res.assets[0].uri));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ছবি নেওয়া যায়নি।');
    }
  };

  const save = async () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) return setError('নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
    const ageNum = age.trim() ? Number(toAsciiDigits(age.trim())) : null;
    if (ageNum !== null && (!Number.isFinite(ageNum) || ageNum < 5 || ageNum > 120)) return setError('সঠিক বয়স লিখুন।');
    setError(null);
    setSaving(true);
    try {
      const result = await updateUserProfileDetails(user.uid, {
        displayName: cleanName,
        address: address.trim(),
        age: ageNum,
        ...(photo && photo !== user.photoURL ? { photoURL: photo } : {}),
      });
      updateUser({ ...result, age: ageNum ?? undefined });
      toast('প্রোফাইল সংরক্ষণ হয়েছে');
      router.back();
    } catch {
      setError('সংরক্ষণ করা যায়নি, আবার চেষ্টা করুন।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <View style={{ height: 110 }}>
          <Gradient from={colors.primary} to="#2D6A3A" />
          <View style={{ position: 'absolute', right: -30, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        </View>
        <View style={{ alignItems: 'center', marginTop: -56, gap: 6 }}>
          <Pressable onPress={pick} style={{ padding: 4, borderRadius: 60, backgroundColor: '#FFF' }}>
            <Avatar uri={photo} name={name} size={104} />
            <View style={{ position: 'absolute', right: 2, bottom: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, borderWidth: 3, borderColor: '#FFF', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="camera" size={16} color="#FFF" />
            </View>
          </Pressable>
          <T bold size={17}>
            {name.trim() || 'আপনার নাম'}
          </T>
          <T muted size={12.5}>
            {formatUserContact(user.email, user.phoneNumber)}
          </T>
        </View>

        <View style={{ padding: 16, gap: 14 }}>
          <View style={{ backgroundColor: '#FFF', borderRadius: 20, borderWidth: 1, borderColor: '#EFEAE2', padding: 16, gap: 14 }}>
            <T bold size={12.5} color="#8A847A">
              ব্যক্তিগত তথ্য
            </T>
            <Input label="নাম" icon="person-outline" value={name} onChangeText={setName} maxLength={80} />
            <Input label="ঠিকানা (ঐচ্ছিক)" icon="location-outline" value={address} onChangeText={setAddress} maxLength={200} />
            <Input label="বয়স (ঐচ্ছিক)" icon="calendar-outline" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
          </View>
          {canAddRecoveryEmail(user) ? <RecoveryEmailCard profile={user} /> : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingHorizontal: 4 }}>
            <Ionicons name="lock-closed-outline" size={14} color="#8A847A" style={{ marginTop: 3 }} />
            <T size={12} color="#8A847A" style={{ flex: 1, lineHeight: 19 }}>
              {canAddRecoveryEmail(user) ? 'মোবাইল নম্বর বদলাতে এডমিনের সাথে কথা বলুন।' : 'ইমেইল বা মোবাইল নম্বর বদলাতে এডমিনের সাথে কথা বলুন।'}
            </T>
          </View>
          {error ? <T color={colors.accent}>{error}</T> : null}
          <Button title="সংরক্ষণ করুন" icon="checkmark-circle-outline" loading={saving} onPress={save} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Mobile-number accounts: add a real email so "পাসওয়ার্ড ভুলে গেছেন?" can send a reset link. */
function RecoveryEmailCard({ profile }: { profile: UserProfile }) {
  const { colors } = useAppTheme();
  const toast = useToast();
  const [link, setLink] = useState<PhoneLogin | null>(null);
  const [linkedEmail, setLinkedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const phoneId = phoneIdFromAuthEmail(profile.email);
      const u = auth.currentUser;
      if (!phoneId || !u) return;
      await u.reload().catch(() => {});
      const real = u.email && !isPhoneAuthEmail(u.email) ? u.email : null;
      let l = await getPhoneLogin(phoneId);
      l = await syncPhoneLogin(u, phoneId, l).catch(() => l);
      if (!alive) return;
      setLinkedEmail(real);
      setLink(l);
    })().finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [profile.email]);

  const pending = link?.pendingEmail && link.pendingEmail !== linkedEmail ? link.pendingEmail : null;

  const submit = async () => {
    const clean = email.trim().toLowerCase();
    if (!isValidRecoveryEmail(clean)) return setError('সঠিক ইমেইল লিখুন।');
    if (clean === linkedEmail) return setError('এই ইমেইলটি আগেই যুক্ত আছে।');
    if (password.length < 6) return setError('আপনার বর্তমান পাসওয়ার্ড লিখুন।');
    setError(null);
    setBusy(true);
    try {
      await requestRecoveryEmail(profile, clean, password);
      setLink((l) => ({ ...(l || { uid: profile.uid }), pendingEmail: clean }));
      setEditing(false);
      setEmail('');
      setPassword('');
      toast(`${clean} ঠিকানায় একটা লিংক পাঠানো হয়েছে।`);
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      if (code === 'permission-denied' || /permission/i.test(String((e as Error)?.message))) {
        setError('এখন ইমেইল যোগ করা যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setError('পাসওয়ার্ড মিলছে না।');
      } else if (code === 'auth/email-already-in-use') {
        setError('এই ইমেইল দিয়ে আগেই অন্য একাউন্ট আছে। অন্য ইমেইল দিন।');
      } else setError(friendlyAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ backgroundColor: '#FFF', borderRadius: 20, borderWidth: 1, borderColor: '#EFEAE2', padding: 16, gap: 12 }}>
      <T bold size={12.5} color="#8A847A">
        পাসওয়ার্ড ভুলে গেলে
      </T>
      {loading ? (
        <T muted size={13}>
          দেখা হচ্ছে...
        </T>
      ) : (
        <>
          {linkedEmail ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <T size={13.5} style={{ flex: 1 }}>
                যুক্ত ইমেইল: <T bold size={13.5}>{linkedEmail}</T>
              </T>
            </View>
          ) : null}
          {pending ? (
            <T size={13} color="#8A5A00" style={{ lineHeight: 20, backgroundColor: '#FFF7E6', borderRadius: 12, padding: 10 }}>
              {pending} ঠিকানায় একটা লিংক পাঠানো হয়েছে। লিংকে চাপলে ইমেইলটি যুক্ত হবে, তারপর অ্যাপে আবার লগইন করতে হতে পারে। মেইল না পেলে স্প্যাম ফোল্ডার দেখুন।
            </T>
          ) : null}
          {!linkedEmail && !pending ? (
            <T size={13} color="#4B5563" style={{ lineHeight: 20 }}>
              আপনার একাউন্ট মোবাইল নম্বরে খোলা। একটা ইমেইল যোগ করলে পাসওয়ার্ড ভুলে গেলে সেখানে রিসেট লিংক যাবে। লগইন আগের মতো মোবাইল নম্বর দিয়েই হবে।
            </T>
          ) : null}
          {editing ? (
            <View style={{ gap: 12 }}>
              <Input label="ইমেইল" icon="at-outline" value={email} onChangeText={setEmail} placeholder="example@gmail.com" autoCapitalize="none" keyboardType="email-address" />
              <Input label="বর্তমান পাসওয়ার্ড" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="নিরাপত্তার জন্য" secureTextEntry autoCapitalize="none" />
              {error ? (
                <T size={13} color={colors.accent}>
                  {error}
                </T>
              ) : null}
              <Button title="লিংক পাঠান" icon="send-outline" loading={busy} onPress={submit} />
              <Pressable onPress={() => { setEditing(false); setError(null); }} style={{ alignSelf: 'center' }} hitSlop={8}>
                <T size={13} muted>
                  বাদ দিন
                </T>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start' }} hitSlop={8}>
              <T bold size={13.5} color={colors.primary}>
                {linkedEmail || pending ? 'ইমেইল বদলান' : '+ ইমেইল যোগ করুন'}
              </T>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}
