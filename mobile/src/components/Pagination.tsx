import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { toBengaliDigits } from '../lib/format';
import { LOOK } from '../lib/look';
import { T } from './ui';

const BTN = 40;
const SPACE = 6;
const GAP_W = 18;

/**
 * Page numbers to show, like the website: every page when there are few,
 * otherwise the first, the last and the pages around the current one
 * (`near` pages on each side), with "…" for the gaps.
 */
function pageList(page: number, total: number, near: number): (number | null)[] {
  const out: (number | null)[] = [];
  let last = 0;
  for (let k = 1; k <= total; k++) {
    if (!(total <= 5 || k === 1 || k === total || Math.abs(k - page) <= near)) continue;
    if (k - last > 1) out.push(null);
    out.push(k);
    last = k;
  }
  return out;
}

/**
 * The website's pager (www.rannashikhun.com): rounded square buttons,
 * "আগের" on the left, the page numbers, "পরের পাতা" on the right, the
 * current page filled in orange, and a line under it with the total.
 * On a narrow phone the side buttons drop their words and, if still
 * needed, fewer page numbers are shown, so it always stays on one line.
 */
export function Pagination({
  page,
  totalPages,
  onChange,
  total,
  unit = 'রেসিপি',
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
  /** How many items the whole list has, for the line under the numbers. */
  total?: number;
  /** What the items are called in that line: রেসিপি, টিপস, লেখা. */
  unit?: string;
}) {
  const { scale } = useAppTheme();
  const [width, setWidth] = useState(0);
  if (totalPages <= 1) return null;
  const cur = Math.min(Math.max(1, page), totalPages);
  const hasPrev = cur > 1;
  const hasNext = cur < totalPages;

  // Pick the widest layout that fits the space we have.
  const prevW = (words: boolean) => (hasPrev ? (words ? 30 + 34 * scale : BTN) + SPACE : 0);
  const nextW = (words: boolean) => (hasNext ? (words ? 30 + 62 * scale : BTN) + SPACE : 0);
  const listW = (near: number) =>
    pageList(cur, totalPages, near).reduce<number>((sum, p) => sum + (p === null ? GAP_W : BTN) + SPACE, 0);
  const options: { prevWords: boolean; nextWords: boolean; near: number }[] = [
    { prevWords: true, nextWords: true, near: 1 },
    { prevWords: false, nextWords: true, near: 1 },
    { prevWords: false, nextWords: false, near: 1 },
    { prevWords: false, nextWords: false, near: 0 },
  ];
  const pick =
    (width > 0 && options.find((o) => prevW(o.prevWords) + nextW(o.nextWords) + listW(o.near) - SPACE <= width)) ||
    (width > 0 ? options[options.length - 1] : options[0]);
  const pages = pageList(cur, totalPages, pick.near);

  return (
    <View style={{ marginHorizontal: 16, marginTop: 14, marginBottom: 12, alignItems: 'center' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View accessibilityRole="tablist" accessibilityLabel="পাতা" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE }}>
        {hasPrev ? <Side dir={-1} words={pick.prevWords} onPress={() => onChange(cur - 1)} /> : null}
        {pages.map((p, i) =>
          p === null ? (
            <View key={`gap${i}`} style={{ width: GAP_W, alignItems: 'center' }}>
              <T bold size={14} color={LOOK.muted}>
                …
              </T>
            </View>
          ) : p === cur ? (
            <View
              key={p}
              accessibilityLabel={`পাতা ${toBengaliDigits(p)}, এখন খোলা`}
              style={{
                minWidth: BTN,
                height: BTN,
                paddingHorizontal: 8,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: LOOK.orange,
                borderWidth: 1,
                borderColor: LOOK.orange,
                shadowColor: LOOK.orange,
                shadowOpacity: 0.3,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              }}
            >
              <T bold size={14.5} color="#FFFFFF">
                {toBengaliDigits(p)}
              </T>
            </View>
          ) : (
            <Pressable
              key={p}
              onPress={() => onChange(p)}
              accessibilityLabel={`পাতা ${toBengaliDigits(p)}`}
              style={({ pressed }) => ({
                minWidth: BTN,
                height: BTN,
                paddingHorizontal: 8,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? LOOK.orangeSoft : '#FFFFFF',
                borderWidth: 1,
                borderColor: pressed ? '#F6C9A5' : LOOK.line,
              })}
            >
              {({ pressed }) => (
                <T bold size={14.5} color={pressed ? LOOK.orange : LOOK.ink}>
                  {toBengaliDigits(p)}
                </T>
              )}
            </Pressable>
          )
        )}
        {hasNext ? <Side dir={1} words={pick.nextWords} onPress={() => onChange(cur + 1)} /> : null}
      </View>
      {total ? (
        <T size={12.5} color={LOOK.muted} center style={{ marginTop: 10 }}>
          মোট {toBengaliDigits(total)}টি {unit} · পাতা {toBengaliDigits(cur)} / {toBengaliDigits(totalPages)}
        </T>
      ) : (
        <T size={12.5} color={LOOK.muted} center style={{ marginTop: 10 }}>
          পাতা {toBengaliDigits(cur)} / {toBengaliDigits(totalPages)}
        </T>
      )}
    </View>
  );
}

/** "আগের" / "পরের পাতা" button; only the arrow when space is short. */
function Side({ dir, words, onPress }: { dir: -1 | 1; words: boolean; onPress: () => void }) {
  const label = dir < 0 ? 'আগের' : 'পরের পাতা';
  const icon = dir < 0 ? 'chevron-back' : 'chevron-forward';
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={dir < 0 ? 'আগের পাতা' : 'পরের পাতা'}
      hitSlop={4}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        minWidth: BTN,
        height: BTN,
        paddingHorizontal: words ? 13 : 0,
        borderRadius: 12,
        backgroundColor: pressed ? LOOK.orangeSoft : '#FFFFFF',
        borderWidth: 1,
        borderColor: pressed ? '#F6C9A5' : LOOK.line,
      })}
    >
      {({ pressed }) => (
        <>
          {dir < 0 ? <Ionicons name={icon} size={16} color={pressed ? LOOK.orange : LOOK.ink} /> : null}
          {words ? (
            <T bold size={14} color={pressed ? LOOK.orange : LOOK.ink}>
              {label}
            </T>
          ) : null}
          {dir > 0 ? <Ionicons name={icon} size={16} color={pressed ? LOOK.orange : LOOK.ink} /> : null}
        </>
      )}
    </Pressable>
  );
}
