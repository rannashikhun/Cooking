import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { toBengaliDigits } from '../lib/format';
import { T } from './ui';

/** Page numbers to show: first, last, current ±1, with gaps marked as null. */
function pageList(page: number, total: number): (number | null)[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1]);
  const sorted = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

/** The site's back / next page bar, with page numbers in between. */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  const { colors } = useAppTheme();
  if (totalPages <= 1) return null;
  const first = page <= 1;
  const last = page >= totalPages;
  return (
    <View style={{ marginHorizontal: 16, marginTop: 6, marginBottom: 8, gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {pageList(page, totalPages).map((p, i) =>
          p === null ? (
            <View key={`gap${i}`} style={{ width: 22, height: 38, alignItems: 'center', justifyContent: 'center' }}>
              <T muted>…</T>
            </View>
          ) : (
            <Pressable
              key={p}
              onPress={() => onChange(p)}
              style={{
                minWidth: 38,
                height: 38,
                paddingHorizontal: 6,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: p === page ? colors.primary : '#FFFFFF',
                borderWidth: 1,
                borderColor: p === page ? colors.primary : '#E7E3DC',
              }}
            >
              <T bold size={14} color={p === page ? '#FFF' : '#3D352B'}>
                {toBengaliDigits(p)}
              </T>
            </Pressable>
          )
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable
          disabled={first}
          onPress={() => onChange(page - 1)}
          style={({ pressed }) => ({
            flex: 1,
            height: 48,
            borderRadius: 14,
            borderWidth: 2,
            borderColor: first ? '#E5E7EB' : colors.primary + '40',
            backgroundColor: pressed ? colors.primary + '0D' : '#FFFFFF',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          })}
        >
          <Ionicons name="chevron-back" size={18} color={first ? '#D1D5DB' : colors.primary} />
          <T bold color={first ? '#D1D5DB' : colors.primary}>
            আগের পাতা
          </T>
        </Pressable>
        <Pressable
          disabled={last}
          onPress={() => onChange(page + 1)}
          style={({ pressed }) => ({
            flex: 1,
            height: 48,
            borderRadius: 14,
            backgroundColor: last ? '#F3F4F6' : pressed ? colors.primaryDark : colors.primary,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          })}
        >
          <T bold color={last ? '#D1D5DB' : '#FFF'}>
            পরের পাতা
          </T>
          <Ionicons name="chevron-forward" size={18} color={last ? '#D1D5DB' : '#FFF'} />
        </Pressable>
      </View>
      <T center muted size={12}>
        পাতা {toBengaliDigits(page)} / {toBengaliDigits(totalPages)}
      </T>
    </View>
  );
}
