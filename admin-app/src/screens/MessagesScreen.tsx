import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { listMessages, listThreads, markThreadRead, sendAdminMessage, MESSAGE_MAX, type DirectMessage, type ThreadRow } from '../lib/data/messageData';
import { bnDate, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Field, Loading, Muted, Note, Page, Row, Sheet, T, Thumb, useUi } from '../ui/kit';
import { refreshBadges } from './badges';
import type { SectionProps } from './Shell';

/** "মেসেজ": conversations with users, in the app's "এডমিনের সাথে কথা" screen. */
export function MessagesScreen(_: SectionProps) {
  const [rows, setRows] = useState<ThreadRow[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<ThreadRow | null>(null);

  const load = useCallback(() => {
    setError('');
    listThreads()
      .then(setRows)
      .catch((e) => {
        setError(errText(e));
        setRows([]);
      });
  }, []);
  useEffect(load, [load]);

  return (
    <Page
      title="মেসেজ"
      subtitle="ইউজারদের সাথে কথা। এখান থেকে পাঠানো বার্তা ইউজারের অ্যাপে 'এডমিনের সাথে কথা' পাতায় যায়, আর সেখানে নতুন বার্তার সংখ্যা দেখায়।"
      right={<Btn label="রিফ্রেশ" icon="refresh-cw" kind="secondary" small onPress={load} />}
    >
      {error ? <Note tone="error" text={error} /> : null}
      {!rows ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Card>
          <Muted>এখনো কোনো মেসেজ নেই। কাউকে বার্তা পাঠাতে "ইউজার ও মেম্বার" থেকে তাকে খুলুন।</Muted>
        </Card>
      ) : (
        <Card pad={6}>
          {rows.map((r, i) => (
            <Pressable
              key={r.uid}
              onPress={() => setOpen(r)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 10,
                borderRadius: 12,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: C.border,
                backgroundColor: pressed ? C.primarySoft : 'transparent',
              })}
            >
              <Thumb uri={r.photo} size={44} radius={22} />
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T size={15} weight={r.unreadByAdmin ? 'bold' : 'semibold'} numberOfLines={1} style={{ flex: 1 }}>
                    {r.name}
                  </T>
                  <Muted size={11}>{bnDate(r.updatedAt, true)}</Muted>
                </Row>
                <T size={13} color={C.muted} numberOfLines={1}>
                  {r.lastFromAdmin ? 'আপনি: ' : ''}
                  {r.lastMessage}
                </T>
              </View>
              {r.unreadByAdmin ? <Badge label={`${toBn(r.unreadByAdmin)} নতুন`} tone="red" /> : null}
            </Pressable>
          ))}
        </Card>
      )}
      {open ? (
        <Sheet visible title={open.name} onClose={() => setOpen(null)}>
          {open.contact ? <Muted style={{ marginBottom: 8 }}>{open.contact}</Muted> : null}
          <Conversation
            uid={open.uid}
            who={{ name: open.name, contact: open.contact }}
            onChanged={load}
          />
        </Sheet>
      ) : null}
    </Page>
  );
}

/** One person's messages with a box to answer. Opening it marks their messages read. */
export function Conversation({ uid, who, onChanged }: { uid: string; who: { name?: string; contact?: string }; onChanged?: () => void }) {
  const ui = useUi();
  const [msgs, setMsgs] = useState<DirectMessage[] | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    listMessages(uid)
      .then((m) => {
        setMsgs(m);
        return markThreadRead(uid).then(() => {
          onChanged?.();
          refreshBadges('messages');
        });
      })
      .catch((e) => {
        setError(errText(e));
        setMsgs((m) => m || []);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  useEffect(load, [load]);

  const send = async () => {
    if (!text.trim()) return ui.toast('বার্তা লিখুন', 'error');
    setBusy(true);
    try {
      await sendAdminMessage(uid, text, who);
      setText('');
      ui.toast('বার্তা পাঠানো হয়েছে');
      load();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      {error ? <Note tone="error" text={error} /> : null}
      {!msgs ? (
        <Loading />
      ) : msgs.length === 0 ? (
        <Muted style={{ marginBottom: 10 }}>এখনো কোনো বার্তা নেই।</Muted>
      ) : (
        <View style={{ gap: 6, marginBottom: 12 }}>
          {msgs.map((m) => (
            <View
              key={m.id}
              style={{
                alignSelf: m.fromAdmin ? 'flex-end' : 'flex-start',
                maxWidth: '86%',
                backgroundColor: m.fromAdmin ? C.primarySoft : '#F1EFE9',
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <T size={14}>{m.text}</T>
              <Muted size={10.5} style={{ marginTop: 2, textAlign: m.fromAdmin ? 'right' : 'left' }}>
                {m.fromAdmin ? 'আপনি' : m.senderName || 'ইউজার'} · {bnDate(m.createdAt, true)}
              </Muted>
            </View>
          ))}
        </View>
      )}
      <Field label="নতুন বার্তা" value={text} onChange={setText} max={MESSAGE_MAX} multiline autoCapitalize="sentences" />
      <Btn label="ইউজারের অ্যাপে পাঠান" icon="send" busy={busy} onPress={send} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}
