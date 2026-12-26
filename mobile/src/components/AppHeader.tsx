import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { toBengaliDigits } from '../lib/format';
import { BrandMark } from './Brand';
import { NotificationPopup } from './NotificationPopup';
import { Avatar, T } from './ui';

/**
 * The top bar of the main screens, like the website's mobile header:
 * menu on the left, logo in the middle, notifications and profile on the right.
 */
export function AppHeader({ title }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { user, unreadCount, unreadMessages } = useAuth();
  const { openMenu } = useUi();
  const badge = unreadCount + unreadMessages;
  const [popup, setPopup] = useState(false);

  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: colors.card,
        borderBottomWidth: 1,
        borderBottomColor: '#EFEDE8',
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
        zIndex: 10,
      }}
    >
      <View style={{ height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
        <IconBtn icon="menu" onPress={openMenu} label="মেনু খুলুন" />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {title ? (
            <T bold size={18} lines={1}>
              {title}
            </T>
          ) : (
            <Pressable onPress={() => router.navigate('/')} hitSlop={6}>
              <BrandMark compact />
            </Pressable>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {user ? (
            <Pressable onPress={() => setPopup(true)} accessibilityLabel="নোটিফিকেশন" style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="notifications-outline" size={23} color="#1A1A1A" />
              {badge > 0 ? (
                <View style={{ position: 'absolute', top: 7, right: 5, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.card }}>
                  <T bold size={9} color="#FFF" style={{ lineHeight: 12 }}>
                    {badge > 9 ? '৯+' : toBengaliDigits(badge)}
                  </T>
                </View>
              ) : null}
            </Pressable>
          ) : null}
          <Pressable
            // Opens the same page the old প্রোফাইল button in the bottom menu opened,
            // for guests too (login card + the other options), not the login page (their ask, Dec 26).
            onPress={() => router.navigate('/profile')}
            accessibilityLabel="প্রোফাইল"
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            {user ? (
              <View style={{ borderRadius: 18, borderWidth: 1.5, borderColor: colors.primary + '55', padding: 1 }}>
                <Avatar uri={user.photoURL} name={user.displayName} size={30} />
              </View>
            ) : (
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#222222', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={16} color="#FFF" />
              </View>
            )}
          </Pressable>
        </View>
      </View>
      <NotificationPopup open={popup} onClose={() => setPopup(false)} />
    </View>
  );
}

function IconBtn({ icon, onPress, label }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#F3F4F6' : 'transparent' })}>
      <Ionicons name={icon} size={26} color="#1A1A1A" />
    </Pressable>
  );
}
