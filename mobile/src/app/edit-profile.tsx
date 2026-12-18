import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { Avatar, Button, Card, Empty, Input, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { toBengaliDigits } from '../lib/format';
import { updateUserProfileDetails } from '../lib/service';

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
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Pressable onPress={pick}>
            <Avatar uri={photo} name={name} size={96} />
          </Pressable>
          <Pressable onPress={pick}>
            <T bold color={colors.primary}>
              ছবি বদলান
            </T>
          </Pressable>
        </Card>
        <Card style={{ gap: 14 }}>
          <Input label="নাম" icon="person-outline" value={name} onChangeText={setName} maxLength={80} />
          <Input label="ঠিকানা (ঐচ্ছিক)" icon="location-outline" value={address} onChangeText={setAddress} maxLength={200} />
          <Input label="বয়স (ঐচ্ছিক)" icon="calendar-outline" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
        </Card>
        {error ? <T color={colors.accent}>{error}</T> : null}
        <Button title="সংরক্ষণ করুন" icon="save-outline" loading={saving} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
