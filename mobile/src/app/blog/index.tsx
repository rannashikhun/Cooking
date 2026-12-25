import React, { useMemo } from 'react';
import { PostList, type PostItem } from '../../components/PostList';
import { Pic } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { formatBengaliDate } from '../../lib/format';
import { sortByNewestCreatedAt } from '../../lib/service';

/** All blog posts: chips with counts and the view button stay on top while scrolling. */
export default function Blog() {
  const { blogPosts, loaded } = useData();
  const items = useMemo<PostItem[]>(
    () =>
      sortByNewestCreatedAt(blogPosts).map((p) => ({
        id: p.id,
        title: p.title,
        summary: p.excerpt,
        category: p.category,
        readTime: p.readTime,
        date: formatBengaliDate(p.createdAt),
        thumb: (style) => <Pic uri={p.imageUrl} style={style as any} />,
      })),
    [blogPosts],
  );
  return <PostList kind="blog" items={items} loaded={loaded} />;
}
