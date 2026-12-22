import { Ionicons } from '@expo/vector-icons';
import { router } from '../../lib/nav';
import React from 'react';
import { FlatList, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { RecipeCard } from '../../components/RecipeCard';
import { Button, Empty, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { toBengaliDigits } from '../../lib/format';
import { AdBanner } from '../../components/AdBanner';
import { useBottomSpace, useTabBarScroll } from '../../components/BottomBar';

export default function Favorites() {
  const { user } = useAuth();
  const { recipes } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const onBarScroll = useTabBarScroll();

  const favs = (user?.favoriteRecipeIds || [])
    .map((id) => recipes.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      {!user ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingBottom: bottomSpace }}>
          <Empty
            icon="heart-outline"
            title="প্রিয় রেসিপি সংরক্ষণ করুন"
            text="লগইন করে পছন্দের রেসিপিতে ♥ চাপুন, এখানে জমা থাকবে।"
            action={<Button title="লগইন করুন" onPress={() => router.push('/login')} style={{ marginTop: 8 }} />}
          />
        </View>
      ) : (
        <FlatList
          data={favs}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          onScroll={onBarScroll}
          scrollEventThrottle={32}
          ListFooterComponent={favs.length ? <AdBanner /> : undefined}
          ListHeaderComponent={
            favs.length ? (
              <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6 }}>
                <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: '#FDECEC', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="heart" size={16} color="#E0245E" />
                </View>
                <T bold size={17} style={{ flex: 1 }}>
                  প্রিয় রেসিপি
                </T>
                <T muted size={12.5}>
                  {toBengaliDigits(favs.length)}টি
                </T>
              </View>
              <View style={{ marginHorizontal: 16, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#EEF6F0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Ionicons name="cloud-download-outline" size={16} color="#1E7B34" />
                <T size={12} color="#1E5A2B" style={{ flex: 1 }}>নেট ছাড়া পড়তে ফ্রি রেসিপির পাতার ওপরের ডাউনলোড বোতাম চাপুন, সর্বোচ্চ ৫টি রাখা যায়।</T>
              </View>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => <RecipeCard recipe={item} layout="list" />}
          ListEmptyComponent={
            <Empty
              icon="heart-outline"
              title="এখনও কোনো প্রিয় রেসিপি নেই"
              text="রেসিপির পাতায় ‘প্রিয়তে রাখুন’ চাপলে এখানে দেখাবে।"
              action={<Button title="রেসিপি দেখুন" onPress={() => router.navigate('/recipes')} style={{ marginTop: 8 }} />}
            />
          }
        />
      )}
    </View>
  );
}
