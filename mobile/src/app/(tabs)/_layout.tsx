import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAppTheme } from '../../context/ThemeContext';

export default function TabsLayout() {
  const { colors, font } = useAppTheme();
  const { unreadCount, unreadMessages } = useAuth();
  const badge = unreadCount + unreadMessages;
  const icon =
    (name: keyof typeof Ionicons.glyphMap) =>
    ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.card, height: 62, paddingTop: 6 },
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontFamily: font.bold, fontSize: 18 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'হোম', headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="recipes" options={{ title: 'রেসিপি', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="favorites" options={{ title: 'প্রিয়', tabBarIcon: icon('heart') }} />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'নোটিফিকেশন',
          tabBarIcon: icon('notifications'),
          tabBarBadge: badge > 0 ? (badge > 9 ? '9+' : badge) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'প্রোফাইল', tabBarIcon: icon('person-circle') }} />
    </Tabs>
  );
}
