import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { pickCommentImage } from '../lib/commentImage';
import { db } from '../lib/firebase';
import { timeAgo, toBengaliDigits } from '../lib/format';
import { localStore } from '../lib/localStore';
import { COMMENT_REPORT_REASONS, addRecipeComment, deleteRecipeComment, reportComment, type CommentReportReason } from '../lib/service';
import type { RecipeComment, UserProfile } from '../lib/types';
import { AdminAvatar } from './AdminAvatar';
import { Avatar, Pic, T } from './ui';

const BLOCKED_KEY = 'blockedCommenters';

/** A comment box on screen, for the page to scroll it above the keyboard. */
export type CommentBox = React.ComponentRef<typeof View>;

/** Replies the admin apps write carry byAdmin: true (only admins may set it, by the database rules). */
const isAdminComment = (c: RecipeComment) => c.byAdmin === true;
/** The badge already says "অ্যাডমিন", so the name drops the "(অ্যাডমিন)" the admin apps add. */
const adminName = (name: string) => name.replace(/\s*[([]\s*(অ্যাডমিন|এডমিন|admin)\s*[)\]]\s*/gi, ' ').trim() || 'রান্না শিখুন';

function readBlocked(): string[] {
  try {
    const v = JSON.parse(localStore.getItem(BLOCKED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

type Ask = { kind: 'report' | 'block'; c: RecipeComment } | null;

/**
 * onInputFocus: the page scrolls the box being typed in above the keyboard (on phones the
 * keyboard does not push the page up by itself).
 */
export function Comments({
  recipeId,
  recipeTitle,
  onInputFocus,
}: {
  recipeId: string;
  recipeTitle: string;
  onInputFocus?: (box: CommentBox | null) => void;
}) {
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
  const [blocked, setBlocked] = useState<string[]>(readBlocked);
  const [ask, setAsk] = useState<Ask>(null);
  const [asking, setAsking] = useState(false);
  const mainBox = useRef<CommentBox>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'recipes', recipeId, 'comments'), orderBy('createdAt', 'desc')),
      (snap) => setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecipeComment, 'id'>) }))),
      () => setComments([])
    );
    return unsub;
  }, [recipeId]);

  // Comments the admin hid never show. Comments from people this phone has blocked stay hidden (only here, on this phone).
  const visible = useMemo(() => comments.filter((c) => c.hidden !== true), [comments]);
  const shown = useMemo(() => visible.filter((c) => isAdminComment(c) || !blocked.includes(c.authorUid)), [visible, blocked]);
  const hiddenCount = visible.length - shown.length;
  const roots = useMemo(() => shown.filter((c) => !c.parentCommentId), [shown]);
  const repliesOf = (id: string) =>
    shown.filter((c) => c.parentCommentId === id).sort((a, b) => ((a.createdAt as any)?.seconds || 0) - ((b.createdAt as any)?.seconds || 0));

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
      await addRecipeComment(recipeId, user, clean, undefined, image || undefined);
      setText('');
      setImage(null);
    } catch {
      toast('মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSending(false);
    }
  };

  /** Replies go under the thread's first comment, naming the person answered. */
  const sendReply = async (target: RecipeComment, replyText: string, replyImage: string | null) => {
    if (!user) return router.push('/login');
    const root = target.parentCommentId ? comments.find((c) => c.id === target.parentCommentId) || target : target;
    await addRecipeComment(
      recipeId,
      user,
      replyText,
      { recipeTitle, parentCommentId: root.id, replyToUid: target.authorUid, replyToName: target.authorName },
      replyImage || undefined
    );
    setReplyTo(null);
  };

  const remove = (c: RecipeComment) =>
    Alert.alert('মন্তব্য মুছবেন?', 'এটা আর ফিরিয়ে আনা যাবে না।', [
      { text: 'না', style: 'cancel' },
      { text: 'মুছে ফেলুন', style: 'destructive', onPress: () => deleteRecipeComment(recipeId, c.id).catch(() => toast('মুছা যায়নি।')) },
    ]);

  const saveBlocked = (list: string[]) => {
    setBlocked(list);
    localStore.setItem(BLOCKED_KEY, JSON.stringify(list));
  };

  const confirmAsk = async (reason: CommentReportReason, note: string) => {
    if (!ask) return;
    if (ask.kind === 'block') {
      saveBlocked(Array.from(new Set([...blocked, ask.c.authorUid])));
      setAsk(null);
      toast(`${ask.c.authorName}-এর মন্তব্য আর দেখাবে না।`);
      return;
    }
    if (!user) {
      setAsk(null);
      return router.push('/login');
    }
    setAsking(true);
    try {
      const c = ask.c;
      await reportComment({ user, recipeId, recipeTitle, comment: c, reason, note });
      setAsk(null);
      toast('ধন্যবাদ, রিপোর্টটি এডমিনের কাছে পাঠানো হয়েছে।');
    } catch {
      toast('রিপোর্ট পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setAsking(false);
    }
  };

  // A plain function, not a component made inside this one: a component made here is new on every
  // render, so opening a reply box rebuilt every comment and its pictures and made the page jump.
  const renderItem = (c: RecipeComment, reply?: boolean) => {
    const admin = isAdminComment(c);
    return (
    <View key={c.id} style={{ flexDirection: 'row', gap: 10, marginLeft: reply ? 42 : 0, marginTop: 14 }}>
      {admin ? <AdminAvatar uri={c.authorPhotoUrl} size={reply ? 30 : 36} /> : <Avatar uri={c.authorPhotoUrl} name={c.authorName} size={reply ? 30 : 36} />}
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ backgroundColor: '#F7F5F0', borderRadius: 14, borderTopLeftRadius: 4, paddingHorizontal: 12, paddingVertical: 8, gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <T bold size={13}>{admin ? adminName(c.authorName) : c.authorName}</T>
            {admin ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 }}>
                <Ionicons name="shield-checkmark" size={10} color="#FFFFFF" />
                <T bold size={10} color="#FFFFFF">অ্যাডমিন</T>
              </View>
            ) : null}
            <T muted size={11}>{timeAgo(c.createdAt)}</T>
          </View>
          {c.replyToName && reply ? <T size={12} color={colors.primary}>@{adminName(c.replyToName)}</T> : null}
          {c.text ? <T size={14}>{c.text}</T> : null}
          {c.imageUrl ? (
            <Pressable onPress={() => setViewing(c.imageUrl!)} style={{ marginTop: 6, alignSelf: 'flex-start', borderRadius: 10, overflow: 'hidden' }}>
              <Pic uri={c.imageUrl} style={{ width: 190, height: 140 }} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 16, paddingLeft: 6 }}>
          <Pressable onPress={() => (user ? setReplyTo(replyTo?.id === c.id ? null : c) : router.push('/login'))} hitSlop={8}>
            <T bold size={12} color={colors.primary}>{replyTo?.id === c.id ? 'উত্তর বাদ দিন' : 'উত্তর দিন'}</T>
          </Pressable>
          {user && (user.uid === c.authorUid || user.role === 'admin') ? (
            <Pressable onPress={() => remove(c)} hitSlop={8}>
              <T bold size={12} color={colors.accent}>মুছুন</T>
            </Pressable>
          ) : null}
          {user?.uid !== c.authorUid && !admin ? (
            <>
              <Pressable onPress={() => (user ? setAsk({ kind: 'report', c }) : router.push('/login'))} hitSlop={8} accessibilityLabel="মন্তব্যটি রিপোর্ট করুন">
                <T size={12} color={colors.muted}>রিপোর্ট</T>
              </Pressable>
              <Pressable onPress={() => setAsk({ kind: 'block', c })} hitSlop={8} accessibilityLabel="এই ব্যক্তিকে ব্লক করুন">
                <T size={12} color={colors.muted}>ব্লক</T>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </View>
    );
  };

  return (
    <View style={{ marginHorizontal: 16, marginTop: 16, padding: 16, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#ECE7DC' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chatbubbles-outline" size={18} color={colors.primary} />
        </View>
        <T bold size={17}>মন্তব্য</T>
        <View style={{ backgroundColor: '#F1EEE6', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
          <T bold size={11} color="#6D6254">{toBengaliDigits(visible.length)}</T>
        </View>
      </View>

      {user ? (
        <View ref={mainBox} collapsable={false} style={{ marginTop: 12, borderWidth: 1, borderColor: '#E7E2D6', borderRadius: 14, backgroundColor: '#FCFBF8', overflow: 'hidden' }}>
          <TextInput
            placeholder="আপনার মতামত বা প্রশ্ন লিখুন..."
            placeholderTextColor="#9C9385"
            value={text}
            onChangeText={setText}
            onFocus={() => onInputFocus?.(mainBox.current)}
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
          <T muted size={11} style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
            অশালীন, ঘৃণা ছড়ানো বা কাউকে আঘাত করা মন্তব্য ও ছবি দেবেন না। এমন মন্তব্য মুছে দেওয়া হয়।
          </T>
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

      {roots.map((c) => {
        const box = (target: RecipeComment) =>
          replyTo?.id === target.id && user ? (
            <ReplyBox
              key={`box-${target.id}`}
              user={user}
              target={target}
              indent={target.parentCommentId ? 82 : 46}
              name={isAdminComment(target) ? adminName(target.authorName) : target.authorName}
              onCancel={() => setReplyTo(null)}
              onSend={(t, img) => sendReply(target, t, img)}
              onFocusBox={onInputFocus}
            />
          ) : null;
        return (
          <View key={c.id}>
            {renderItem(c)}
            {box(c)}
            {repliesOf(c.id).map((r) => (
              <React.Fragment key={r.id}>
                {renderItem(r, true)}
                {box(r)}
              </React.Fragment>
            ))}
          </View>
        );
      })}
      {visible.length === 0 ? <T muted size={13} style={{ marginTop: 14 }}>এখনও কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!</T> : null}
      {hiddenCount > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <T muted size={12}>ব্লক করা ব্যক্তিদের {toBengaliDigits(hiddenCount)}টি মন্তব্য লুকানো আছে।</T>
          <Pressable onPress={() => saveBlocked([])} hitSlop={8}>
            <T bold size={12} color={colors.primary}>সবাইকে আনব্লক করুন</T>
          </Pressable>
        </View>
      ) : null}

      <ImageViewer uri={viewing} onClose={() => setViewing(null)} />
      <AskSheet ask={ask} busy={asking} onCancel={() => setAsk(null)} onConfirm={confirmAsk} />
    </View>
  );
}

/** The reply box that opens right under the comment being answered. */
function ReplyBox({
  user,
  target,
  name,
  indent,
  onCancel,
  onSend,
  onFocusBox,
}: {
  user: UserProfile;
  target: RecipeComment;
  name: string;
  indent: number;
  onCancel: () => void;
  onSend: (text: string, image: string | null) => Promise<void>;
  onFocusBox?: (box: CommentBox | null) => void;
}) {
  const { colors, font, scale } = useAppTheme();
  const toast = useToast();
  const [text, setText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [sending, setSending] = useState(false);
  const boxRef = useRef<CommentBox>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Focus once the box is laid out (autoFocus opened the keyboard while the box was still
  // being added, which made the page jump on phones).
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, []);

  const addPhoto = async () => {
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
    const clean = text.trim();
    if (!image && clean.length < 2) return toast('কমপক্ষে ২ অক্ষরের উত্তর লিখুন বা একটি ছবি দিন।');
    setSending(true);
    try {
      await onSend(clean, image);
    } catch {
      toast('উত্তর পাঠানো যায়নি। আবার চেষ্টা করুন।');
      setSending(false);
    }
  };

  return (
    <View ref={boxRef} collapsable={false} style={{ marginLeft: indent, marginTop: 10, borderWidth: 1, borderColor: colors.primary + '55', borderRadius: 14, backgroundColor: '#FCFBF8', overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingTop: 8 }}>
        <Avatar uri={user.photoURL} name={user.displayName} size={22} />
        <T size={12} color={colors.primary} style={{ flex: 1 }}>
          {name}-কে উত্তর দিচ্ছেন
        </T>
        <Pressable onPress={onCancel} hitSlop={8} accessibilityLabel="উত্তর বাদ দিন">
          <Ionicons name="close-circle" size={18} color={colors.muted} />
        </Pressable>
      </View>
      <TextInput
        placeholder="আপনার উত্তর লিখুন..."
        placeholderTextColor="#9C9385"
        value={text}
        onChangeText={setText}
        ref={inputRef}
        onFocus={() => onFocusBox?.(boxRef.current)}
        multiline
        maxLength={1000}
        style={{ minHeight: 52, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, fontFamily: font.regular, fontSize: 14 * scale, color: colors.text, textAlignVertical: 'top' }}
      />
      {image ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
          <View style={{ alignSelf: 'flex-start' }}>
            <Pic uri={image} style={{ width: 96, height: 72, borderRadius: 10 }} />
            <Pressable onPress={() => setImage(null)} hitSlop={8} style={{ position: 'absolute', top: -7, right: -7, width: 22, height: 22, borderRadius: 11, backgroundColor: '#1F2937', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={14} color="#FFF" />
            </Pressable>
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEE9DE', paddingHorizontal: 6, paddingVertical: 5 }}>
        <Pressable onPress={addPhoto} disabled={picking} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6 }} accessibilityLabel="ছবি যোগ করুন">
          {picking ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="image-outline" size={18} color={colors.primary} />}
          <T bold size={12} color={colors.primary}>{image ? 'ছবি বদলান' : 'ছবি'}</T>
        </Pressable>
        <Pressable
          onPress={send}
          disabled={sending}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, opacity: sending ? 0.7 : 1 }}
        >
          {sending ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="send" size={13} color="#FFF" />}
          <T bold size={12.5} color="#FFF">উত্তর পাঠান</T>
        </Pressable>
      </View>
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

/** Asks before a report (with a reason) or a block. Built as a sheet (not Alert) so it works everywhere. */
function AskSheet({ ask, busy, onCancel, onConfirm }: { ask: Ask; busy: boolean; onCancel: () => void; onConfirm: (reason: CommentReportReason, note: string) => void }) {
  const { colors, font, scale } = useAppTheme();
  const insets = useSafeAreaInsets();
  const report = ask?.kind === 'report';
  const [reason, setReason] = useState<CommentReportReason | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    setReason(null);
    setNote('');
  }, [ask]);
  const canSend = !report || Boolean(reason);
  return (
    <Modal visible={Boolean(ask)} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <Pressable onPress={onCancel} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 20 + insets.bottom, gap: 10 }}>
          <T bold size={17}>{report ? 'মন্তব্যটি রিপোর্ট করবেন?' : `${ask?.c.authorName || ''}-কে ব্লক করবেন?`}</T>
          <T muted size={13.5}>
            {report
              ? 'কেন রিপোর্ট করছেন বেছে নিন। এডমিন দেখে প্রয়োজন হলে লুকিয়ে বা মুছে দেবেন।'
              : 'এই ফোনে তাঁর কোনো মন্তব্য আর দেখাবে না। পরে চাইলে আনব্লক করতে পারবেন।'}
          </T>
          {report ? (
            <View style={{ gap: 6 }}>
              {COMMENT_REPORT_REASONS.map((r) => {
                const on = reason === r.key;
                return (
                  <Pressable
                    key={r.key}
                    onPress={() => setReason(r.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: on ? colors.primary : '#E3DDD0', backgroundColor: on ? colors.primary + '10' : '#FFFFFF' }}
                  >
                    <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={on ? colors.primary : '#9C9385'} />
                    <T size={14}>{r.label}</T>
                  </Pressable>
                );
              })}
              <TextInput
                placeholder="আরও কিছু বলতে চাইলে লিখুন (ইচ্ছা হলে)"
                placeholderTextColor="#9C9385"
                value={note}
                onChangeText={setNote}
                maxLength={300}
                multiline
                style={{ minHeight: 44, borderWidth: 1, borderColor: '#E3DDD0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontFamily: font.regular, fontSize: 14 * scale, color: colors.text, textAlignVertical: 'top' }}
              />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <Pressable onPress={onCancel} style={{ flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#E3DDD0', alignItems: 'center', justifyContent: 'center' }}>
              <T bold size={14}>না</T>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(reason || 'other', note)}
              disabled={busy || !canSend}
              style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: report ? colors.primary : colors.accent, alignItems: 'center', justifyContent: 'center', opacity: busy || !canSend ? 0.5 : 1 }}
            >
              {busy ? <ActivityIndicator size="small" color="#FFF" /> : <T bold size={14} color="#FFF">{report ? 'রিপোর্ট করুন' : 'ব্লক করুন'}</T>}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
