import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type NativeSyntheticEvent, type TextInputSelectionChangeEventData } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { DOC_SOFT_LIMIT, MAX_NOTICES, normalizeAppConfig, type AppLinkType, type AppNotice, type NoticeTone } from '../lib/appConfig';
import { saveNotices, watchAppConfig, type ConfigState } from '../lib/data/appConfigData';
import { listCategories, listRecipes, type Category, type RecipeCard } from '../lib/data/recipeData';
import { bnDate, errText, kbText, toBn } from '../lib/format';
import { keepBackup } from '../lib/configBackups';
import { pickImageDataUrl } from '../lib/image';
import {
  NOTICE_COLORS,
  NOTICE_DESIGNS,
  NOTICE_LIMITS,
  NOTICE_LINK_TYPES,
  SAMPLE_NOTICE,
  TONE_COLOR,
  addDays,
  designOf,
  isExpired,
  noticeProblems,
  plainFromRich,
  type NoticeColor,
  type NoticeDesign,
} from '../lib/notices';
import { NoticeCard } from '../ui/NoticeCard';
import { Badge, Btn, C, Card, Chips, Field, IconBtn, Loading, Muted, Note, Page, PHONE, Row, Sheet, T, Thumb, Toggle, s as ks, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const TONES: { key: NoticeTone; label: string }[] = [
  { key: 'info', label: 'খবর' },
  { key: 'offer', label: 'অফার' },
  { key: 'warning', label: 'জরুরি' },
];

const DAYS: { key: string; label: string; days: number }[] = [
  { key: '0', label: 'সবসময়', days: 0 },
  { key: '3', label: '৩ দিন', days: 3 },
  { key: '7', label: '৭ দিন', days: 7 },
  { key: '15', label: '১৫ দিন', days: 15 },
  { key: '30', label: '৩০ দিন', days: 30 },
];

const newId = () => `ntc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const blank = (): AppNotice => ({ ...SAMPLE_NOTICE, id: newId(), title: '', rich: '', text: '', tone: 'info', color: 'green', buttonLabel: '', linkType: 'none' });

/** Puts a notice in the shape that is saved: the plain text for older app builds comes from the rich text. */
function finish(n: AppNotice): AppNotice {
  const rich = (n.rich ?? n.text ?? '').slice(0, NOTICE_LIMITS.rich);
  const hasBtn = !!n.linkType && n.linkType !== 'none';
  return {
    ...n,
    title: n.title.trim().slice(0, NOTICE_LIMITS.title),
    rich,
    text: plainFromRich(rich),
    imageUrl: designOf(n).image ? n.imageUrl || '' : '',
    buttonLabel: hasBtn ? (n.buttonLabel || '').trim().slice(0, NOTICE_LIMITS.button) : '',
    linkType: hasBtn ? n.linkType : 'none',
    linkValue: hasBtn ? (n.linkValue || '').trim() : '',
  };
}

/**
 * "হোমের নোটিস": notices on the app's home page, in ready card designs (with a picture banner, a button and links
 * in the text). Every other app setting stays in the database as it is; saving writes the notices alone.
 */
export function CustomizeScreen({ sample, startEdit }: SectionProps & { sample?: AppNotice[]; startEdit?: boolean }) {
  const ui = useUi();
  const [remote, setRemote] = useState<ConfigState>({ kind: 'loading' });
  const [list, setList] = useState<AppNotice[] | null>(sample || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<AppNotice | null>(startEdit && sample?.[0] ? sample[0] : null);

  useEffect(() => {
    if (sample) return;
    return watchAppConfig((st) => {
      setRemote(st);
      if (st.kind === 'ready') setList(st.config.notices);
    });
  }, [sample]);

  const base = remote.kind === 'ready' ? remote.config : null;

  /** The settings document's size with these notices (Firestore keeps at most 1 MiB in one document). */
  const sizeWith = (notices: AppNotice[]) => JSON.stringify({ ...(base || normalizeAppConfig({})), notices }).length;

  const persist = async (next: AppNotice[], done: string): Promise<boolean> => {
    if (sample) {
      setList(next);
      return true;
    }
    const clean = next.map(finish);
    if (sizeWith(clean) > DOC_SOFT_LIMIT) {
      ui.toast('এত ছবির জায়গা নেই। ছবি ছাড়া ডিজাইন নিন বা অন্য একটা ছবির নোটিস মুছুন।', 'error');
      return false;
    }
    setSaving(true);
    setError('');
    try {
      if (base && remote.kind === 'ready' && remote.exists) await keepBackup(base, 'নোটিস সেভের আগে').catch(() => undefined);
      await saveNotices(clean);
      setList(clean);
      ui.toast(done);
      return true;
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      setError(code.includes('permission-denied') ? 'ডাটাবেসের নিয়ম এই সেভ আটকে দিয়েছে। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন আছে কি না দেখুন।' : errText(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (remote.kind === 'error' && !sample) {
    return (
      <Page title="হোমের নোটিস">
        <Note tone="error" text={`অ্যাপের সেটিংস পড়া যায়নি। ${errText({ code: remote.code })}`} />
      </Page>
    );
  }
  if (!list) {
    return (
      <Page title="হোমের নোটিস">
        <Loading />
      </Page>
    );
  }

  const used = base ? sizeWith(list) : 0;
  const move = (i: number, d: number) => {
    const next = [...list];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    void persist(next, 'ক্রম বদলানো হয়েছে');
  };

  return (
    <Page
      title="হোমের নোটিস"
      subtitle="অ্যাপের হোমে সবার জন্য নোটিস: সাধারণ কার্ড, রঙিন কার্ড বা ছবির ব্যানার, সাথে বাটন আর লিঙ্ক। নতুন আপডেট ছাড়াই অ্যাপে দেখা যায়।"
      right={<Btn label="নতুন নোটিস" icon="plus" disabled={list.length >= MAX_NOTICES || saving} onPress={() => setEdit(blank())} />}
    >
      {error ? <Note tone="error" text={error} /> : null}
      <Row wrap style={{ marginBottom: 12 }}>
        <Badge label={`${toBn(list.length)}/${toBn(MAX_NOTICES)}টি নোটিস`} tone="green" />
        <Badge label={`দেখাচ্ছে ${toBn(list.filter((n) => n.show && !isExpired(n)).length)}টি`} tone="blue" />
        {used ? <Badge label={`জায়গা: ${kbText(used)} / ${kbText(DOC_SOFT_LIMIT)}`} tone={used > DOC_SOFT_LIMIT * 0.85 ? 'red' : 'gray'} /> : null}
      </Row>
      {list.length === 0 ? (
        <Card>
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 18 }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="volume-2" size={26} color={C.gold} />
            </View>
            <T weight="semibold">এখন অ্যাপে কোনো নোটিস নেই</T>
            <Muted style={{ textAlign: 'center' }}>“নতুন নোটিস” চেপে একটা ডিজাইন বেছে নিন, লিখুন, সেভ করুন।</Muted>
            <Btn label="নতুন নোটিস" icon="plus" onPress={() => setEdit(blank())} />
          </View>
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {list.map((n, i) => {
            const expired = isExpired(n);
            return (
              <Card key={n.id} pad={12}>
                <Row wrap gap={6} style={{ marginBottom: 10 }}>
                  <Badge label={!n.show ? 'লুকানো' : expired ? 'মেয়াদ শেষ' : 'অ্যাপে দেখাচ্ছে'} tone={!n.show ? 'gray' : expired ? 'red' : 'green'} />
                  <Badge label={designOf(n).label} tone="blue" />
                  {n.endsAt ? <Badge label={`শেষ: ${bnDate(new Date(`${n.endsAt}T12:00:00+06:00`).getTime())}`} tone="gold" /> : null}
                  <View style={{ flex: 1 }} />
                  <IconBtn icon="arrow-up" label="ওপরে" disabled={i === 0 || saving} onPress={() => move(i, -1)} />
                  <IconBtn icon="arrow-down" label="নিচে" disabled={i === list.length - 1 || saving} onPress={() => move(i, 1)} />
                </Row>
                <View style={{ maxWidth: 460, width: '100%', opacity: n.show && !expired ? 1 : 0.55 }}>
                  <NoticeCard n={n} />
                </View>
                <Row wrap style={{ marginTop: 12, justifyContent: 'flex-end' }}>
                  <Btn
                    small
                    kind="ghost"
                    icon="trash-2"
                    label="মুছুন"
                    disabled={saving}
                    onPress={async () => {
                      const ok = await ui.confirm({ title: 'নোটিসটা মুছবেন?', message: `“${n.title || 'শিরোনাম নেই'}” অ্যাপ থেকে সরে যাবে।`, ok: 'মুছুন', danger: true });
                      if (ok) void persist(list.filter((x) => x.id !== n.id), 'নোটিস মুছে ফেলা হয়েছে');
                    }}
                  />
                  <Btn
                    small
                    kind="secondary"
                    icon={n.show ? 'eye-off' : 'eye'}
                    label={n.show ? 'লুকান' : 'দেখান'}
                    disabled={saving}
                    onPress={() => void persist(list.map((x) => (x.id === n.id ? { ...x, show: !x.show } : x)), n.show ? 'নোটিস লুকানো হয়েছে' : 'নোটিস আবার দেখাচ্ছে')}
                  />
                  <Btn small icon="edit-2" label="এডিট" disabled={saving} onPress={() => setEdit({ ...n, rich: n.rich || n.text })} />
                </Row>
              </Card>
            );
          })}
        </View>
      )}
      <Muted size={12} style={{ marginTop: 14 }}>
        ইউজার কোনো নোটিস বন্ধ করে দিলে সেটা তার ফোনে আর দেখায় না। পুরনো সংস্করণের অ্যাপে ছবি, বাটন আর লিঙ্ক ছাড়া সাধারণ কার্ডে দেখায়।
      </Muted>

      {edit ? (
        <NoticeEditor
          initial={edit}
          saving={saving}
          onClose={() => setEdit(null)}
          onSave={async (n) => {
            const exists = list.some((x) => x.id === n.id);
            const next = exists ? list.map((x) => (x.id === n.id ? n : x)) : [n, ...list];
            if (await persist(next, exists ? 'নোটিস সেভ হয়েছে, অ্যাপে কিছুক্ষণের মধ্যে দেখাবে' : 'নতুন নোটিস অ্যাপে গেছে')) setEdit(null);
          }}
        />
      ) : null}
    </Page>
  );
}

/** A small drawing of each design, for picking one. */
function DesignTile({ k, on, color, onPress }: { k: NoticeDesign; on: boolean; color: NoticeColor; onPress: () => void }) {
  const c = NOTICE_COLORS[color];
  const d = NOTICE_DESIGNS.find((x) => x.key === k)!;
  const line = (w: string, bg = '#D9DDD8', h = 5) => <View style={{ height: h, width: w as `${number}%`, borderRadius: 3, backgroundColor: bg, marginTop: 4 }} />;
  const pic = (style: object) => (
    <View style={[{ backgroundColor: '#C9D6CC', alignItems: 'center', justifyContent: 'center' }, style]}>
      <Feather name="image" size={14} color="#8FA596" />
    </View>
  );
  let art;
  if (k === 'classic')
    art = (
      <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 8, borderLeftWidth: 3, borderLeftColor: c.main, padding: 6 }}>
        {line('60%', '#3B423E')}
        {line('90%')}
        {line('70%')}
      </View>
    );
  else if (k === 'soft')
    art = (
      <View style={{ flex: 1, backgroundColor: c.soft, borderRadius: 8, padding: 6, flexDirection: 'row', gap: 5 }}>
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.main }} />
        <View style={{ flex: 1 }}>
          {line('70%', c.dark)}
          {line('95%')}
          {line('45%', c.main, 7)}
        </View>
      </View>
    );
  else if (k === 'bold')
    art = (
      <View style={{ flex: 1, backgroundColor: c.main, borderRadius: 8, padding: 6 }}>
        {line('60%', '#fff')}
        {line('90%', 'rgba(255,255,255,0.6)')}
        {line('40%', '#fff', 7)}
      </View>
    );
  else if (k === 'banner')
    art = (
      <View style={{ flex: 1, borderRadius: 8, overflow: 'hidden' }}>
        {pic({ flex: 1 })}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 5, backgroundColor: 'rgba(0,0,0,0.45)' }}>
          {line('60%', '#fff')}
          {line('35%', '#fff', 6)}
        </View>
      </View>
    );
  else if (k === 'imageTop')
    art = (
      <View style={{ flex: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff' }}>
        {pic({ height: 26 })}
        <View style={{ padding: 5 }}>
          {line('70%', '#3B423E')}
          {line('40%', c.main, 6)}
        </View>
      </View>
    );
  else
    art = (
      <View style={{ flex: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff', flexDirection: 'row' }}>
        {pic({ width: 26 })}
        <View style={{ flex: 1, padding: 5 }}>
          {line('80%', '#3B423E')}
          {line('95%')}
          {line('50%', c.soft, 7)}
        </View>
      </View>
    );
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: PHONE ? '47%' : 150,
        padding: 8,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: on ? c.main : C.border,
        backgroundColor: on ? c.soft : '#F7F6F2',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ height: 62, flexDirection: 'row' }}>{art}</View>
      <Row gap={5} style={{ marginTop: 7 }}>
        {on ? <Feather name="check-circle" size={14} color={c.main} /> : null}
        <T size={13} weight="semibold" numberOfLines={1}>
          {d.label}
        </T>
      </Row>
      <T size={11} color={C.muted} numberOfLines={1}>
        {d.about}
      </T>
    </Pressable>
  );
}

function Section({ n, title, children, right }: { n: number; title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Row style={{ marginBottom: 8 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T size={12} weight="bold" color="#fff">
            {toBn(n)}
          </T>
        </View>
        <T size={15} weight="bold" style={{ flex: 1 }}>
          {title}
        </T>
        {right}
      </Row>
      {children}
    </View>
  );
}

function NoticeEditor({ initial, saving, onClose, onSave }: { initial: AppNotice; saving: boolean; onClose: () => void; onSave: (n: AppNotice) => void }) {
  const ui = useUi();
  const wide = useWide();
  const [n, setN] = useState<AppNotice>(initial);
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [linkBox, setLinkBox] = useState<{ text: string; url: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const up = (p: Partial<AppNotice>) => setN((x) => ({ ...x, ...p }));
  const design = designOf(n);
  const color = ((n.color as NoticeColor) || TONE_COLOR[n.tone]) as NoticeColor;
  const rich = n.rich || '';
  const problems = noticeProblems(finish(n));
  const days = n.endsAt ? DAYS.find((d) => d.days && addDays(d.days) === n.endsAt)?.key || 'custom' : '0';

  const insert = (before: string, after = '', fallback = '') => {
    const a = Math.min(sel.start, rich.length);
    const b = Math.min(sel.end, rich.length);
    const mid = rich.slice(a, b) || fallback;
    const next = `${rich.slice(0, a)}${before}${mid}${after}${rich.slice(b)}`.slice(0, NOTICE_LIMITS.rich);
    up({ rich: next });
    const at = a + before.length + mid.length + after.length;
    setSel({ start: at, end: at });
  };

  const addLink = () => {
    if (!linkBox) return;
    let url = linkBox.url.trim();
    if (/^www\./i.test(url)) url = `https://${url}`;
    if (/^http:\/\//i.test(url)) url = url.replace(/^http:/i, 'https:');
    if (!/^https:\/\/\S+\.\S+/.test(url)) {
      ui.toast('ঠিকানাটা https:// দিয়ে শুরু করে পুরোটা লিখুন', 'error');
      return;
    }
    const text = linkBox.text.trim().replace(/[[\]]/g, '') || rich.slice(sel.start, sel.end).replace(/[[\]]/g, '') || 'এখানে দেখুন';
    const a = Math.min(sel.start, rich.length);
    const b = Math.min(sel.end, rich.length);
    const piece = `[${text}](${url})`;
    up({ rich: `${rich.slice(0, a)}${piece}${rich.slice(b)}`.slice(0, NOTICE_LIMITS.rich) });
    setLinkBox(null);
  };

  const pick = async () => {
    setPicking(true);
    try {
      const url = await pickImageDataUrl({ maxChars: NOTICE_LIMITS.image, maxSide: 1080 });
      if (url) up({ imageUrl: url });
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setPicking(false);
    }
  };

  const preview = (
    <View>
      <T size={13} weight="semibold" color={C.muted} style={{ marginBottom: 8 }}>
        অ্যাপে যেমন দেখাবে
      </T>
      <View style={{ backgroundColor: '#F3F1EA', borderRadius: 22, padding: 14 }}>
        <NoticeCard n={finish(n)} live />
      </View>
      {problems.length ? <Note tone="warn" text={problems.join(' · ')} /> : null}
    </View>
  );

  const form = (
    <View>
      <Section n={1} title="ডিজাইন বেছে নিন">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {NOTICE_DESIGNS.map((d) => (
            <DesignTile key={d.key} k={d.key} on={design.key === d.key} color={color} onPress={() => up({ design: d.key })} />
          ))}
        </View>
      </Section>

      <Section n={2} title="রঙ আর ধরন">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          {(Object.keys(NOTICE_COLORS) as NoticeColor[]).map((k) => (
            <Pressable key={k} onPress={() => up({ color: k })} accessibilityLabel={NOTICE_COLORS[k].label} style={{ alignItems: 'center', gap: 3 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: NOTICE_COLORS[k].main, borderWidth: 3, borderColor: color === k ? '#fff' : 'transparent', alignItems: 'center', justifyContent: 'center', ...(color === k ? { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 } : {}) }}>
                {color === k ? <Feather name="check" size={16} color="#fff" /> : null}
              </View>
              <T size={11} color={C.muted}>
                {NOTICE_COLORS[k].label}
              </T>
            </Pressable>
          ))}
        </View>
        <Chips options={TONES} value={n.tone} onChange={(k) => up({ tone: k, color: n.color || TONE_COLOR[k] })} />
        <Muted size={12} style={{ marginTop: 4 }}>
          ধরন অনুযায়ী আইকন বদলায় (খবর, অফার, জরুরি)।
        </Muted>
      </Section>

      {design.image ? (
        <Section n={3} title="ছবি">
          <Row wrap gap={12}>
            {n.imageUrl ? <Thumb uri={n.imageUrl} size={84} /> : null}
            <View style={{ flex: 1, minWidth: 180, gap: 8 }}>
              <Muted size={12}>পাশাপাশি লম্বা ছবি ভালো দেখায় (যেমন ১২০০×৬৭৫)। ছবি নিজে থেকে ছোট করে নেওয়া হয়।</Muted>
              <Row wrap>
                <Btn small icon="image" label={n.imageUrl ? 'ছবি বদলান' : 'ছবি বেছে নিন'} busy={picking} onPress={() => void pick()} />
                {n.imageUrl ? <Btn small kind="ghost" icon="x" label="ছবি সরান" onPress={() => up({ imageUrl: '' })} /> : null}
              </Row>
            </View>
          </Row>
        </Section>
      ) : null}

      <Section n={design.image ? 4 : 3} title="শিরোনাম আর বিস্তারিত">
        <Field label="শিরোনাম" value={n.title} onChange={(v) => up({ title: v.slice(0, NOTICE_LIMITS.title) })} max={NOTICE_LIMITS.title} autoCapitalize="sentences" placeholder="যেমন: ঈদ স্পেশাল রেসিপি" />
        <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <T size={13} weight="semibold">
            বিস্তারিত
          </T>
          <T size={11} color={rich.length > NOTICE_LIMITS.rich ? C.accent : C.faint}>
            {rich.length}/{NOTICE_LIMITS.rich}
          </T>
        </Row>
        <Row wrap gap={6} style={{ marginBottom: 6 }}>
          <Btn small kind="secondary" icon="link" label="লিঙ্ক যোগ করুন" onPress={() => setLinkBox({ text: rich.slice(sel.start, sel.end), url: '' })} />
          <Btn small kind="secondary" icon="bold" label="মোটা লেখা" onPress={() => insert('**', '**', 'মোটা লেখা')} />
        </Row>
        {linkBox ? (
          <View style={{ backgroundColor: C.blueSoft, borderRadius: 14, padding: 12, marginBottom: 8 }}>
            <Field label="লিঙ্কের লেখা (যা নীল রঙে দেখাবে)" value={linkBox.text} onChange={(v) => setLinkBox({ ...linkBox, text: v.slice(0, 120) })} placeholder="যেমন: বিস্তারিত এখানে" autoCapitalize="sentences" />
            <Field label="ঠিকানা" value={linkBox.url} onChange={(v) => setLinkBox({ ...linkBox, url: v })} placeholder="https://www.rannashikhun.com/..." keyboard="email-address" />
            <Row style={{ justifyContent: 'flex-end' }}>
              <Btn small kind="ghost" label="বাতিল" onPress={() => setLinkBox(null)} />
              <Btn small icon="check" label="লেখায় যোগ করুন" onPress={addLink} />
            </Row>
          </View>
        ) : null}
        <TextInput
          value={rich}
          onChangeText={(v) => up({ rich: v.slice(0, NOTICE_LIMITS.rich) })}
          onSelectionChange={(e: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => setSel(e.nativeEvent.selection)}
          multiline
          placeholder="নোটিসের লেখা… লিঙ্ক দিতে লেখার অংশ বেছে “লিঙ্ক যোগ করুন” চাপুন।"
          placeholderTextColor={C.faint}
          style={[ks.input, { minHeight: 110, textAlignVertical: 'top' }]}
        />
        <Muted size={11.5} style={{ marginTop: 4 }}>
          লিঙ্ক অ্যাপে রঙিন আর নিচে দাগ দেওয়া দেখায়, চাপলে খোলে। লেখায় সরাসরি https:// ঠিকানা দিলেও লিঙ্ক হয়।
        </Muted>
      </Section>

      <Section n={design.image ? 5 : 4} title="বাটন (ইচ্ছা হলে)">
        <Chips options={NOTICE_LINK_TYPES} value={(n.linkType || 'none') as AppLinkType} onChange={(k) => up({ linkType: k, linkValue: k === n.linkType ? n.linkValue : '', buttonLabel: n.buttonLabel || (k === 'none' ? '' : 'বিস্তারিত দেখুন') })} />
        {n.linkType && n.linkType !== 'none' ? (
          <View style={{ marginTop: 10 }}>
            <Field label="বাটনের লেখা" value={n.buttonLabel || ''} onChange={(v) => up({ buttonLabel: v.slice(0, NOTICE_LIMITS.button) })} max={NOTICE_LIMITS.button} autoCapitalize="sentences" />
            {n.linkType === 'url' ? <Field label="ওয়েব ঠিকানা" value={n.linkValue || ''} onChange={(v) => up({ linkValue: v.trim() })} placeholder="https://..." keyboard="email-address" /> : null}
            {n.linkType === 'recipe' ? <RecipePick value={n.linkValue || ''} onChange={(id) => up({ linkValue: id })} /> : null}
            {n.linkType === 'category' ? <CategoryPick value={n.linkValue || ''} onChange={(name) => up({ linkValue: name })} /> : null}
          </View>
        ) : null}
      </Section>

      <Section n={design.image ? 6 : 5} title="কত দিন দেখাবে">
        <Chips options={[...DAYS.map((d) => ({ key: d.key, label: d.label })), ...(days === 'custom' ? [{ key: 'custom', label: 'আগের তারিখ' }] : [])]} value={days} onChange={(k) => {
            if (k === 'custom') return;
            const d = DAYS.find((x) => x.key === k)?.days || 0;
            up({ endsAt: d ? addDays(d) : '' });
          }}
        />
        <Muted size={12} style={{ marginTop: 4 }}>
          {n.endsAt ? `${bnDate(new Date(`${n.endsAt}T12:00:00+06:00`).getTime())} পর্যন্ত দেখাবে, তারপর নিজে থেকে সরে যাবে (নতুন সংস্করণের অ্যাপে)।` : 'আপনি লুকানো বা মুছে না দেওয়া পর্যন্ত দেখাবে।'}
        </Muted>
        <View style={{ marginTop: 8 }}>
          <Toggle label="অ্যাপে দেখাবে" value={n.show} onChange={(v) => up({ show: v })} />
        </View>
      </Section>
    </View>
  );

  return (
    <Sheet
      visible
      title={initial.title ? 'নোটিস এডিট' : 'নতুন নোটিস'}
      onClose={onClose}
      footer={
        <>
          <Btn label="বাতিল" kind="secondary" onPress={onClose} />
          <Btn label="সেভ করে অ্যাপে পাঠান" icon="send" busy={saving} disabled={problems.length > 0} onPress={() => onSave(finish(n))} />
        </>
      }
    >
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 22, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.15 }}>{form}</View>
          <View style={{ flex: 1, position: 'sticky' as 'relative', top: 0 }}>{preview}</View>
        </View>
      ) : (
        <>
          <View style={{ marginBottom: 18 }}>{preview}</View>
          {form}
        </>
      )}
    </Sheet>
  );
}

function RecipePick({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<RecipeCard[] | null>(null);
  const [pickedTitle, setPickedTitle] = useState('');
  useEffect(() => {
    let gone = false;
    const t = setTimeout(() => {
      listRecipes({ filter: 'all', search: q, pageSize: 8 })
        .then((p) => !gone && setItems(p.items))
        .catch(() => !gone && setItems([]));
    }, 350);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [q]);
  return (
    <View style={{ gap: 6 }}>
      <Field label="কোন রেসিপি" value={q} onChange={setQ} placeholder="রেসিপির নামের শুরু লিখে খুঁজুন" />
      {value ? <Badge label={`বাছাই: ${pickedTitle || value}`} tone="green" /> : null}
      {!items ? <Loading /> : null}
      {(items || []).map((r) => (
        <Pressable
          key={r.id}
          onPress={() => {
            onChange(r.id);
            setPickedTitle(r.title);
          }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 6, borderRadius: 10, backgroundColor: value === r.id ? C.primarySoft : pressed ? '#F1EFE8' : 'transparent' })}
        >
          <Thumb uri={r.imageUrl} size={34} radius={8} />
          <T size={14} style={{ flex: 1 }} numberOfLines={1}>
            {r.title}
          </T>
          {value === r.id ? <Feather name="check" size={16} color={C.primary} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

function CategoryPick({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const [cats, setCats] = useState<Category[] | null>(null);
  useEffect(() => {
    listCategories()
      .then((c) => setCats(c.filter((x) => x.isActive)))
      .catch(() => setCats([]));
  }, []);
  if (!cats) return <Loading />;
  return <Chips options={cats.map((c) => ({ key: c.name, label: c.name }))} value={value} onChange={onChange} />;
}

