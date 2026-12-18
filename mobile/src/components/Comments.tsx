import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import { timeAgo, toBengaliDigits } from '../lib/format';
import { addRecipeComment, deleteRecipeComment } from '../lib/service';
import type { RecipeComment } from '../lib/types';
import { Avatar, Button, Card, Input, Pic, T } from './ui';

export function Comments({ recipeId, recipeTitle }: { recipeId: string; recipeTitle: string }) {
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const toast = useToast();
  const [comments, setComments] = useState<RecipeComment[]>([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<RecipeComment | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'recipes', recipeId, 'comments'), orderBy('createdAt', 'desc')),
      (snap) => setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecipeComment, 'id'>) }))),
      () => setComments([])
    );
    return unsub;
  }, [recipeId]);

  const roots = useMemo(() => comments.filter((c) => !c.parentCommentId), [comments]);
  const repliesOf = (id: string) =>
    comments.filter((c) => c.parentCommentId === id).sort((a, b) => ((a.createdAt as any)?.seconds || 0) - ((b.createdAt as any)?.seconds || 0));

  const send = async () => {
    if (!user) return router.push('/login');
    const clean = text.trim();
    if (clean.length < 2) return toast('কমপক্ষে ২ অক্ষরের মন্তব্য লিখুন।');
    setSending(true);
    try {
      const root = replyTo ? (replyTo.parentCommentId ? comments.find((c) => c.id === replyTo.parentCommentId) || replyTo : replyTo) : null;
      await addRecipeComment(
        recipeId,
        user,
        clean,
        replyTo && root
          ? { recipeTitle, parentCommentId: root.id, replyToUid: replyTo.authorUid, replyToName: replyTo.authorName }
          : undefined
      );
      setText('');
      setReplyTo(null);
    } catch {
      toast('মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSending(false);
    }
  };

  const remove = (c: RecipeComment) =>
    Alert.alert('মন্তব্য মুছবেন?', 'এটা আর ফিরিয়ে আনা যাবে না।', [
      { text: 'না', style: 'cancel' },
      { text: 'মুছে ফেলুন', style: 'destructive', onPress: () => deleteRecipeComment(recipeId, c.id).catch(() => toast('মুছা যায়নি।')) },
    ]);

  const Item = ({ c, reply }: { c: RecipeComment; reply?: boolean }) => (
    <View style={{ flexDirection: 'row', gap: 10, marginLeft: reply ? 40 : 0, marginTop: 12 }}>
      <Avatar uri={c.authorPhotoUrl} name={c.authorName} size={reply ? 30 : 36} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <T bold size={13}>{c.authorName}</T>
          <T muted size={11}>{timeAgo(c.createdAt)}</T>
        </View>
        {c.replyToName && reply ? <T size={12} color={colors.primary}>@{c.replyToName}</T> : null}
        {c.text ? <T size={14}>{c.text}</T> : null}
        {c.imageUrl ? <Pic uri={c.imageUrl} style={{ width: 160, height: 120, borderRadius: 10, marginTop: 4 }} /> : null}
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 2 }}>
          <Pressable onPress={() => (user ? setReplyTo(c) : router.push('/login'))} hitSlop={8}>
            <T bold size={12} color={colors.primary}>উত্তর দিন</T>
          </Pressable>
          {user && (user.uid === c.authorUid || user.role === 'admin') ? (
            <Pressable onPress={() => remove(c)} hitSlop={8}>
              <T bold size={12} color={colors.accent}>মুছুন</T>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <Card style={{ marginHorizontal: 16, marginTop: 16, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="chatbubbles-outline" size={20} color={colors.primary} />
        <T bold size={17}>মন্তব্য ({toBengaliDigits(comments.length)})</T>
      </View>
      {user ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          {replyTo ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T size={12} muted style={{ flex: 1 }}>{replyTo.authorName}-কে উত্তর দিচ্ছেন</T>
              <Pressable onPress={() => setReplyTo(null)} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            </View>
          ) : null}
          <Input placeholder="আপনার মতামত বা প্রশ্ন লিখুন..." value={text} onChangeText={setText} multiline maxLength={1000} />
          <Button title="পাঠান" icon="send" small onPress={send} loading={sending} style={{ alignSelf: 'flex-end' }} />
        </View>
      ) : (
        <Button title="মন্তব্য করতে লগইন করুন" variant="outline" small onPress={() => router.push('/login')} style={{ marginTop: 12 }} />
      )}
      {roots.map((c) => (
        <View key={c.id}>
          <Item c={c} />
          {repliesOf(c.id).map((r) => (
            <Item key={r.id} c={r} reply />
          ))}
        </View>
      ))}
      {comments.length === 0 ? <T muted size={13} style={{ marginTop: 12 }}>এখনও কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!</T> : null}
    </Card>
  );
}
