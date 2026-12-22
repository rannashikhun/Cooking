import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import {
  BANNER_IMAGE_MAX_CHARS,
  DEFAULT_APP_CONFIG,
  DOC_SOFT_LIMIT,
  HOME_SECTION_LABELS,
  LINK_LABELS,
  LOGO_MAX_CHARS,
  MAX_BANNERS,
  MAX_NOTICES,
  RECIPE_FONT_KEYS,
  RECIPE_FONT_SIZE_KEYS,
  normalizeAppConfig,
  type AppBanner,
  type AppColors,
  type AppConfig,
  type AppLinkType,
  type AdSettings,
  type AppNotice,
  type NoticeTone,
} from '../lib/appConfig';
import { appConfigSize, saveAppConfig, watchAppConfig, type ConfigState } from '../lib/data/appConfigData';
import { errText, kbText, toBn } from '../lib/format';
import { pickImageDataUrl } from '../lib/image';
import { Badge, Btn, C, Card, Chips, Field, Grid, H2, IconBtn, Loading, Muted, Note, NumField, Page, Row, T, Toggle, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const FONT_LABELS: Record<string, string> = {
  '': 'ওয়েবসাইটের মতো',
  bensen: 'বেনসেন হাতের লেখা',
  atma: 'আত্মা',
  alkatra: 'আলকাত্রা',
  galada: 'গালাদা',
  'tiro-italic': 'তিরো ইটালিক',
  'noto-serif': 'নোটো সেরিফ',
  tiro: 'তিরো বাংলা',
  'hind-siliguri': 'হিন্দ শিলিগুড়ি',
  'anek-bangla': 'অনেক বাংলা',
  'baloo-da-2': 'বালু দা',
  mina: 'মিনা',
  'noto-sans': 'নোটো সান্স',
};

const COLOR_LABELS: Record<keyof AppColors, string> = {
  primary: 'মূল রং (উপরের বার, বাটন)',
  primaryDark: 'গাঢ় রং (স্ট্যাটাস বার)',
  accent: 'অফার/প্রিমিয়াম চিহ্নের রং',
  background: 'স্ক্রিনের পেছনের রং',
  surface: 'কার্ডের রং',
  text: 'লেখার রং',
};

const PALETTES: { name: string; colors: AppColors }[] = [
  { name: 'সবুজ (আসল)', colors: DEFAULT_APP_CONFIG.colors },
  { name: 'কমলা', colors: { primary: '#C2410C', primaryDark: '#9A3412', accent: '#15803D', background: '#FFFBF7', surface: '#FFFFFF', text: '#1F2937' } },
  { name: 'মেরুন', colors: { primary: '#7F1D1D', primaryDark: '#5B1414', accent: '#B7791F', background: '#FBF8F6', surface: '#FFFFFF', text: '#1F2937' } },
  { name: 'নীল', colors: { primary: '#1E40AF', primaryDark: '#1E3A8A', accent: '#DC2626', background: '#F7F9FC', surface: '#FFFFFF', text: '#111827' } },
];

const TONES: { key: NoticeTone; label: string }[] = [
  { key: 'info', label: 'খবর' },
  { key: 'offer', label: 'অফার' },
  { key: 'warning', label: 'জরুরি' },
];

const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function CustomizeScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const [remote, setRemote] = useState<ConfigState>({ kind: 'loading' });
  const [draft, setDraft] = useState<AppConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const dirtyRef = useRef(false);

  useEffect(
    () =>
      watchAppConfig((st) => {
        setRemote(st);
        if (st.kind === 'ready' && !dirtyRef.current) setDraft(st.config);
      }),
    []
  );

  const base = remote.kind === 'ready' ? remote.config : null;
  const dirty = useMemo(() => !!draft && !!base && JSON.stringify(draft) !== JSON.stringify(base), [draft, base]);
  dirtyRef.current = dirty;
  const size = draft ? appConfigSize(draft) : 0;

  const set = (patch: Partial<AppConfig>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const save = async () => {
    if (!draft) return;
    if (size > DOC_SOFT_LIMIT) {
      setSaveError('সব ছবি মিলিয়ে সেটিংস অনেক বড় হয়ে গেছে। কোনো ব্যানার বা লোগোর ছবি ছোট করুন বা বাদ দিন।');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const r = await saveAppConfig(draft);
      dirtyRef.current = false;
      if (r === 'without-newer') {
        setSaveError(
          'বাকি সব সেভ হয়েছে, কিন্তু বিজ্ঞাপনের সেটিং, প্রিমিয়াম ট্যাব, Blogger ঠিকানা আর তালিকা নতুন করে পড়ার দিন সেভ হয়নি। এগুলো রাখতে Firebase-এ ডাটাবেসের নতুন নিয়ম (রুলস) পাবলিশ করতে হবে।'
        );
      } else {
        ui.toast('সেভ হয়েছে। অ্যাপ খোলা থাকলে কয়েক সেকেন্ডেই বদল দেখা যাবে।');
      }
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      setSaveError(
        code.includes('permission-denied')
          ? 'ডাটাবেসের নিয়ম এই সেভ আটকে দিয়েছে। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন আছে কি না দেখুন। অ্যাডমিন হলে কারণ সম্ভবত এটা: ডাটাবেসের নিয়মে অ্যাপের নতুন কিছু সেটিং (যেমন বিজ্ঞাপন, ফন্ট, সীমা) এখনো যোগ করা হয়নি। নতুন Firebase প্রজেক্টে এটা ঠিক থাকবে।'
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

  const saveBar = (
    <Row wrap>
      {dirty ? <Badge label="সেভ হয়নি এমন বদল আছে" tone="gold" /> : <Badge label="সব সেভ করা" tone="green" />}
      <Btn label="আগের মতো" kind="secondary" icon="rotate-ccw" disabled={!dirty} onPress={() => base && setDraft(base)} small />
      <Btn label="সেভ করুন" icon="save" disabled={!dirty} busy={saving} onPress={save} />
    </Row>
  );

  return (
    <View style={{ flex: 1 }}>
      <Page title="অ্যাপ কাস্টমাইজ" subtitle="এখানে যা বদলাবেন, অ্যাপে নতুন আপডেট ছাড়াই তা দেখা যাবে।" right={saveBar}>
        {saveError ? <Note tone="error" text={saveError} /> : null}
        {remote.kind === 'ready' && !remote.exists ? <Note tone="info" text="ডাটাবেসে এখনো অ্যাপের সেটিংস নেই, অ্যাপ আসল সেটিংসে চলছে। প্রথমবার সেভ করলে তৈরি হবে।" /> : null}

        <Grid min={wide ? 420 : 300}>
          <Card>
            <H2>অ্যাপের নাম ও লোগো</H2>
            <Field label="অ্যাপের নাম" value={draft.appName} onChange={(v) => set({ appName: v.slice(0, 40) })} max={40} />
            <Field label="ছোট লাইন (ট্যাগলাইন)" value={draft.tagline} onChange={(v) => set({ tagline: v.slice(0, 120) })} max={120} />
            <T size={13} weight="semibold" style={{ marginBottom: 6 }}>
              লোগো
            </T>
            <Row>
              {draft.logoUrl ? (
                <Image source={{ uri: draft.logoUrl }} style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#F3F4F6' }} resizeMode="contain" />
              ) : (
                <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' }}>
                  <Muted size={11}>অ্যাপের নিজের</Muted>
                </View>
              )}
              <View style={{ gap: 6 }}>
                <Btn
                  small
                  kind="secondary"
                  icon="upload"
                  label="নতুন লোগো"
                  onPress={async () => {
                    try {
                      const url = await pickImageDataUrl({ maxChars: LOGO_MAX_CHARS, maxSide: 512, png: true });
                      if (url) set({ logoUrl: url });
                    } catch (e) {
                      ui.toast(errText(e), 'error');
                    }
                  }}
                />
                {draft.logoUrl ? <Btn small kind="ghost" label="অ্যাপের নিজের লোগো" onPress={() => set({ logoUrl: '' })} /> : null}
              </View>
            </Row>
          </Card>

          <Card>
            <H2>চালু / বন্ধ</H2>
            <Toggle label="গুগল বিজ্ঞাপন দেখাবে" hint="গেস্ট আর ফ্রি ইউজারদের ব্যানার, পুরো-স্ক্রিন বিজ্ঞাপন আর বিজ্ঞাপন দেখে আনলক। মেম্বাররা বিজ্ঞাপন দেখে না।" value={draft.adsEnabled} onChange={(v) => set({ adsEnabled: v })} />
            <Toggle label="নিচের বারে প্রিমিয়াম ট্যাব" hint="সব প্রিমিয়াম রেসিপি এক জায়গায়।" value={draft.showPremiumTab} onChange={(v) => set({ showPremiumTab: v })} />
            <Toggle label="সাজেস্ট করা ক্যাটাগরি দেখাবে" hint="হোমের ছোট ক্যাটাগরি সারি আর ভাসমান চিপ" value={draft.showCategoryBar} onChange={(v) => set({ showCategoryBar: v })} />
            <Toggle label="ডার্ক মোড চলবে" value={draft.darkModeAllowed} onChange={(v) => set({ darkModeAllowed: v })} />
          </Card>

          <Card>
            <H2>রেসিপি পড়ার সীমা</H2>
            <NumField label="লগইন ছাড়া (গেস্ট) কয়টা ফ্রি রেসিপি পড়তে পারবে" value={draft.guestFreeLimit} min={0} max={100} onChange={(n) => set({ guestFreeLimit: n })} hint="এর পরের রেসিপি খুললে লগইন করতে বলবে। লগইন করা ইউজার সব ফ্রি রেসিপি পড়তে পারে।" />
            <NumField label="ফ্রি ইউজার দিনে কয়টা প্রিমিয়াম রেসিপি বিজ্ঞাপন দেখে খুলতে পারবে" value={draft.adUnlocksPerDay} min={0} max={20} onChange={(n) => set({ adUnlocksPerDay: n })} hint="০ দিলে বিজ্ঞাপন দেখে আনলক বন্ধ থাকবে। দিন গোনা হয় বাংলাদেশ সময়ে।" />
          </Card>

          <Card>
            <H2>রেসিপি কোথা থেকে আসে</H2>
            <Field
              label="Blogger সাইটের ঠিকানা"
              value={draft.bloggerUrl}
              onChange={(v) => set({ bloggerUrl: v.trim() })}
              placeholder="https://ranna-shikhun.blogspot.com"
              hint="ফ্রি রেসিপি অ্যাপে এই Blogger সাইট থেকে আসে। https:// দিয়ে শুরু হতে হবে।"
              max={200}
            />
            <NumField
              label="কত দিন পরপর অ্যাপ প্রিমিয়াম রেসিপির তালিকা নতুন করে পড়বে"
              value={draft.catalogRefreshDays}
              min={1}
              max={30}
              onChange={(n) => set({ catalogRefreshDays: n })}
              hint="ক্যাটাগরি, টিপস, ব্লগ আর প্রিমিয়াম রেসিপির তালিকা। বেশি দিন দিলে ডাটাবেস কম পড়া হয়, তবে নতুন রেসিপি দেরিতে দেখাবে।"
            />
          </Card>

          <AdsCard ads={draft.ads} onChange={(ads) => set({ ads })} />

          <Card>
            <H2>রেসিপি পেজের লেখা</H2>
            <T size={13} weight="semibold" style={{ marginBottom: 6 }}>
              ফন্ট
            </T>
            <Chips options={['', ...RECIPE_FONT_KEYS].map((k) => ({ key: k, label: FONT_LABELS[k] || k }))} value={draft.recipeFont} onChange={(k) => set({ recipeFont: k })} />
            <T size={13} weight="semibold" style={{ marginTop: 14, marginBottom: 6 }}>
              লেখার আকার
            </T>
            <Chips options={['', ...RECIPE_FONT_SIZE_KEYS].map((k) => ({ key: k, label: k ? `${toBn(k)}%` : 'ওয়েবসাইটের মতো' }))} value={draft.recipeFontSize} onChange={(k) => set({ recipeFontSize: k })} />
          </Card>
        </Grid>

        <ColorsCard colors={draft.colors} onChange={(colors) => set({ colors })} />
        <HomeSectionsCard config={draft} onChange={(homeSections) => set({ homeSections })} />
        <BannersCard banners={draft.banners} onChange={(banners) => set({ banners })} />
        <NoticesCard notices={draft.notices} onChange={(notices) => set({ notices })} />

        <Grid min={wide ? 420 : 300}>
          <Card>
            <H2>মেইনটেন্যান্স মোড</H2>
            <Toggle label="অ্যাপ সাময়িক বন্ধ রাখুন" hint="চালু করলে অ্যাপে শুধু নিচের বার্তা দেখাবে, আর কিছু খুলবে না।" value={draft.maintenance.enabled} onChange={(v) => set({ maintenance: { ...draft.maintenance, enabled: v } })} />
            <View style={{ height: 10 }} />
            <Field label="বার্তা" value={draft.maintenance.message} onChange={(v) => set({ maintenance: { ...draft.maintenance, message: v.slice(0, 300) } })} multiline max={300} />
            {draft.maintenance.enabled ? <Note tone="warn" text="সেভ করলেই সবার অ্যাপ বন্ধ দেখাবে।" /> : null}
          </Card>
          <Card>
            <H2>আপডেটের অনুরোধ</H2>
            <NumField label="এই ভার্সন কোডের নিচে হলে আপডেট করতে বলবে (এড়ানো যাবে)" value={draft.appUpdate.latestVersionCode} onChange={(n) => set({ appUpdate: { ...draft.appUpdate, latestVersionCode: n } })} hint="০ = বন্ধ" />
            <NumField label="এই ভার্সন কোডের নিচে হলে আপডেট ছাড়া চলবে না" value={draft.appUpdate.minVersionCode} onChange={(n) => set({ appUpdate: { ...draft.appUpdate, minVersionCode: n } })} hint="০ = বন্ধ। সাবধানে দিন: পুরনো অ্যাপ সব বন্ধ হয়ে যাবে।" />
            <Field label="বার্তা" value={draft.appUpdate.message} onChange={(v) => set({ appUpdate: { ...draft.appUpdate, message: v.slice(0, 300) } })} multiline max={300} />
            <Field label="প্লে স্টোরের লিংক" value={draft.appUpdate.storeUrl} onChange={(v) => set({ appUpdate: { ...draft.appUpdate, storeUrl: v.trim().slice(0, 300) } })} placeholder="https://play.google.com/store/apps/details?id=com.rannashikhun.app" />
          </Card>
        </Grid>

        <Muted size={12}>সেটিংসের আকার: {kbText(size)} (সর্বোচ্চ প্রায় ৯৫০ KB)</Muted>
        <View style={{ marginTop: 16, alignItems: 'flex-end' }}>{saveBar}</View>
      </Page>
    </View>
  );
}

function ColorsCard({ colors, onChange }: { colors: AppColors; onChange: (c: AppColors) => void }) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  return (
    <Card style={{ marginBottom: 12 }}>
      <H2>রং</H2>
      <Row wrap style={{ marginBottom: 12 }}>
        {PALETTES.map((p) => (
          <Pressable key={p.name} onPress={() => { setTexts({}); onChange(p.colors); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 6 }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: p.colors.primary }} />
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: p.colors.accent }} />
            <T size={13}>{p.name}</T>
          </Pressable>
        ))}
      </Row>
      <Grid min={240} gap={10}>
        {(Object.keys(COLOR_LABELS) as (keyof AppColors)[]).map((k) => {
          const text = texts[k] ?? colors[k];
          return (
            <Row key={k} gap={10}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors[k], borderWidth: 1, borderColor: C.border }} />
              <Field
                style={{ flex: 1, marginBottom: 0 }}
                label={COLOR_LABELS[k]}
                value={text}
                onChange={(v) => {
                  const t = v.trim().toUpperCase();
                  setTexts((p) => ({ ...p, [k]: t }));
                  if (/^#[0-9A-F]{6}$/.test(t)) onChange({ ...colors, [k]: t });
                }}
                placeholder="#1B4D24"
              />
            </Row>
          );
        })}
      </Grid>
      <PreviewStrip colors={colors} />
    </Card>
  );
}

function PreviewStrip({ colors }: { colors: AppColors }) {
  return (
    <View style={{ marginTop: 6, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: C.border, maxWidth: 360 }}>
      <View style={{ backgroundColor: colors.primaryDark, height: 10 }} />
      <View style={{ backgroundColor: colors.primary, padding: 10 }}>
        <T size={14} weight="bold" color="#fff">
          রান্না শিখুন
        </T>
      </View>
      <View style={{ backgroundColor: colors.background, padding: 10, gap: 8 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#0001' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={14} weight="semibold" color={colors.text}>
              চিকেন বিরিয়ানি
            </T>
            <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8 }}>
              <T size={11} color="#fff">
                প্রিমিয়াম
              </T>
            </View>
          </Row>
          <T size={12} color={colors.text} style={{ opacity: 0.7 }}>
            নমুনা কার্ড
          </T>
        </View>
        <View style={{ backgroundColor: colors.primary, borderRadius: 10, padding: 8, alignItems: 'center' }}>
          <T size={13} weight="semibold" color="#fff">
            বাটন
          </T>
        </View>
      </View>
    </View>
  );
}

function HomeSectionsCard({ config, onChange }: { config: AppConfig; onChange: (s: AppConfig['homeSections']) => void }) {
  const list = config.homeSections;
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const patch = (i: number, p: Partial<(typeof list)[number]>) => onChange(list.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <Card style={{ marginBottom: 12 }}>
      <H2 right={<Btn small kind="ghost" label="আসল ক্রমে ফেরান" onPress={() => onChange(normalizeAppConfig({}).homeSections)} />}>হোম স্ক্রিনের অংশ (উপর থেকে নিচে)</H2>
      {list.map((sec, i) => (
        <View key={sec.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F2EF', flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row' }}>
            <IconBtn icon="arrow-up" onPress={() => move(i, -1)} disabled={i === 0} label="উপরে" />
            <IconBtn icon="arrow-down" onPress={() => move(i, 1)} disabled={i === list.length - 1} label="নিচে" />
          </View>
          <View style={{ flex: 1, minWidth: 180 }}>
            <Field style={{ marginBottom: 0 }} value={sec.title} onChange={(v) => patch(i, { title: v.slice(0, 60) })} />
            <Muted size={11}>{HOME_SECTION_LABELS[sec.key]}</Muted>
          </View>
          {sec.key !== 'banners' ? (
            <View style={{ width: 90 }}>
              <NumField label="কয়টা" value={sec.count} min={0} max={50} onChange={(n) => patch(i, { count: n })} />
            </View>
          ) : null}
          <Pressable onPress={() => patch(i, { show: !sec.show })}>
            <Badge label={sec.show ? 'দেখাবে' : 'লুকানো'} tone={sec.show ? 'green' : 'gray'} />
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

function BannersCard({ banners, onChange }: { banners: AppBanner[]; onChange: (b: AppBanner[]) => void }) {
  const ui = useUi();
  const patch = (i: number, p: Partial<AppBanner>) => onChange(banners.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= banners.length) return;
    const next = [...banners];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const linkHint: Partial<Record<AppLinkType, string>> = {
    recipe: 'রেসিপির আইডি (রেসিপি তালিকা থেকে কপি করুন)',
    category: 'ক্যাটাগরির নাম, ঠিক যেমন লেখা আছে',
    url: 'https:// দিয়ে শুরু হওয়া ঠিকানা',
  };
  return (
    <Card style={{ marginBottom: 12 }}>
      <H2
        right={
          <Btn
            small
            icon="plus"
            label="নতুন ব্যানার"
            disabled={banners.length >= MAX_BANNERS}
            onPress={() => onChange([...banners, { id: newId('bnr'), show: true, imageUrl: '', title: '', text: '', linkType: 'none', linkValue: '' }])}
          />
        }
      >
        হোমের ব্যানার স্লাইড ({toBn(banners.length)}/{toBn(MAX_BANNERS)})
      </H2>
      {banners.length === 0 ? <Muted>কোনো ব্যানার নেই।</Muted> : null}
      {banners.map((b, i) => (
        <View key={b.id} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <T weight="semibold">ব্যানার {toBn(i + 1)}</T>
            <Row gap={2}>
              <IconBtn icon="arrow-up" onPress={() => move(i, -1)} disabled={i === 0} />
              <IconBtn icon="arrow-down" onPress={() => move(i, 1)} disabled={i === banners.length - 1} />
              <Pressable onPress={() => patch(i, { show: !b.show })}>
                <Badge label={b.show ? 'দেখাবে' : 'লুকানো'} tone={b.show ? 'green' : 'gray'} />
              </Pressable>
              <IconBtn icon="trash-2" color={C.accent} onPress={() => onChange(banners.filter((_, k) => k !== i))} />
            </Row>
          </Row>
          <Row style={{ alignItems: 'flex-start' }} wrap>
            <Pressable
              onPress={async () => {
                try {
                  const url = await pickImageDataUrl({ maxChars: BANNER_IMAGE_MAX_CHARS, maxSide: 1200 });
                  if (url) patch(i, { imageUrl: url });
                } catch (e) {
                  ui.toast(errText(e), 'error');
                }
              }}
              style={{ width: 192, height: 108, borderRadius: 10, overflow: 'hidden', backgroundColor: '#EEF0EC', alignItems: 'center', justifyContent: 'center' }}
            >
              {b.imageUrl ? <Image source={{ uri: b.imageUrl }} style={{ width: '100%', height: '100%' }} /> : <Muted size={12}>ছবি দিতে চাপুন (১৬:৯)</Muted>}
            </Pressable>
            <View style={{ flex: 1, minWidth: 220 }}>
              <Field label="শিরোনাম" value={b.title} onChange={(v) => patch(i, { title: v.slice(0, 80) })} max={80} />
              <Field label="লেখা" value={b.text} onChange={(v) => patch(i, { text: v.slice(0, 160) })} max={160} />
              {b.imageUrl ? <Btn small kind="ghost" label="ছবি সরান" onPress={() => patch(i, { imageUrl: '' })} /> : null}
            </View>
          </Row>
          <T size={13} weight="semibold" style={{ marginTop: 8, marginBottom: 6 }}>
            চাপলে কোথায় যাবে
          </T>
          <Chips options={(Object.keys(LINK_LABELS) as AppLinkType[]).map((k) => ({ key: k, label: LINK_LABELS[k] }))} value={b.linkType} onChange={(k) => patch(i, { linkType: k, linkValue: '' })} />
          {linkHint[b.linkType] ? <Field style={{ marginTop: 10 }} label={linkHint[b.linkType]} value={b.linkValue} onChange={(v) => patch(i, { linkValue: v.slice(0, 300) })} /> : null}
        </View>
      ))}
    </Card>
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

const AD_ID_RE = /^ca-app-pub-\d{10,20}\/\d{6,12}$/;

function AdIdField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const bad = value.trim() !== '' && !AD_ID_RE.test(value.trim());
  return (
    <Field
      label={label}
      value={value}
      onChange={(v) => onChange(v.trim())}
      placeholder="ca-app-pub-0000000000000000/0000000000"
      hint={bad ? 'এই আইডি ঠিক নয়। AdMob-এ ad unit-এর আইডি ca-app-pub-…/… এভাবে থাকে। ভুল আইডি সেভ হবে না।' : hint}
      max={60}
    />
  );
}

function AdsCard({ ads, onChange }: { ads: AdSettings; onChange: (a: AdSettings) => void }) {
  const set = (p: Partial<AdSettings>) => onChange({ ...ads, ...p });
  const missing = !ads.useTestAds && !ads.bannerId && !ads.interstitialId && !ads.rewardedId && !ads.nativeId;
  return (
    <Card>
      <H2>বিজ্ঞাপন (Google AdMob)</H2>
      <Toggle
        label="শুধু Google-এর টেস্ট বিজ্ঞাপন"
        hint="চালু থাকলে নিচের আইডি থাকলেও টেস্ট বিজ্ঞাপন দেখাবে, যাতে চাপ দিলেও সমস্যা নেই। অ্যাপ Google Play-তে ওঠার পর বন্ধ করুন।"
        value={ads.useTestAds}
        onChange={(v) => set({ useTestAds: v })}
      />
      {missing ? <Note tone="warn" text="টেস্ট বিজ্ঞাপন বন্ধ, কিন্তু কোনো আসল আইডি দেওয়া নেই। আইডি না দেওয়া পর্যন্ত অ্যাপ টেস্ট বিজ্ঞাপনই দেখাবে।" /> : null}
      <AdIdField label="ব্যানার বিজ্ঞাপনের আইডি" value={ads.bannerId} onChange={(v) => set({ bannerId: v })} />
      <AdIdField label="পুরো পর্দার বিজ্ঞাপনের আইডি (Interstitial)" value={ads.interstitialId} onChange={(v) => set({ interstitialId: v })} />
      <AdIdField label="দেখে আনলক করার বিজ্ঞাপনের আইডি (Rewarded)" value={ads.rewardedId} onChange={(v) => set({ rewardedId: v })} />
      <AdIdField label="তালিকার ভেতরের বিজ্ঞাপনের আইডি (Native)" value={ads.nativeId} onChange={(v) => set({ nativeId: v })} />
      <NumField
        label="কয়টা রেসিপি কার্ড পরপর তালিকায় একটা বিজ্ঞাপন"
        value={ads.nativeEvery}
        min={0}
        max={50}
        onChange={(n) => set({ nativeEvery: n })}
        hint="০ দিলে তালিকায় বিজ্ঞাপন দেখাবে না।"
      />
      <NumField
        label="কয়টা রেসিপি খোলার পর একবার পুরো পর্দার বিজ্ঞাপন"
        value={ads.interstitialEvery}
        min={0}
        max={50}
        onChange={(n) => set({ interstitialEvery: n })}
        hint="০ দিলে পুরো পর্দার বিজ্ঞাপন দেখাবে না।"
      />
    </Card>
  );
}
