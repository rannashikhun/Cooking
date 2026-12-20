import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable } from 'react-native';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { Empty, T } from './ui';

/**
 * Shown where a list would be empty because the server could not answer:
 * "server busy" (the database's daily limit) or "no connection", with a retry.
 */
export function DataError() {
  const { errorKind, reload } = useData();
  const { colors } = useAppTheme();
  const busy = errorKind === 'busy';
  return (
    <Empty
      icon={busy ? 'time-outline' : 'cloud-offline-outline'}
      title={busy ? 'রেসিপি আনতে একটু দেরি হচ্ছে' : 'রেসিপি আনা যাচ্ছে না'}
      text={busy ? 'সার্ভার এই মুহূর্তে ব্যস্ত। কিছুক্ষণ পর নিজে থেকেই আবার চেষ্টা হবে।' : 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'}
      action={
        <Pressable
          onPress={reload}
          style={{ marginTop: 6, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Ionicons name="refresh" size={17} color="#FFF" />
          <T bold color="#FFF">আবার চেষ্টা করুন</T>
        </Pressable>
      }
    />
  );
}
