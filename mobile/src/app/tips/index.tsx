import React, { useMemo } from 'react';
import { PostList, type PostItem } from '../../components/PostList';
import { TipThumb, tipToneFor } from '../../components/TipLook';
import { useData } from '../../context/DataContext';
import { sortByNewestCreatedAt } from '../../lib/service';

/** All tips: chips with counts and the view button stay on top while scrolling. */
export default function Tips() {
  const { tips, loaded } = useData();
  const items = useMemo<PostItem[]>(() => {
    const sorted = sortByNewestCreatedAt(tips);
    const cats = [...new Set(sorted.map((t) => t.category).filter(Boolean))];
    return sorted.map((t) => ({
      id: t.id,
      title: t.title,
      summary: t.summary,
      category: t.category,
      readTime: t.readTime,
      tone: tipToneFor(t.category, cats).main,
      thumb: (style, iconSize) => <TipThumb tip={t} tone={tipToneFor(t.category, cats)} style={style as any} iconSize={iconSize} />,
    }));
  }, [tips]);
  return <PostList kind="tip" items={items} loaded={loaded} />;
}
