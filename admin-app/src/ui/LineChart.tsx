/**
 * A small line chart drawn with plain views (no chart library), so it looks the same in the Windows software and
 * the Android app. Each line is a row of short rotated bars between the points. Point at (or touch) a day to see
 * its numbers.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { toBn } from '../lib/format';
import { C, PHONE, T } from './kit';

export interface Series {
  label: string;
  color: string;
  values: number[];
}

/** A round top for the y axis: 1, 2, 5 × 10ⁿ steps. */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

const short = (n: number) => (n >= 1000 ? `${toBn(Math.round(n / 100) / 10)}k` : toBn(Math.round(n)));

export function LineChart({ series, labels, height = 220, every }: { series: Series[]; labels: string[]; height?: number; every?: number }) {
  const [w, setW] = useState(0);
  const [hit, setHit] = useState<number | null>(null);
  const n = labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const left = 34;
  const bottom = 22;
  const top = 8;
  const plotW = Math.max(1, w - left - 6);
  const plotH = height - bottom - top;
  const x = (i: number) => left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => top + plotH - (v / max) * plotH;
  const step = every ?? Math.max(1, Math.ceil(n / (PHONE ? 5 : 7)));
  const thick = PHONE ? 2.5 : 2.75;

  return (
    <View style={{ height, width: '100%' }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w ? (
        <>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <View key={f} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: y(max * f) - 8, flexDirection: 'row', alignItems: 'center' }}>
              <T size={10.5} color={C.faint} style={{ width: left - 6, textAlign: 'right', lineHeight: 16 }}>
                {short(max * f)}
              </T>
              <View style={{ flex: 1, height: 1, marginLeft: 6, backgroundColor: f === 0 ? '#DCD7CB' : '#EFECE4' }} />
            </View>
          ))}
          {labels.map((l, i) =>
            i % step === 0 || i === n - 1 ? (
              <T key={i} size={10.5} color={C.muted} style={{ position: 'absolute', top: height - bottom + 3, left: x(i) - 24, width: 48, textAlign: 'center', lineHeight: 16 }}>
                {l}
              </T>
            ) : null
          )}
          {series.map((s) =>
            s.values.slice(1).map((v, k) => {
              const x1 = x(k);
              const y1 = y(s.values[k]);
              const x2 = x(k + 1);
              const y2 = y(v);
              const len = Math.hypot(x2 - x1, y2 - y1);
              const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
              return (
                <View
                  key={`${s.label}-${k}`}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: (x1 + x2) / 2 - len / 2,
                    top: (y1 + y2) / 2 - thick / 2,
                    width: len + 0.6,
                    height: thick,
                    borderRadius: thick,
                    backgroundColor: s.color,
                    transform: [{ rotate: `${ang}deg` }],
                  }}
                />
              );
            })
          )}
          {series.map((s) => {
            const i = hit ?? n - 1;
            const v = s.values[i] ?? 0;
            return <View key={`dot-${s.label}`} pointerEvents="none" style={{ position: 'absolute', left: x(i) - 4.5, top: y(v) - 4.5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff', borderWidth: 2.5, borderColor: s.color }} />;
          })}
          {hit !== null ? <View pointerEvents="none" style={{ position: 'absolute', left: x(hit) - 0.5, top, height: plotH, width: 1, backgroundColor: '#C9C3B5' }} /> : null}
          {/* Touch / hover areas, one per day. */}
          <View style={{ position: 'absolute', left, top: 0, height: height - bottom, width: plotW, flexDirection: 'row' }}>
            {labels.map((_, i) => (
              <Pressable
                key={i}
                style={{ flex: 1 }}
                onPressIn={() => setHit(i)}
                onHoverIn={() => setHit(i)}
                onHoverOut={() => setHit((h) => (h === i ? null : h))}
              />
            ))}
          </View>
          {hit !== null ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 4,
                left: Math.min(Math.max(left, x(hit) - 70), w - 146),
                width: 140,
                backgroundColor: '#1E2A22',
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <T size={11.5} weight="semibold" color="#fff">
                {labels[hit]}
              </T>
              {series.map((s) => (
                <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: s.color }} />
                  <T size={11} color="#DDE5DF" style={{ flex: 1 }} numberOfLines={1}>
                    {s.label}
                  </T>
                  <T size={11} weight="bold" color="#fff">
                    {toBn(s.values[hit] ?? 0)}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
      {series.map((s) => (
        <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: s.color }} />
          <T size={12} color={C.muted}>
            {s.label}
          </T>
        </View>
      ))}
    </View>
  );
}
