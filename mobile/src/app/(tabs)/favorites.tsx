import { router } from 'expo-router';
import React from 'react';
import { FlatList, View } from 'react-native';
import { RecipeCard } from '../../components/RecipeCard';
import { Button, Empty } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';

export default function Favorites() {
  const { user } = useAuth();
  const { recipes } = useData();
  const { colors } = useAppTheme();

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <Empty
          icon="heart-outline"
          title="প্রিয় রেসিপি সংরক্ষণ করুন"
          text="লগইন করে পছন্দের রেসিপিতে ♥ চাপুন, এখানে জমা থাকবে।"
          action={<Button title="লগইন করুন" onPress={() => router.push('/login')} style={{ marginTop: 8 }} />}
        />
      </View>
    );
  }
  const favs = (user.favoriteRecipeIds || [])
    .map((id) => recipes.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={favs}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ paddingVertical: 16 }}
      renderItem={({ item }) => <RecipeCard recipe={item} layout="list" />}
      ListEmptyComponent={
        <Empty
          icon="heart-outline"
          title="এখনও কোনো প্রিয় রেসিপি নেই"
          text="রেসিপির পাতায় ♥ চাপলে এখানে দেখাবে।"
          action={<Button title="রেসিপি দেখুন" onPress={() => router.push('/recipes')} style={{ marginTop: 8 }} />}
        />
      }
    />
  );
}
