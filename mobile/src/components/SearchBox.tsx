import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { CARD_SHADOW, LOOK } from '../lib/look';

/** The search field: a white pill with the site's warm border and an orange search mark. */
export function SearchBox({ value, onChangeText, placeholder = 'রেসিপি খুঁজুন...', autoFocus }: { value: string; onChangeText: (t: string) => void; placeholder?: string; autoFocus?: boolean }) {
  const { colors, font } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 46, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, paddingLeft: 6, paddingRight: 7, gap: 8, ...CARD_SHADOW, shadowOpacity: 0.05 }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: LOOK.orangeSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="search" size={16} color={LOOK.orange} />
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A8977F"
        returnKeyType="search"
        autoFocus={autoFocus}
        style={{ flex: 1, fontFamily: font.regular, fontSize: 14.5, color: colors.text, paddingVertical: 0, height: 44 }}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: LOOK.orangeSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={15} color={LOOK.orange} />
        </Pressable>
      ) : null}
    </View>
  );
}
