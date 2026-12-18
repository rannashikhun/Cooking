import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Gradient } from '../components/Brand';
import { Avatar, Button, Empty, Input, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { toBengaliDigits } from '../lib/format';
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
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingHorizontal: 4 }}>
            <Ionicons name="lock-closed-outline" size={14} color="#8A847A" style={{ marginTop: 3 }} />
            <T size={12} color="#8A847A" style={{ flex: 1, lineHeight: 19 }}>
              ইমেইল বা মোবাইল নম্বর বদলাতে এডমিনের সাথে কথা বলুন।
            </T>
          </View>
          {error ? <T color={colors.accent}>{error}</T> : null}
          <Button title="সংরক্ষণ করুন" icon="checkmark-circle-outline" loading={saving} onPress={save} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
