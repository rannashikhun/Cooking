/** "যোগাযোগ বার্তা": messages from the site's contact form. Read them, mark read or unread, reply by email, delete. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import {
  deleteContactMessage,
  listContactMessages,
  looksLikeEmail,
  replyMailto,
  setContactMessageStatus,
  type ContactMessage,
} from '../lib/data/contactData';
import { desktopBridge } from '../lib/desktop';
import { bnDate, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Field, Loading, Muted, Note, Page, Row, Sheet, T, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

type Filter = 'all' | 'unread' | 'read';

function openMail(url: string) {
  const b = desktopBridge();
  if (b) void b.openExternal(url);
  else void Linking.openURL(url).catch(() => undefined);
}

/** sample: only for the phone test (layout-check?show=contact), shows made-up messages and reads nothing. */
export function ContactMessagesScreen({ sample }: SectionProps & { sample?: ContactMessage[] }) {
  const ui = useUi();
  const [list, setList] = useState<ContactMessage[] | null>(sample || null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<ContactMessage | null>(sample?.[0] || null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      setList(await listContactMessages());
    } catch (e) {
      setError(errText(e));
      setList((l) => l || []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!sample) void load();
  }, [load, sample]);

  const all = list || [];
  const unread = all.filter((m) => m.status === 'unread').length;
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (m) =>
        (filter === 'all' || m.status === filter) &&
        (!q || [m.name, m.email, m.subject, m.message].some((t) => t.toLowerCase().includes(q)))
    );
  }, [all, filter, search]);

  const setStatus = async (m: ContactMessage, status: 'unread' | 'read', quiet = false) => {
    if (m.status === status || sample) return;
    setBusy(m.id);
    try {
      await setContactMessageStatus(m.id, status);
      setList((l) => (l || []).map((x) => (x.id === m.id ? { ...x, status } : x)));
      setOpen((o) => (o && o.id === m.id ? { ...o, status } : o));
      if (!quiet) ui.toast(status === 'read' ? 'পড়া হয়েছে বলে রাখা হলো।' : 'না-পড়া বলে রাখা হলো।');
    } catch (e) {
      if (!quiet) ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const show = (m: ContactMessage) => {
    setOpen(m);
    // Opening a message marks it read, as in the PC software.
    if (m.status === 'unread') void setStatus(m, 'read', true);
  };

  const remove = async (m: ContactMessage) => {
    const ok = await ui.confirm({
      title: 'বার্তাটি মুছে ফেলবেন?',
      message: `${m.name}-এর "${m.subject || 'বার্তা'}" চিরতরে মুছে যাবে, ফিরিয়ে আনা যাবে না।`,
      ok: 'মুছে ফেলুন',
      danger: true,
    });
    if (!ok) return;
    setBusy(m.id);
    try {
      await deleteContactMessage(m.id);
      setList((l) => (l || []).filter((x) => x.id !== m.id));
      setOpen(null);
      ui.toast('বার্তা মুছে ফেলা হয়েছে।');
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <Page
      title="যোগাযোগ বার্তা"
      subtitle="সাইটের যোগাযোগ ফর্ম থেকে যে বার্তা আসে, সেগুলো এখানে পড়ুন, ইমেইলে উত্তর দিন বা মুছে ফেলুন।"
      right={<Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" busy={refreshing} onPress={() => void load()} />}
    >
      {error ? <Note tone="error" text={`বার্তা আনা যায়নি: ${error}`} /> : null}
      <Card style={{ marginBottom: 12 }}>
        <Field value={search} onChange={setSearch} placeholder="নাম, ইমেইল বা লেখা দিয়ে খুঁজুন" />
        <Row wrap style={{ justifyContent: 'space-between' }}>
          <Chips
            options={[
              { key: 'all', label: `সব (${toBn(all.length)})` },
              { key: 'unread', label: `না-পড়া (${toBn(unread)})` },
              { key: 'read', label: 'পড়া' },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </Row>
      </Card>

      {list === null ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Muted style={{ margin: 8 }}>{all.length === 0 ? 'এখনও কোনো বার্তা আসেনি।' : 'এই তালিকায় কোনো বার্তা নেই।'}</Muted>
      ) : (
        <View style={{ gap: 8 }}>
          {shown.map((m) => (
            <Pressable key={m.id} onPress={() => show(m)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
              <Card pad={12} style={m.status === 'unread' ? { borderColor: C.gold, borderWidth: 1.5 } : undefined}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Row wrap gap={6}>
                      <T size={15} weight={m.status === 'unread' ? 'bold' : 'semibold'} numberOfLines={1} style={{ flexShrink: 1 }}>
                        {m.subject || '(বিষয় নেই)'}
                      </T>
                      {m.status === 'unread' ? <Badge label="নতুন" tone="gold" /> : null}
                    </Row>
                    <Muted size={12}>
                      {m.name} · {m.email}
                    </Muted>
                    <T size={13} color={C.muted} numberOfLines={2} style={{ marginTop: 4 }}>
                      {m.message}
                    </T>
                  </View>
                  <Muted size={11}>{bnDate(m.createdAt, true)}</Muted>
                </Row>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      {open ? (
        <Sheet
          visible
          title={open.subject || 'বার্তা'}
          onClose={() => setOpen(null)}
          footer={
            <Row wrap style={{ justifyContent: 'flex-end' }}>
              <Btn label="মুছুন" icon="trash-2" kind="danger" disabled={!!busy} onPress={() => void remove(open)} />
              <Btn
                label={open.status === 'read' ? 'না-পড়া রাখুন' : 'পড়া হয়েছে'}
                icon={open.status === 'read' ? 'mail' : 'check'}
                kind="secondary"
                busy={busy === open.id}
                disabled={!!busy && busy !== open.id}
                onPress={() => void setStatus(open, open.status === 'read' ? 'unread' : 'read')}
              />
              {looksLikeEmail(open.email) ? <Btn label="ইমেইলে উত্তর দিন" icon="send" onPress={() => openMail(replyMailto(open))} /> : null}
            </Row>
          }
        >
          <Card>
            <Row wrap gap={6} style={{ marginBottom: 8 }}>
              <Badge label={open.status === 'read' ? 'পড়া হয়েছে' : 'নতুন'} tone={open.status === 'read' ? 'gray' : 'gold'} />
              <Muted size={12}>{bnDate(open.createdAt, true)}</Muted>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted size={13}>নাম</Muted>
              <T size={14} weight="semibold" selectable>
                {open.name}
              </T>
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <Muted size={13}>ইমেইল</Muted>
              <T size={14} selectable>
                {open.email}
              </T>
            </Row>
            <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />
            <T size={15} selectable style={{ lineHeight: 24 }}>
              {open.message}
            </T>
          </Card>
          <Muted size={12} style={{ marginTop: 10 }}>
            "ইমেইলে উত্তর দিন" চাপলে আপনার ইমেইল অ্যাপ খুলবে, প্রাপকের ঠিকানা আর বিষয় বসানো থাকবে।
          </Muted>
        </Sheet>
      ) : null}
    </Page>
  );
}
