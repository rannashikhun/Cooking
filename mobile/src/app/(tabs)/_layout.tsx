import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { BottomBar } from '../../components/BottomBar';
import { useAppTheme } from '../../context/ThemeContext';

/**
 * Five tabs in the bottom menu: হোম, রেসিপি, প্রিমিয়াম, ক্যাটাগরি, প্রিয়. The bar itself is our own
 * component, so it always sits above the phone's home/back buttons.
 * Each tab screen draws its own top bar (AppHeader).
 */
export default function TabsLayout() {
  const { theme } = useAppTheme();
  return (
    <Tabs tabBar={(props) => <BottomBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'হোম' }} />
      <Tabs.Screen name="recipes" options={{ title: 'রেসিপি' }} />
      <Tabs.Screen name="premium" options={{ title: 'প্রিমিয়াম', href: theme.showPremiumTab ? undefined : null }} />
      <Tabs.Screen name="categories" options={{ title: 'ক্যাটাগরি' }} />
      <Tabs.Screen name="favorites" options={{ title: 'প্রিয়' }} />
      {/* No profile button in the menu any more (their ask, Dec 25): the
          profile opens from the round picture at the top and the side menu. */}
      <Tabs.Screen name="profile" options={{ title: 'প্রোফাইল', href: null }} />
    </Tabs>
  );
}
