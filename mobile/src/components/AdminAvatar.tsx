import { Image } from 'expo-image';
import { doc, getDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { db } from '../lib/firebase';
import { resolveImageUrl } from '../lib/format';
import { Avatar } from './ui';

const LOGO = require('../../assets/logo-icon.png');

/** The admin's public name and picture, saved by the admin apps in appConfig/adminProfile (appName = name, logoUrl = picture). */
export type AdminProfile = { name: string; photo: string };

const photoOk = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= 160_000 && /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(v);

let cache: AdminProfile | null = null;
let loading: Promise<AdminProfile> | null = null;

export function loadAdminProfile(): Promise<AdminProfile> {
  if (cache) return Promise.resolve(cache);
  if (!loading) {
    loading = getDoc(doc(db, 'appConfig', 'adminProfile'))
      .then((snap) => {
        const name = snap.exists() ? String(snap.get('appName') || '').trim().slice(0, 40) : '';
        const p = snap.exists() ? snap.get('logoUrl') : '';
        return { name, photo: photoOk(p) ? p : '' };
      })
      .catch(() => ({ name: '', photo: '' }))
      .then((p) => {
        cache = p;
        return p;
      });
  }
  return loading;
}

/** The admin profile, or null until it has been read once. */
export function useAdminProfile(): AdminProfile | null {
  const [p, setP] = useState<AdminProfile | null>(cache);
  useEffect(() => {
    let alive = true;
    loadAdminProfile().then((v) => alive && setP(v));
    return () => {
      alive = false;
    };
  }, []);
  return p;
}

/** The admin's own picture if there is one, otherwise the app's logo (from অ্যাপ কাস্টমাইজ, else the bundled one). */
export function AdminAvatar({ uri, size }: { uri?: string; size: number }) {
  const { theme } = useAppTheme();
  const own = resolveImageUrl(uri);
  const [failed, setFailed] = useState(false);
  if (own && !failed) return <Avatar uri={own} name="র" size={size} />;
  const custom = resolveImageUrl(theme.logoUrl);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E2D6', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image source={custom ? { uri: custom } : LOGO} onError={() => setFailed(true)} style={{ width: size * 0.78, height: size * 0.78 }} contentFit="contain" />
    </View>
  );
}
