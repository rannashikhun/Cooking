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

/**
 * Page switcher: one rounded card with round back / next buttons on the
 * sides, the page numbers in between and a thin progress line under them.
 */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  const { colors } = useAppTheme();
  if (totalPages <= 1) return null;
  const first = page <= 1;
  const last = page >= totalPages;
  const Side = ({ dir }: { dir: -1 | 1 }) => {
    const off = dir < 0 ? first : last;
    const solid = dir > 0;
    return (
      <Pressable
        disabled={off}
        onPress={() => onChange(page + dir)}
        accessibilityLabel={dir < 0 ? 'আগের পাতা' : 'পরের পাতা'}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: off ? '#F4F3F0' : solid ? (pressed ? colors.primaryDark : colors.primary) : pressed ? colors.primary + '14' : colors.primary + '0D',
        })}
      >
        <Ionicons name={dir < 0 ? 'chevron-back' : 'chevron-forward'} size={19} color={off ? '#C9C6C0' : solid ? '#FFF' : colors.primary} />
      </Pressable>
    );
  };
  return (
    <View
      style={{
        marginHorizontal: 16,
        marginTop: 8,
        marginBottom: 10,
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: '#EEEAE3',
        paddingHorizontal: 8,
        paddingTop: 8,
        paddingBottom: 10,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
        gap: 9,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Side dir={-1} />
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
          {pageList(page, totalPages).map((p, i) =>
            p === null ? (
              <T key={`gap${i}`} muted size={12} style={{ width: 14, textAlign: 'center' }}>
                ••
              </T>
            ) : (
              <Pressable
                key={p}
                onPress={() => onChange(p)}
                style={{
                  minWidth: 32,
                  height: 32,
                  paddingHorizontal: 4,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: p === page ? colors.accent : 'transparent',
                }}
              >
                <T bold size={13.5} color={p === page ? '#FFF' : '#5B544A'} style={{ lineHeight: 18 }}>
                  {toBengaliDigits(p)}
                </T>
              </Pressable>
            )
          )}
        </View>
        <Side dir={1} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 }}>
        <T size={11} bold color={first ? '#C9C6C0' : colors.primary} onPress={first ? undefined : () => onChange(page - 1)}>
          আগের পাতা
        </T>
        <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: '#F1EEE9', overflow: 'hidden' }}>
          <View style={{ width: `${(page / totalPages) * 100}%`, height: 4, borderRadius: 2, backgroundColor: colors.accent }} />
        </View>
        <T muted size={11}>
          {toBengaliDigits(page)} / {toBengaliDigits(totalPages)}
        </T>
        <View style={{ width: 1, height: 10, backgroundColor: '#E5E1DA' }} />
        <T size={11} bold color={last ? '#C9C6C0' : colors.primary} onPress={last ? undefined : () => onChange(page + 1)}>
          পরের পাতা
        </T>
      </View>
    </View>
  );
}
