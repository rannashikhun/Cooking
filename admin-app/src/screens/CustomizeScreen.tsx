import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MAX_NOTICES, type AppNotice, type NoticeTone } from '../lib/appConfig';
import { saveNotices, watchAppConfig, type ConfigState } from '../lib/data/appConfigData';
import { errText, toBn } from '../lib/format';
import { keepBackup } from '../lib/configBackups';
import { Badge, Btn, C, Card, Chips, Field, H2, IconBtn, Loading, Muted, Note, Page, Row, T, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const TONES: { key: NoticeTone; label: string }[] = [
  { key: 'info', label: 'খবর' },
  { key: 'offer', label: 'অফার' },
  { key: 'warning', label: 'জরুরি' },
];

const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * "অ্যাপ কাস্টমাইজ": only the home-screen notices (owner's choice, 2026-12-26). Every other app setting
 * (name, colours, banners, limits, ads, Blogger address…) stays in the database as it is and is no longer
 * shown here; saving writes the notices alone, so nothing else changes.
 */
export function CustomizeScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const [remote, setRemote] = useState<ConfigState>({ kind: 'loading' });
  const [draft, setDraft] = useState<AppNotice[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const dirtyRef = useRef(false);

  useEffect(
    () =>
      watchAppConfig((st) => {
        setRemote(st);
        if (st.kind === 'ready' && !dirtyRef.current) setDraft(st.config.notices);
      }),
    []
  );

  const base = remote.kind === 'ready' ? remote.config : null;
  const dirty = useMemo(() => !!draft && !!base && JSON.stringify(draft) !== JSON.stringify(base.notices), [draft, base]);
  dirtyRef.current = dirty;

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setSaveError('');
    try {
      if (base && remote.kind === 'ready' && remote.exists) await keepBackup(base, 'নোটিশ সেভের আগে').catch(() => undefined);
      await saveNotices(draft);
      dirtyRef.current = false;
      ui.toast('নোটিশ সেভ হয়েছে। ফোনের অ্যাপ পরের বার সেটিংস দেখলেই পাবে।');
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      setSaveError(
        code.includes('permission-denied')
          ? 'ডাটাবেসের নিয়ম এই সেভ আটকে দিয়েছে। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন আছে কি না দেখুন।'
          : errText(e)
      );
    } finally {
      setSaving(false);
    }
  };

  if (remote.kind === 'error') {
    return (
      <Page title="অ্যাপ কাস্টমাইজ">
        <Note tone="error" text={`অ্যাপের সেটিংস পড়া যায়নি। ${errText({ code: remote.code })}`} />
      </Page>
    );
  }
  if (!draft) {
    return (
      <Page title="অ্যাপ কাস্টমাইজ">
        <Loading />
      </Page>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Page title="অ্যাপ কাস্টমাইজ" subtitle="অ্যাপের হোমে সবার জন্য নোটিশ। নতুন আপডেট ছাড়াই অ্যাপে দেখা যায়।" right={dirty ? <Badge label="সেভ হয়নি এমন বদল আছে" tone="gold" /> : <Badge label="সব সেভ করা" tone="green" />}>
        {saveError ? <Note tone="error" text={saveError} /> : null}
        <NoticesCard notices={draft} onChange={setDraft} />
      </Page>

      {dirty ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: wide ? 14 : 10, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border }}>
          <Row wrap style={{ justifyContent: 'flex-end', maxWidth: 1240, width: '100%', alignSelf: 'center' }}>
            <Muted size={13} style={{ flex: 1, minWidth: 160 }}>
              সেভ হয়নি এমন বদল আছে
            </Muted>
            <Btn label="বাদ দিন" kind="secondary" icon="x" onPress={() => base && setDraft(base.notices)} small />
            <Btn label="সেভ করুন" icon="save" busy={saving} onPress={save} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}

function NoticesCard({ notices, onChange }: { notices: AppNotice[]; onChange: (n: AppNotice[]) => void }) {
  const patch = (i: number, p: Partial<AppNotice>) => onChange(notices.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <Card style={{ marginBottom: 12 }}>
      <H2
        right={
          <Btn small icon="plus" label="নতুন নোটিশ" disabled={notices.length >= MAX_NOTICES} onPress={() => onChange([...notices, { id: newId('ntc'), show: true, title: '', text: '', tone: 'info' }])} />
        }
      >
        হোমের নোটিশ ({toBn(notices.length)}/{toBn(MAX_NOTICES)})
      </H2>
      <Muted size={12} style={{ marginBottom: 8 }}>
        সব ইউজারকে একসাথে কিছু জানাতে এটা ব্যবহার করুন। ইউজার নোটিশ বন্ধ করে দিলে আবার দেখবে না।
      </Muted>
      {notices.map((n, i) => (
        <View key={n.id} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <Chips options={TONES} value={n.tone} onChange={(k) => patch(i, { tone: k })} />
            <Row gap={2}>
              <Pressable onPress={() => patch(i, { show: !n.show })}>
                <Badge label={n.show ? 'দেখাবে' : 'লুকানো'} tone={n.show ? 'green' : 'gray'} />
              </Pressable>
              <IconBtn icon="trash-2" color={C.accent} onPress={() => onChange(notices.filter((_, k) => k !== i))} />
            </Row>
          </Row>
          <Field label="শিরোনাম" value={n.title} onChange={(v) => patch(i, { title: v.slice(0, 80) })} max={80} />
          <Field label="লেখা" value={n.text} onChange={(v) => patch(i, { text: v.slice(0, 300) })} multiline max={300} />
        </View>
      ))}
    </Card>
  );
}
