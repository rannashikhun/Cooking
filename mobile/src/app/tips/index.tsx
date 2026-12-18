import { router } from 'expo-router';
import React from 'react';
import { FlatList, View } from 'react-native';
import { Badge, Card, Empty, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { sortByNewestCreatedAt } from '../../lib/service';

export default function Tips() {
  const { tips, loaded } = useData();
  const { colors } = useAppTheme();
  if (!loaded) return <Loader />;
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={sortByNewestCreatedAt(tips)}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      renderItem={({ item }) => (
        <Card onPress={() => router.push(`/tips/${item.id}`)} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {item.category ? <Badge label={item.category} color={colors.primary} /> : null}
            {item.readTime ? (
              <T muted size={12}>
                {item.readTime}
              </T>
            ) : null}
          </View>
          <T bold size={16}>
            {item.title}
          </T>
          <T muted size={13} lines={3}>
            {item.summary}
          </T>
        </Card>
      )}
      ListEmptyComponent={<Empty icon="bulb-outline" title="এখনও কোনো টিপস নেই" />}
    />
  );
}
