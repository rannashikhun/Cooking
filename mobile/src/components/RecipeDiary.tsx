import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { ModalInsets } from './ModalInsets';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { splitStepTitle, toBengaliDigits } from '../lib/format';
import { Pic, T } from './ui';

const isWeb = Platform.OS === 'web';

/** Colours of the site's recipe "diary page". */
export const D = {
  sheet: '#FCF9F2',
  border: '#E4DCC8',
  photoBg: '#F3EDE0',
  meta: '#6D6254',
  dot: '#C7BFA9',
  ink: '#1F1A14',
  sub: '#453C32',
  body: '#241E17',
  label: '#7A6F60',
  rule: '#E8E0CD',
  dash: '#DFD6C0',
  stepDash: '#E3DBC6',
  line: '#EFE8D6',
  chip: '#F6F1E4',
  chipOn: '#EEF5EF',
  quotaBg: '#F5EFE1',
  quotaBorder: '#E6DEC8',
  tipBg: '#F1F6EF',
  star: '#E5B83B',
  gold: '#B8860B',
  btnBorder: '#E2DAC6',
  heart: '#E0245E',
};

/** A dashed hairline that renders the same on Android and iOS. */
export function Dashed({ color }: { color: string }) {
  return (
    <View style={{ height: 1, overflow: 'hidden' }}>
      <View style={{ height: 2, borderWidth: 1, borderColor: color, borderStyle: 'dashed' }} />
    </View>
  );
}

/** Step text written on ruled diary paper (a faint line every lineHeight). */
export function Lined({ text, size, lineHeight, color }: { text: string; size: number; lineHeight: number; color: string }) {
  const { recipeScale } = useAppTheme();
  const lh = lineHeight * recipeScale;
  const [h, setH] = useState(0);
  const lines = Math.max(0, Math.floor(h / lh));
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {Array.from({ length: lines }).map((_, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (i + 1) * lh - 1, height: 1, backgroundColor: D.line }} />
      ))}
      <T recipe size={size} color={color} style={{ lineHeight: lh }}>{text}</T>
    </View>
  );
}

/**
 * Cooking mode: the ingredients first, then one step per page, full screen.
 * Swipe or use the buttons to move; the phone's screen stays on meanwhile.
 */
export function CookMode({
  title,
  ingredients,
  steps,
  images,
  checked,
  onToggle,
  onClose,
}: {
  title: string;
  ingredients: string[];
  steps: string[];
  images: string[];
  /** Ticks are shared with the recipe page, so a tick made in either place shows in both. */
  checked: Record<number, boolean>;
  onToggle: (index: number) => void;
  onClose: () => void;
}) {
  useKeepAwake('cook-mode');
  const { colors, recipeScale } = useAppTheme();
  const toast = useToast();
  const { width: winW, height } = useWindowDimensions();
  const [listW, setListW] = useState(0);
  const width = listW || winW;
  const listRef = useRef<FlatList<number>>(null);
  const [page, setPage] = useState(0);
  const pages = useMemo(() => Array.from({ length: steps.length + 1 }, (_, i) => i), [steps.length]);
  const last = pages.length - 1;
  const go = (p: number) => {
    const to = Math.max(0, Math.min(last, p));
    setPage(to);
    if (!isWeb) listRef.current?.scrollToOffset({ offset: to * width, animated: true });
  };
  const pageStyle = isWeb ? { flex: 1 } : { width };
  // Each page is a sheet of the recipe diary: same paper, same Bangla font, ruled lines under the step text.
  const sheetPad = { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16 };
  const sheetStyle = { backgroundColor: D.sheet, borderRadius: 18, borderWidth: 1, borderColor: D.border, paddingHorizontal: 18, paddingVertical: 20, gap: 16 };
  const renderPage = (item: number) => {
            if (item === 0) {
              return (
                <ScrollView style={pageStyle} contentContainerStyle={sheetPad}>
                  <View style={sheetStyle}>
                  <T recipe bold size={22} color={D.ink}>উপকরণ জোগাড় করুন</T>
                  <Dashed color={D.dash} />
                  <T size={13} color={D.label}>
                    যেটা হাতের কাছে নিলেন, সেটায় টিক দিন। জোগাড় হয়েছে {toBengaliDigits(ingredients.filter((_, i) => checked[i]).length)} / {toBengaliDigits(ingredients.length)}টি
                  </T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
                    {ingredients.map((ing, i) => {
                      const on = Boolean(checked[i]);
                      return (
                        <Pressable
                          key={i}
                          onPress={() => onToggle(i)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={{
                            width: '48.5%',
                            flexDirection: 'row',
                            alignItems: 'flex-start',
                            gap: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 11,
                            borderRadius: 14,
                            borderWidth: 1,
                            backgroundColor: on ? D.chipOn : D.chip,
                            borderColor: on ? colors.primary + '4D' : D.border,
                          }}
                        >
                          <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? colors.primary : '#A89C88'} />
                          <T recipe size={16.5} color={on ? '#8C8070' : D.body} style={{ flex: 1, lineHeight: 25, textDecorationLine: on ? 'line-through' : 'none' }}>
                            {ing}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                  </View>
                </ScrollView>
              );
            }
            const i = item - 1;
            const { title: stepTitle, text } = splitStepTitle(steps[i] || '');
            const img = images[i] && String(images[i]).trim();
            return (
              <ScrollView style={pageStyle} contentContainerStyle={sheetPad}>
                <View style={sheetStyle}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#E8F5EA', borderWidth: 1, borderColor: '#CFE3D3', alignItems: 'center', justifyContent: 'center' }}>
                      <T bold size={18} color="#1E7B34">{toBengaliDigits(i + 1)}</T>
                    </View>
                    {stepTitle ? (
                      <T recipe bold size={20} color="#161616" style={{ flex: 1, lineHeight: 20 * recipeScale * 1.35 }}>{stepTitle}</T>
                    ) : null}
                  </View>
                  {img ? (
                    <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: D.border, backgroundColor: D.photoBg }}>
                      <Pic uri={img} style={{ width: '100%', height: Math.min((width - 64) * 0.5625, height * 0.3) }} />
                    </View>
                  ) : null}
                  <Lined text={text} size={19} lineHeight={36} color={D.body} />
                </View>
              </ScrollView>
            );
  };
  const finish = () => {
    onClose();
    toast('রান্না শেষ! খাবার উপভোগ করুন।');
  };
  const pct = last > 0 ? page / last : 0;
  return (
    // Drawn under both system bars on Android, then padded by the safe-area
    // insets, so the bottom buttons sit above the phone's back/home buttons.
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <ModalInsets>
      {(insets) => (
      <View style={{ flex: 1, backgroundColor: D.photoBg, paddingTop: insets.top, paddingBottom: insets.bottom + 12 }}>
        {/* Top: close, recipe name, progress */}
        <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="বন্ধ করুন" style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: D.btnBorder, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={20} color="#3D352B" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <T size={11.5} color={D.label}>রান্নার মোড · স্ক্রিন চালু থাকবে</T>
              <T bold size={15} color={D.ink} lines={1}>{title}</T>
            </View>
            <T bold size={13} color={colors.primary}>
              {page === 0 ? 'উপকরণ' : `ধাপ ${toBengaliDigits(page)} / ${toBengaliDigits(steps.length)}`}
            </T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: '#E9E0CB', overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(pct * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
          </View>
        </View>

        {isWeb ? (
          <View key={page} style={{ flex: 1 }}>{renderPage(page)}</View>
        ) : (
        <FlatList
          ref={listRef}
          data={pages}
          keyExtractor={(i) => String(i)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w && w !== listW) {
              setListW(w);
              requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: page * w, animated: false }));
            }
          }}
          extraData={width}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => renderPage(item)}
        />
        )}

        {/* Bottom: previous / next */}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 8 }}>
          <Pressable
            onPress={() => go(page - 1)}
            disabled={page === 0}
            style={{ flex: 1, height: 50, borderRadius: 25, borderWidth: 1, borderColor: D.btnBorder, backgroundColor: '#FFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: page === 0 ? 0.45 : 1 }}
          >
            <Ionicons name="chevron-back" size={18} color="#3D352B" />
            <T bold size={15} color="#3D352B">আগের</T>
          </Pressable>
          <Pressable
            onPress={() => (page >= last ? finish() : go(page + 1))}
            style={({ pressed }) => ({ flex: 1.4, height: 50, borderRadius: 25, backgroundColor: pressed ? colors.primaryDark : colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 })}
          >
            <T bold size={15} color="#FFF">{page === 0 ? 'রান্না শুরু' : page >= last ? 'রান্না শেষ' : 'পরের ধাপ'}</T>
            <Ionicons name={page >= last ? 'checkmark' : 'chevron-forward'} size={18} color="#FFF" />
          </Pressable>
        </View>
      </View>
      )}
      </ModalInsets>
    </Modal>
  );
}
