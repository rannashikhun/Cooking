import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { toBengaliDigits } from '../lib/format';
import { Gradient } from './Brand';
import { T } from './ui';

type IconName = keyof typeof Ionicons.glyphMap;

/** A rounded group of menu rows with an optional small heading. */
export function MenuGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <T bold size={12.5} color="#8A847A" style={{ paddingHorizontal: 6, letterSpacing: 0.3 }}>
          {title}
        </T>
      ) : null}
      <View style={{ backgroundColor: '#FFF', borderRadius: 18, borderWidth: 1, borderColor: '#EFEAE2', overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

export function MenuRow({ icon, label, hint, onPress, badge, tint, last }: { icon: IconName; label: string; hint?: string; onPress: () => void; badge?: number; tint?: string; last?: boolean }) {
  const { colors } = useAppTheme();
  const c = tint || colors.primary;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: pressed ? '#FAF8F4' : '#FFF', borderBottomWidth: last ? 0 : 1, borderBottomColor: '#F4F1EC' })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={19} color={c} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={14.5} bold color="#1F2937">
          {label}
        </T>
        {hint ? (
          <T size={11.5} color="#8A847A">
            {hint}
          </T>
        ) : null}
      </View>
      {badge ? (
        <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
          <T bold size={11} color="#FFF">
            {badge > 9 ? '৯+' : toBengaliDigits(badge)}
          </T>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={17} color="#C3BDB3" />
    </Pressable>
  );
}

/** "Talk to admin" card: a friendly chat card with the unread count. */
export function AdminChatCard({ unread, onPress }: { unread: number; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ borderRadius: 20, overflow: 'hidden', opacity: pressed ? 0.92 : 1 })}>
      <View style={{ backgroundColor: '#F1F6EF', borderWidth: 1, borderColor: colors.primary + '22', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          <Gradient from={colors.primary} to="#2D6A3A" />
          <Ionicons name="chatbubbles" size={25} color="#FFF" />
          {unread ? (
            <View style={{ position: 'absolute', top: 3, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent, borderWidth: 2, borderColor: '#FFF' }} />
          ) : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T bold size={15.5} color="#1F2937">
            এডমিনের সাথে কথা বলুন
          </T>
          <T size={12.5} color="#5B6B5E" style={{ lineHeight: 19 }}>
            {unread ? `${toBengaliDigits(unread)}টি নতুন বার্তা আছে` : 'রেসিপি, মেম্বারশিপ বা যেকোনো প্রশ্নে সরাসরি বার্তা পাঠান'}
          </T>
        </View>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-forward" size={17} color={colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

/** A small progress bar with a label, used on the member card. */
export function QuotaBar({ label, used, total, light, text }: { label: string; used: number; total: number; light?: boolean; text?: string }) {
  const pct = text ? 1 : total > 0 ? Math.min(1, used / total) : 0;
  return (
    <View style={{ flex: 1, gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={11.5} color={light ? 'rgba(255,255,255,0.85)' : '#7A746B'}>
          {label}
        </T>
        <T bold size={11.5} color={light ? '#FFF' : '#1F2937'}>
          {text ?? `${toBengaliDigits(used)}${total > 0 ? `/${toBengaliDigits(total)}` : ''}`}
        </T>
      </View>
      <View style={{ height: 5, borderRadius: 3, backgroundColor: light ? 'rgba(255,255,255,0.25)' : '#EEE9E0', overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: 5, borderRadius: 3, backgroundColor: light ? '#FFF' : '#1B4D24' }} />
      </View>
    </View>
  );
}

export function CrownBadge({ size = 18, color = '#F4C430' }: { size?: number; color?: string }) {
  return <MaterialCommunityIcons name="crown" size={size} color={color} />;
}
