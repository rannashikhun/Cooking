import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { BottomBar } from '../../components/BottomBar';
import { useAppTheme } from '../../context/ThemeContext';

/**
 * Five tabs like the website's bottom menu. The bar itself is our own
 * component, so it always sits above the phone's home/back buttons.
 * Each tab screen draws its own top bar (AppHeader).
 */
export default function TabsLayout() {
  const { theme } = useAppTheme();
  return (
    <Tabs tabBar={(props) => <BottomBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'হোম' }} />
      <Tabs.Screen name="recipes" options={{ title: 'রেসিপি' }} />
      <Tabs.Screen name="membership" options={{ title: 'মেম্বারশিপ', href: theme.showMembershipTab && theme.purchasesEnabled ? undefined : null }} />
      <Tabs.Screen name="favorites" options={{ title: 'প্রিয়' }} />
      <Tabs.Screen name="profile" options={{ title: 'প্রোফাইল' }} />
    </Tabs>
  );
}
