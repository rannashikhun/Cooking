import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdBanner } from '../../components/AdBanner';
import { AdInList } from '../../components/AdInList';
import { AppHeader } from '../../components/AppHeader';
import { DataError } from '../../components/DataError';
import { Pagination } from '../../components/Pagination';
import { RecipeCard } from '../../components/RecipeCard';
import { Empty, Loader, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { adUnlocksLeftToday, hasPremiumAccess } from '../../lib/access';
import { toBengaliDigits } from '../../lib/format';
import type { Recipe } from '../../lib/types';

const PAGE_SIZE = 10;

/** The footer menu's প্রিমিয়াম page: every premium recipe, newest first. */
export default function PremiumScreen() {
  const { recipes, loaded, error } = useData();
  const { user, adUnlocks } = useAuth();
  const { colors, theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(1);
  const listRef = useRef<FlatList<Recipe>>(null);

  const list = useMemo(() => recipes.filter((r) => r.isPremium), [recipes]);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const isAdmin = user?.role === 'admin';
  const unlocked = isAdmin || hasPremiumAccess(user);
  const left = user ? adUnlocksLeftToday(adUnlocks) : 0;
  const note = unlocked
    ? 'আপনার অ্যাকাউন্টে প্রিমিয়াম রেসিপি খোলা আছে। বিজ্ঞাপন ছাড়াই পড়ুন।'
    : !theme.adsEnabled
    ? 'প্রিমিয়াম রেসিপিগুলো প্রিমিয়াম অ্যাকাউন্টে খোলা যায়।'
    : user
    ? left > 0
      ? `ছোট একটি বিজ্ঞাপন দেখে প্রিমিয়াম রেসিপি খুলতে পারবেন। আজ আরও ${toBengaliDigits(left)}টি খোলা যাবে।`
      : 'আজকের বিজ্ঞাপন দেখে খোলার সুযোগ শেষ। কাল আবার খুলতে পারবেন, আর আগে খোলা রেসিপিগুলো খোলাই থাকবে।'
    : 'লগইন করে ছোট একটি বিজ্ঞাপন দেখে প্রিমিয়াম রেসিপি খুলতে পারবেন।';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      {!loaded ? (
        <Loader label="প্রিমিয়াম রেসিপি আসছে..." />
      ) : (
        <FlatList
          ref={listRef}
          data={shown}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ paddingBottom: 24 + Math.max(insets.bottom, 6) }}
          ListHeaderComponent={
            <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFF4D6', alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="crown" size={18} color="#C69214" />
                </View>
                <T bold size={17} style={{ flex: 1 }}>
                  প্রিমিয়াম রেসিপি
                </T>
                <T muted size={12.5}>
                  {toBengaliDigits(list.length)}টি
                </T>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFF8E6', borderColor: '#F1DFAE', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 }}>
                <MaterialCommunityIcons name={unlocked ? 'lock-open-variant-outline' : 'play-circle-outline'} size={17} color="#9A6F07" style={{ marginTop: 2 }} />
                <T size={12.5} color="#6B4E05" style={{ flex: 1, lineHeight: 20 }}>
                  {note}
                </T>
              </View>
            </View>
          }
          renderItem={({ item, index }) => (
            <>
              <RecipeCard recipe={item} layout="feature" />
              <AdInList index={index} />
            </>
          )}
          ListFooterComponent={
            list.length ? (
              <>
                <Pagination page={page} totalPages={totalPages} onChange={goPage} />
                <AdBanner />
              </>
            ) : undefined
          }
          ListEmptyComponent={
            error && recipes.length === 0 ? (
              <DataError />
            ) : (
              <Empty icon="diamond-outline" title="এখনও কোনো প্রিমিয়াম রেসিপি নেই" text="নতুন প্রিমিয়াম রেসিপি এলে এখানে দেখা যাবে।" />
            )
          }
        />
      )}
    </View>
  );
}
