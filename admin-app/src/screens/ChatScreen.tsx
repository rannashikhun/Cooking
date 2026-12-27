/**
 * "ইউজারের বার্তা": what people write to the admin from the app ("এডমিনের সাথে কথা"), and the admin's answers.
 * A list of conversations (newest first, a page at a time), and one conversation open in a sheet with a box to reply.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { countUnreadThreads, listThreads, markThreadRead, sendAdminMessage, watchMessages, type ChatMessage, type ChatThread } from '../lib/data/chatData';
import { onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import { bnDate, errText, toBn } from '../lib/format';
import { Avatar, Badge, Btn, C, Card, Chips, Loading, MoreBtn, Muted, Note, Page, PHONE, Row, Sheet, T, s as ks, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

type Filter = 'all' | 'unread';

/** How many people wait for the admin's answer; read again whenever `when` changes (a page or tab opened). */
export function useUnreadChats(on: boolean, when: unknown): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    countUnreadThreads()
      .then((c) => !gone && setN(c))
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [on, when]);
  return n;
}
const MSG_STEP = 40;

/** sample: only for the phone test (layout-check?show=chat): made-up conversations, reads and writes nothing. */
export function ChatScreen({ sample }: SectionProps & { sample?: { threads: ChatThread[]; messages: ChatMessage[] } }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [list, setList] = useState<ChatThread[] | null>(sample ? sample.threads : null);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<ChatThread | null>(sample ? sample.threads[0] : null);

  const load = useCallback(
    async (more: boolean) => {
      if (sample) return;
      setBusy(true);
      setError('');
      try {
        const r = await listThreads({ unread: filter === 'unread', after: more ? cursor : null });
        setList((old) => (more && old ? [...old, ...r.items.filter((x) => !old.some((o) => o.uid === x.uid))] : r.items));
        setCursor(r.cursor);
      } catch (e) {
        setError(errText(e));
        setList((l) => l || []);
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filter, cursor, sample]
  );

  useEffect(() => {
    setCursor(null);
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const waiting = (list || []).filter((t) => t.unreadByAdmin > 0).length;

  return (
    <Page
      title="ইউজারের বার্তা"
      subtitle="অ্যাপের “এডমিনের সাথে কথা” থেকে আসা বার্তা। খুলে পড়ুন আর এখান থেকেই উত্তর দিন।"
      right={<Btn label="রিফ্রেশ" icon="refresh-cw" kind="secondary" small onPress={() => void load(false)} disabled={busy} />}
    >
      <Row wrap style={{ marginBottom: 12, justifyContent: 'space-between' }}>
        <Chips
          options={[
            { key: 'all', label: 'সব কথোপকথন' },
            { key: 'unread', label: 'উত্তর বাকি' },
          ]}
          value={filter}
          onChange={setFilter}
        />
        {waiting > 0 ? <Badge label={`${toBn(waiting)} জন উত্তরের অপেক্ষায়`} tone="gold" /> : null}
      </Row>
      {error ? <Note tone="error" text={error} /> : null}
      {list === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <Card>
          <View style={{ alignItems: 'center', paddingVertical: 26, gap: 8 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="message-square" size={26} color={C.primary} />
            </View>
            <T weight="semibold">{filter === 'unread' ? 'উত্তর বাকি এমন কোনো বার্তা নেই' : 'এখনো কেউ বার্তা পাঠায়নি'}</T>
            <Muted>কেউ অ্যাপ থেকে বার্তা পাঠালে এখানে দেখা যাবে।</Muted>
          </View>
        </Card>
      ) : (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {list.map((t, i) => (
            <ThreadRow key={t.uid} t={t} last={i === list.length - 1} onPress={() => setOpen(t)} />
          ))}
        </Card>
      )}
      <MoreBtn left={cursor ? -1 : 0} busy={busy} onPress={() => void load(true)} />
      {open ? (
        <Conversation
          thread={open}
          sample={sample?.messages}
          onClose={() => setOpen(null)}
          onChanged={(patch) => {
            setList((l) => (l ? l.map((x) => (x.uid === open.uid ? { ...x, ...patch } : x)) : l));
          }}
        />
      ) : null}
    </Page>
  );
}

function ThreadRow({ t, last, onPress }: { t: ChatThread; last: boolean; onPress: () => void }) {
  const waiting = t.unreadByAdmin > 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        backgroundColor: pressed ? '#F4F7F3' : waiting ? '#FFFBEF' : C.surface,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: C.border,
      })}
    >
      <Avatar uri={t.photo} name={t.name} size={46} bg={waiting ? C.gold : C.primary} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T weight={waiting ? 'bold' : 'semibold'} numberOfLines={1} style={{ flex: 1 }}>
            {t.name}
          </T>
          <Muted size={11}>{t.updatedAt ? bnDate(t.updatedAt, true) : ''}</Muted>
        </Row>
        <Row gap={6} style={{ marginTop: 2 }}>
          {t.lastFromAdmin ? <Feather name="corner-up-left" size={13} color={C.faint} /> : null}
          <T size={13} color={waiting ? C.text : C.muted} numberOfLines={1} style={{ flex: 1 }}>
            {t.lastFromAdmin ? `আপনি: ${t.lastMessage}` : t.lastMessage || '…'}
          </T>
          {waiting ? (
            <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
              <T size={11.5} weight="bold" color="#fff">
                {toBn(t.unreadByAdmin)}
              </T>
            </View>
          ) : null}
        </Row>
      </View>
    </Pressable>
  );
}

function Conversation({
  thread,
  sample,
  onClose,
  onChanged,
}: {
  thread: ChatThread;
  sample?: ChatMessage[];
  onClose: () => void;
  onChanged: (patch: Partial<ChatThread>) => void;
}) {
  const ui = useUi();
  const [n, setN] = useState(MSG_STEP);
  const [msgs, setMsgs] = useState<ChatMessage[] | null>(sample || null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [me, setMe] = useState<AdminProfile | null>(null);
  const marked = useRef(false);

  useEffect(() => onAdminProfile(setMe), []);

  useEffect(() => {
    if (sample) return;
    return watchMessages(
      thread.uid,
      n,
      (m) => {
        setMsgs(m);
        setError('');
      },
      (e) => setError(errText(e))
    );
  }, [thread.uid, n, sample]);

  // Opening the conversation marks it read for the admin.
  useEffect(() => {
    if (sample || marked.current || thread.unreadByAdmin <= 0) return;
    marked.current = true;
    markThreadRead(thread.uid)
      .then(() => onChanged({ unreadByAdmin: 0 }))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread.uid]);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    if (sample) {
      setText('');
      return;
    }
    setSending(true);
    try {
      await sendAdminMessage(thread.uid, t);
      setText('');
      onChanged({ lastMessage: t, lastFromAdmin: true, unreadByAdmin: 0, updatedAt: Date.now() });
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setSending(false);
    }
  };

  const footer = (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={`${thread.name}-কে উত্তর লিখুন…`}
        placeholderTextColor={C.faint}
        multiline
        maxLength={1000}
        style={[ks.input, { flex: 1, minHeight: PHONE ? 48 : 44, maxHeight: 130, textAlignVertical: 'center' }]}
      />
      <Pressable
        onPress={() => void send()}
        disabled={!text.trim() || sending}
        accessibilityLabel="পাঠান"
        style={({ pressed }) => ({
          width: PHONE ? 48 : 44,
          height: PHONE ? 48 : 44,
          borderRadius: 999,
          backgroundColor: !text.trim() || sending ? '#B9CBBE' : C.primary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Feather name="send" size={20} color="#fff" />
      </Pressable>
    </View>
  );

  const list = msgs || [];
  return (
    <Sheet visible title={thread.name} onClose={onClose} footer={footer} stickBottom head={<Avatar uri={thread.photo} name={thread.name} size={34} />}>
      {thread.contact ? (
        <Muted size={12} style={{ textAlign: 'center', marginBottom: 10 }}>
          {thread.contact}
        </Muted>
      ) : null}
      {error ? <Note tone="error" text={error} /> : null}
      {msgs === null ? <Loading /> : null}
      {msgs && list.length >= n ? (
        <View style={{ alignItems: 'center', marginBottom: 10 }}>
          <Btn label="আগের বার্তা দেখুন" icon="chevrons-up" kind="ghost" small onPress={() => setN((x) => x + MSG_STEP)} />
        </View>
      ) : null}
      {msgs && list.length === 0 ? <Muted style={{ textAlign: 'center', marginTop: 20 }}>এই কথোপকথনে এখনো কোনো বার্তা নেই।</Muted> : null}
      {list.map((m, i) => {
        const prev = list[i - 1];
        const newDay = !prev || bnDate(prev.createdAt) !== bnDate(m.createdAt);
        return (
          <View key={m.id}>
            {newDay ? (
              <View style={{ alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, backgroundColor: '#ECEAE3', marginVertical: 10 }}>
                <T size={11.5} color={C.muted}>
                  {bnDate(m.createdAt)}
                </T>
              </View>
            ) : null}
            <Bubble m={m} me={me} />
          </View>
        );
      })}
    </Sheet>
  );
}

function Bubble({ m, me }: { m: ChatMessage; me: AdminProfile | null }) {
  const mine = m.fromAdmin;
  return (
    <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 6, marginBottom: 8 }}>
      <View
        style={{
          maxWidth: '80%',
          paddingHorizontal: 13,
          paddingVertical: 9,
          borderRadius: 18,
          borderBottomRightRadius: mine ? 5 : 18,
          borderBottomLeftRadius: mine ? 18 : 5,
          backgroundColor: mine ? C.primary : C.surface,
          borderWidth: mine ? 0 : 1,
          borderColor: C.border,
        }}
      >
        <T size={14.5} color={mine ? '#fff' : C.text} selectable>
          {m.text}
        </T>
        <T size={10.5} color={mine ? '#D5E7DA' : C.faint} style={{ marginTop: 3, textAlign: 'right' }}>
          {m.createdAt ? bnDate(m.createdAt, true).split(', ')[1] || '' : ''}
        </T>
      </View>
      {mine ? <Avatar uri={me?.shownPhoto} name={me?.name} size={26} /> : null}
    </View>
  );
}
