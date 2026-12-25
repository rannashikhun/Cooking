import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { PostReader } from '../../components/PostReader';
import { TipThumb, tipToneFor } from '../../components/TipLook';
import { Empty, Loader } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { BLOGGER_URL } from '../../lib/config';
import { router } from '../../lib/nav';
import { sortByNewestCreatedAt } from '../../lib/service';

/** One tip, laid out like the website's tip page. */
export default function TipDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tips, loaded } = useData();
  const { width } = useWindowDimensions();
  const sorted = useMemo(() => sortByNewestCreatedAt(tips), [tips]);
  const cats = useMemo(() => [...new Set(sorted.map((t) => t.category).filter(Boolean))], [sorted]);
  const tip = tips.find((t) => t.id === id);
  // Five more tips to read next: the same category first, then the newest.
  const more = useMemo(() => {
    if (!tip) return [];
    const others = sorted.filter((t) => t.id !== tip.id);
    const same = others.filter((t) => tip.category && t.category === tip.category);
    return [...same, ...others.filter((t) => !same.includes(t))].slice(0, 5);
  }, [sorted, tip]);
  if (!loaded) return <Loader />;
  if (!tip) return <Empty icon="bulb-outline" title="টিপসটি পাওয়া যায়নি" />;
  // The app's 16:9 thumbnail across the top stays as it was (their ask).
  const heroH = Math.min(Math.round((width * 9) / 16), 440);
  return (
    <>
      <Stack.Screen options={{ title: tip.title }} />
      <PostReader
        kind="tip"
        hero={<TipThumb tip={tip} tone={tipToneFor(tip.category, cats)} style={{ width: '100%', height: heroH }} iconSize={56} />}
        title={tip.title}
        summary={tip.summary}
        category={tip.category}
        readTime={tip.readTime}
        content={tip.content}
        shareText={`${tip.title}\n\n${tip.summary ? tip.summary + '\n\n' : ''}রান্না শিখুন: ${BLOGGER_URL}`}
        related={more.map((t) => ({
          id: t.id,
          title: t.title,
          readTime: t.readTime,
          category: t.category,
          thumb: <TipThumb tip={t} tone={tipToneFor(t.category, cats)} style={{ width: '100%', height: '100%' }} iconSize={40} />,
        }))}
        onOpenRelated={(rid) => router.push(`/tips/${rid}`)}
      />
    </>
  );
}
