import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import { collection, limitToLast, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminAvatar, useAdminProfile } from '../components/AdminAvatar';
import { Button, Empty, Loader, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { db } from '../lib/firebase';
import { timeAgo } from '../lib/format';
import { markDirectThreadRead, sendDirectMessageAsUser } from '../lib/service';
import type { DirectMessage } from '../lib/types';

export default function Messages() {
  const { user, unreadMessages } = useAuth();
  const { colors, font, scale } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<DirectMessage[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<DirectMessage>>(null);
  const admin = useAdminProfile();

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'directThreads', user.uid, 'messages'), orderBy('createdAt', 'asc'), limitToLast(200));
    return onSnapshot(
      q,
      (snap) => setMsgs(snap.docs.map((d) => ({ ...(d.data() as DirectMessage), id: d.id }))),
      () => setMsgs([])
    );
  }, [user?.uid]);

  useEffect(() => {
    if (user && unreadMessages > 0) markDirectThreadRead(user.uid, 'user').catch(() => {});
  }, [user?.uid, unreadMessages, msgs?.length]);

  if (!user) return <Empty icon="log-in-outline" title="আগে লগইন করুন" action={<Button title="লগইন" onPress={() => router.push('/login')} />} />;
  if (!msgs) return <Loader />;

  const send = async () => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    try {
      await sendDirectMessageAsUser({ user, text: clean });
      setText('');
    } catch {
      setError('মেসেজ পাঠানো যায়নি, আবার চেষ্টা করুন।');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={90}>
      <FlatList
        ref={listRef}
        data={msgs}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListHeaderComponent={
          <View style={{ alignItems: 'center', gap: 6, paddingVertical: 14, marginBottom: 6 }}>
            <AdminAvatar uri={admin?.photo} size={58} />
            <T bold size={15}>
              এডমিন সাপোর্ট
            </T>
            <T muted size={12.5} center style={{ maxWidth: 280, lineHeight: 20 }}>
              রেসিপি বা একাউন্ট নিয়ে যেকোনো প্রশ্ন এখানে লিখুন। এডমিন উত্তর দিলে নোটিফিকেশনে জানতে পারবেন।
            </T>
          </View>
        }
        renderItem={({ item }) => {
          const mine = item.senderRole === 'user';
          return (
            <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: mine ? '82%' : '88%', flexDirection: 'row', alignItems: 'flex-end', gap: 7 }}>
              {!mine ? (
                <View style={{ marginBottom: 16 }}>
                  <AdminAvatar uri={admin?.photo} size={30} />
                </View>
              ) : null}
              <View style={{ flexShrink: 1 }}>
              <View
                style={{
                  backgroundColor: mine ? colors.primary : '#FFFFFF',
                  borderRadius: 18,
                  borderBottomRightRadius: mine ? 5 : 18,
                  borderBottomLeftRadius: mine ? 18 : 5,
                  borderWidth: mine ? 0 : 1,
                  borderColor: '#ECE8E1',
                  paddingHorizontal: 13,
                  paddingVertical: 8,
                }}
              >
                {!mine ? (
                  <T bold size={12} color={colors.primary}>
                    {item.senderName || 'এডমিন'}
                  </T>
                ) : null}
                <T size={14} color={mine ? '#FFF' : colors.text} selectable>
                  {item.text}
                </T>
              </View>
              <T muted size={10} style={{ textAlign: mine ? 'right' : 'left', marginTop: 2 }}>
                {timeAgo(item.createdAt)}
              </T>
              </View>
            </View>
          );
        }}
      />
      {error ? (
        <T color={colors.accent} size={13} style={{ paddingHorizontal: 16 }}>
          {error}
        </T>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          padding: 10,
          paddingBottom: 10 + insets.bottom,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#EFEDE8',
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="মেসেজ লিখুন…"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={1000}
          style={{
            flex: 1,
            minHeight: 44,
            maxHeight: 120,
            borderRadius: 22,
            backgroundColor: '#F5F3EF',
            paddingHorizontal: 16,
            paddingVertical: 10,
            fontFamily: font.regular,
            fontSize: 15 * scale,
            color: colors.text,
          }}
        />
        <Pressable
          onPress={send}
          disabled={sending || !text.trim()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: text.trim() ? colors.primary : '#D1D5DB',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="send" size={19} color="#FFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
