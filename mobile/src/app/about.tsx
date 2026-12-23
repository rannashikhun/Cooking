import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Card, Pic, T } from '../components/ui';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { BLOGGER_URL, PRIVACY_URL } from '../lib/config';
import { whatsappLink } from '../lib/siteExtras';

export default function About() {
  const { theme, colors } = useAppTheme();
  const { siteSettings, siteExtras } = useData();
  const email = siteSettings?.contactEmail || '';
  const phone = siteSettings?.contactPhone || '';
  const address = siteSettings?.contactAddress || '';
  const about = siteSettings?.footerNote || '';
  const wa = whatsappLink(siteExtras.whatsappNumber);

  const rows: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress?: () => void }[] = [];
  if (phone) rows.push({ icon: 'call-outline', label: phone, onPress: () => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`) });
  if (email) rows.push({ icon: 'mail-outline', label: email, onPress: () => Linking.openURL(`mailto:${email}`) });
  if (wa) rows.push({ icon: 'logo-whatsapp', label: `WhatsApp: ${siteExtras.whatsappNumber}`, onPress: () => Linking.openURL(wa) });
  if (address) rows.push({ icon: 'location-outline', label: address });
  const social: [keyof typeof siteExtras.social, keyof typeof Ionicons.glyphMap, string][] = [
    ['facebook', 'logo-facebook', 'Facebook পেজ'],
    ['youtube', 'logo-youtube', 'YouTube চ্যানেল'],
    ['instagram', 'logo-instagram', 'Instagram'],
    ['tiktok', 'logo-tiktok', 'TikTok'],
  ];
  for (const [k, icon, label] of social) {
    const url = siteExtras.social[k];
    if (url) rows.push({ icon, label, onPress: () => Linking.openURL(url) });
  }
  rows.push({ icon: 'globe-outline', label: 'ওয়েবসাইট দেখুন', onPress: () => WebBrowser.openBrowserAsync(theme.bloggerUrl || BLOGGER_URL) });
  rows.push({ icon: 'shield-checkmark-outline', label: 'গোপনীয়তা নীতি', onPress: () => WebBrowser.openBrowserAsync(PRIVACY_URL) });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
        {theme.logoUrl ? <Pic uri={theme.logoUrl} style={{ width: 80, height: 80, borderRadius: 40 }} /> : <Ionicons name="restaurant" size={56} color={colors.primary} />}
        <T bold size={22}>
          {theme.appName}
        </T>
        {theme.tagline ? (
          <T muted center>
            {theme.tagline}
          </T>
        ) : null}
        {about ? (
          <T center size={14} style={{ marginTop: 6 }}>
            {about}
          </T>
        ) : null}
      </Card>
      <Card style={{ padding: 0 }}>
        {rows.map((r, i) => (
          <Pressable
            key={i}
            onPress={r.onPress}
            disabled={!r.onPress}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: '#F1F1F1' }}
          >
            <Ionicons name={r.icon} size={21} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T selectable>{r.label}</T>
            </View>
            {r.onPress ? <Ionicons name="open-outline" size={16} color={colors.muted} /> : null}
          </Pressable>
        ))}
      </Card>
    </ScrollView>
  );
}
