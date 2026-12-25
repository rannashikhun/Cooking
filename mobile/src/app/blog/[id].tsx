import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { PostReader } from '../../components/PostReader';
import { Empty, Loader, Pic } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { BLOGGER_URL } from '../../lib/config';
import { router } from '../../lib/nav';
import { sortByNewestCreatedAt } from '../../lib/service';

/** One blog post, laid out like the website's blog page. */
export default function BlogDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blogPosts, loaded } = useData();
  const { width } = useWindowDimensions();
  const post = blogPosts.find((p) => p.id === id);
  // Five more posts to read next: the same category first, then the newest.
  const more = useMemo(() => {
    if (!post) return [];
    const others = sortByNewestCreatedAt(blogPosts).filter((p) => p.id !== post.id);
    const same = others.filter((p) => post.category && p.category === post.category);
    return [...same, ...others.filter((p) => !same.includes(p))].slice(0, 5);
  }, [blogPosts, post]);
  if (!loaded) return <Loader />;
  if (!post) return <Empty icon="newspaper-outline" title="লেখাটি পাওয়া যায়নি" />;
  // The app's 16:9 thumbnail across the top stays as it was (their ask).
  const heroH = Math.min(Math.round((width * 9) / 16), 440);
  return (
    <>
      <Stack.Screen options={{ title: post.title }} />
      <PostReader
        kind="blog"
        hero={<Pic uri={post.imageUrl} style={{ width: '100%', height: heroH }} />}
        title={post.title}
        summary={post.excerpt}
        category={post.category}
        readTime={post.readTime}
        author={post.authorName || 'রান্না শিখুন'}
        content={post.content}
        shareText={`${post.title}\n\n${post.excerpt ? post.excerpt + '\n\n' : ''}রান্না শিখুন: ${BLOGGER_URL}`}
        related={more.map((p) => ({
          id: p.id,
          title: p.title,
          readTime: p.readTime,
          category: p.category,
          thumb: <Pic uri={p.imageUrl} style={{ width: '100%', height: '100%' }} />,
        }))}
        onOpenRelated={(rid) => router.push(`/blog/${rid}`)}
      />
    </>
  );
}
