import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { pickCommentImage } from '../lib/commentImage';
import { db } from '../lib/firebase';
import { timeAgo, toBengaliDigits } from '../lib/format';
import { addRecipeComment, deleteRecipeComment } from '../lib/service';
import type { RecipeComment } from '../lib/types';
import { Avatar, Pic, T } from './ui';

export function Comments({ recipeId, recipeTitle }: { recipeId: string; recipeTitle: string }) {
  const { user } = useAuth();
  const { colors, font, scale } = useAppTheme();
  const toast = useToast();
  const [comments, setComments] = useState<RecipeComment[]>([]);
  const [text, setText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [replyTo, setReplyTo] = useState<RecipeComment | null>(null);
  const [sending, setSending] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);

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

  const addPhoto = async () => {
    if (!user) return router.push('/login');
    setPicking(true);
    try {
      const url = await pickCommentImage();
      if (url) setImage(url);
    } catch (e: any) {
      toast(e?.message || 'ছবি যোগ করা যায়নি।');
    } finally {
      setPicking(false);
    }
  };

  const send = async () => {
    if (!user) return router.push('/login');
    const clean = text.trim();
    if (!image && clean.length < 2) return toast('কমপক্ষে ২ অক্ষরের মন্তব্য লিখুন বা একটি ছবি দিন।');
    setSending(true);
    try {
      const root = replyTo ? (replyTo.parentCommentId ? comments.find((c) => c.id === replyTo.parentCommentId) || replyTo : replyTo) : null;
      await addRecipeComment(
        recipeId,
        user,
        clean,
        replyTo && root
          ? { recipeTitle, parentCommentId: root.id, replyToUid: replyTo.authorUid, replyToName: replyTo.authorName }
          : undefined,
        image || undefined
      );
      setText('');
      setImage(null);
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
    <View style={{ flexDirection: 'row', gap: 10, marginLeft: reply ? 42 : 0, marginTop: 14 }}>
      <Avatar uri={c.authorPhotoUrl} name={c.authorName} size={reply ? 30 : 36} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ backgroundColor: '#F7F5F0', borderRadius: 14, borderTopLeftRadius: 4, paddingHorizontal: 12, paddingVertical: 8, gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <T bold size={13}>{c.authorName}</T>
            <T muted size={11}>{timeAgo(c.createdAt)}</T>
          </View>
          {c.replyToName && reply ? <T size={12} color={colors.primary}>@{c.replyToName}</T> : null}
          {c.text ? <T size={14}>{c.text}</T> : null}
          {c.imageUrl ? (
            <Pressable onPress={() => setViewing(c.imageUrl!)} style={{ marginTop: 6, alignSelf: 'flex-start', borderRadius: 10, overflow: 'hidden' }}>
              <Pic uri={c.imageUrl} style={{ width: 190, height: 140 }} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 16, paddingLeft: 6 }}>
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
    <View style={{ marginHorizontal: 16, marginTop: 16, padding: 16, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#ECE7DC' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chatbubbles-outline" size={18} color={colors.primary} />
        </View>
        <T bold size={17}>মন্তব্য</T>
        <View style={{ backgroundColor: '#F1EEE6', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
          <T bold size={11} color="#6D6254">{toBengaliDigits(comments.length)}</T>
        </View>
      </View>

      {user ? (
        <View style={{ marginTop: 12, borderWidth: 1, borderColor: '#E7E2D6', borderRadius: 14, backgroundColor: '#FCFBF8', overflow: 'hidden' }}>
          {replyTo ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingTop: 8 }}>
              <Ionicons name="return-down-forward" size={14} color={colors.primary} />
              <T size={12} color={colors.primary} style={{ flex: 1 }}>{replyTo.authorName}-কে উত্তর দিচ্ছেন</T>
              <Pressable onPress={() => setReplyTo(null)} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            </View>
          ) : null}
          <TextInput
            placeholder="আপনার মতামত বা প্রশ্ন লিখুন..."
            placeholderTextColor="#9C9385"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            style={{ minHeight: 64, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6, fontFamily: font.regular, fontSize: 14.5 * scale, color: colors.text, textAlignVertical: 'top' }}
          />
          {image ? (
            <View style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
              <View style={{ alignSelf: 'flex-start' }}>
                <Pic uri={image} style={{ width: 110, height: 82, borderRadius: 10 }} />
                <Pressable onPress={() => setImage(null)} hitSlop={8} style={{ position: 'absolute', top: -7, right: -7, width: 22, height: 22, borderRadius: 11, backgroundColor: '#1F2937', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="close" size={14} color="#FFF" />
                </Pressable>
              </View>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEE9DE', paddingHorizontal: 8, paddingVertical: 6 }}>
            <Pressable onPress={addPhoto} disabled={picking} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10 }}>
              {picking ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="image-outline" size={19} color={colors.primary} />}
              <T bold size={12.5} color={colors.primary}>{image ? 'ছবি বদলান' : 'ছবি যোগ করুন'}</T>
            </Pressable>
            <Pressable
              onPress={send}
              disabled={sending}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, opacity: sending ? 0.7 : 1 }}
            >
              {sending ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="send" size={14} color="#FFF" />}
              <T bold size={13} color="#FFF">পাঠান</T>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => router.push('/login')} style={{ marginTop: 12, borderWidth: 1, borderColor: colors.primary + '55', borderRadius: 12, paddingVertical: 11, alignItems: 'center' }}>
          <T bold size={13.5} color={colors.primary}>মন্তব্য করতে লগইন করুন</T>
        </Pressable>
      )}

      {roots.map((c) => (
        <View key={c.id}>
          <Item c={c} />
          {repliesOf(c.id).map((r) => (
            <Item key={r.id} c={r} reply />
          ))}
        </View>
      ))}
      {comments.length === 0 ? <T muted size={13} style={{ marginTop: 14 }}>এখনও কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!</T> : null}

      <ImageViewer uri={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

function ImageViewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    <Modal visible={Boolean(uri)} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center' }}>
        {uri ? <Pic uri={uri} contentFit="contain" style={{ width, height: height * 0.8, backgroundColor: 'transparent' }} /> : null}
        <View style={{ position: 'absolute', top: insets.top + 12, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color="#FFF" />
        </View>
      </Pressable>
    </Modal>
  );
}
