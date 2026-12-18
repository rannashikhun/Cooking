import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';

/** A small, quiet search field (rounded pill). */
export function SearchBox({ value, onChangeText, placeholder = 'রেসিপি খুঁজুন...', autoFocus }: { value: string; onChangeText: (t: string) => void; placeholder?: string; autoFocus?: boolean }) {
  const { colors, font } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 42, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE8E1', paddingLeft: 14, paddingRight: 6, gap: 8 }}>
      <Ionicons name="search" size={17} color="#9A938A" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A39C92"
        returnKeyType="search"
        autoFocus={autoFocus}
        style={{ flex: 1, fontFamily: font.regular, fontSize: 14.5, color: colors.text, paddingVertical: 0, height: 40 }}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#F2EFEA', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={15} color="#6B655E" />
        </Pressable>
      ) : null}
    </View>
  );
}
