import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { Gradient } from './Brand';
import { T } from './ui';

export type PlanLook = 'free' | 'standard' | 'pro';

export function planPalette(look: PlanLook, primary: string, accent: string) {
  if (look === 'standard') return { main: '#C69214', from: '#B8860B', to: '#E2B73B', tint: '#FBF5E6', icon: 'diamond' as const };
  if (look === 'pro') return { main: accent, from: '#9E1C19', to: '#D14E28', tint: '#FCEFEC', icon: 'flame' as const };
  return { main: primary, from: '#123A1B', to: '#2D6A3A', tint: '#F1F6EF', icon: 'leaf' as const };
}

/**
 * One membership plan card. Prices come from Google Play (in the web
 * preview, example prices), features are written for the app.
 */
export function PlanCard({
  look,
  name,
  price,
  per,
  note,
  badge,
  features,
  current,
  button,
  onPress,
  disabled,
  busy,
}: {
  look: PlanLook;
  name: string;
  price: string;
  per?: string;
  note?: string;
  badge?: string;
  features: string[];
  current?: boolean;
  button: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const { colors } = useAppTheme();
  const p = planPalette(look, colors.primary, colors.accent);
  const active = Boolean(onPress) && !disabled;
  return (
    <View
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        borderWidth: current ? 2 : 1,
        borderColor: current ? p.main : '#ECE7DD',
        overflow: 'hidden',
        shadowColor: '#3B2A14',
        shadowOpacity: 0.08,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      <View style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18 }}>
        <Gradient from={p.from} to={p.to} angle="right" />
        <View style={{ position: 'absolute', right: -24, top: -30, width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.10)' }} />
        <View style={{ position: 'absolute', right: 40, bottom: -36, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={p.icon} size={20} color="#FFF" />
          </View>
          <T bold size={19} color="#FFF" style={{ flex: 1 }}>
            {name}
          </T>
          {current ? (
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="checkmark-circle" size={13} color={p.main} />
              <T bold size={11} color={p.main}>
                চালু আছে
              </T>
            </View>
          ) : badge ? (
            <View style={{ backgroundColor: '#F4C430', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <T bold size={11} color="#3D2A00">
                {badge}
              </T>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 12 }}>
          <T bold size={30} color="#FFF" style={{ lineHeight: 40 }}>
            {price}
          </T>
          {per ? (
            <T size={13.5} color="rgba(255,255,255,0.88)" style={{ marginBottom: 7 }}>
              {per}
            </T>
          ) : null}
        </View>
        {note ? (
          <T size={12.5} color="rgba(255,255,255,0.92)">
            {note}
          </T>
        ) : null}
      </View>
      <View style={{ padding: 18, gap: 11 }}>
        {features.map((f, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: p.tint, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <Ionicons name="checkmark" size={13} color={p.main} />
            </View>
            <T size={14.5} style={{ flex: 1, lineHeight: 23 }}>
              {f}
            </T>
          </View>
        ))}
        <Pressable
          onPress={onPress}
          disabled={!active || busy}
          style={({ pressed }) => ({
            marginTop: 8,
            borderRadius: 999,
            paddingVertical: 13,
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
            backgroundColor: active ? (current ? p.tint : p.main) : p.tint,
            borderWidth: active && !current ? 0 : 1,
            borderColor: p.main + '40',
            opacity: pressed ? 0.88 : 1,
          })}
        >
          {busy ? <ActivityIndicator size="small" color={current || !active ? p.main : '#FFF'} /> : null}
          <T bold size={14.5} color={active && !current ? '#FFF' : p.main}>
            {button}
          </T>
        </Pressable>
      </View>
    </View>
  );
}
