import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Switch, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getPushPermission, isPushEnabled, setPushEnabled, type PushPermission } from '../lib/push';
import { Card, T } from './ui';

/** "ফোনে নোটিফিকেশন" on/off, shown at the top of the notifications page. */
export function PushSwitch() {
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const toast = useToast();
  const [perm, setPerm] = useState<PushPermission>('undetermined');
  const [on, setOn] = useState(isPushEnabled());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushPermission().then(setPerm).catch(() => {});
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') getPushPermission().then(setPerm).catch(() => {});
    });
    return () => sub.remove();
  }, []);

  if (Platform.OS === 'web') return null;
  if (perm === 'unsupported') return null;

  const active = on && perm === 'granted';
  const change = async (next: boolean) => {
    if (busy) return;
    if (next && perm === 'denied') {
      toast('ফোনের সেটিংসে রান্না শিখুনের নোটিফিকেশন চালু করুন।');
      Linking.openSettings().catch(() => {});
      return;
    }
    setBusy(true);
    const ok = await setPushEnabled(next, user?.uid || null);
    setOn(next);
    setPerm(await getPushPermission());
    setBusy(false);
    if (next && !ok) toast('নোটিফিকেশনের অনুমতি পাওয়া যায়নি।');
    else toast(next ? 'নোটিফিকেশন চালু হয়েছে' : 'নোটিফিকেশন বন্ধ হয়েছে');
  };

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Ionicons name={active ? 'notifications' : 'notifications-off-outline'} size={24} color={active ? colors.primary : colors.muted} />
      <View style={{ flex: 1 }}>
        <T bold>ফোনে নোটিফিকেশন</T>
        <T muted size={13}>
          {perm === 'denied' ? 'ফোনের সেটিংসে বন্ধ আছে, চাপলে সেটিংস খুলবে' : 'নতুন রেসিপি, নোটিস ও নতুন ভার্সনের খবর'}
        </T>
      </View>
      <Switch
        value={active}
        onValueChange={change}
        disabled={busy}
        trackColor={{ true: colors.primary + '88', false: '#D6D3CE' }}
        thumbColor={active ? colors.primary : '#F4F3F1'}
      />
    </Card>
  );
}
