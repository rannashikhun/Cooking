import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, BookOpen, Crown, Heart, Home, ImagePlus, Plus, Smartphone, Trash2, User } from 'lucide-react';
import { FONT_SIZE_OPTIONS, RECIPE_FONT_OPTIONS } from '../../../src/data/seedData';
import {
  BANNER_IMAGE_MAX_CHARS,
  DEFAULT_APP_CONFIG,
  DOC_SOFT_LIMIT,
  HOME_SECTION_LABELS,
  LINK_LABELS,
  LOGO_MAX_CHARS,
  MAX_BANNERS,
  MAX_NOTICES,
  appConfigSize,
  saveAppConfig,
  subscribeAppConfig,
  type AppBanner,
  type AppColors,
  type AppConfig,
  type AppConfigLoad,
  type AppLinkType,
  type AppNotice,
  type NoticeTone,
} from '../appConfig';
import { fileToDataUrl } from '../imageTools';
import { toBn } from '../bridge';
import { Card, SaveBar, TextField, Toggle, saveErrorText, type SaveState } from './ui';

const COLOR_FIELDS: { key: keyof AppColors; label: string; hint: string }[] = [
  { key: 'primary', label: 'মূল রং', hint: 'বোতাম, উপরের বার, বাছাই করা ট্যাব' },
  { key: 'primaryDark', label: 'গাঢ় মূল রং', hint: 'স্ট্যাটাস বার ও চাপা বোতাম' },
  { key: 'accent', label: 'নজর কাড়ার রং', hint: 'অফার, ব্যাজ, প্রিমিয়াম চিহ্ন' },
  { key: 'background', label: 'পেছনের রং', hint: 'পুরো স্ক্রিনের পেছন' },
  { key: 'surface', label: 'কার্ডের রং', hint: 'রেসিপি কার্ড ও বক্স' },
  { key: 'text', label: 'লেখার রং', hint: 'সাধারণ লেখা' },
];

const TONES: { value: NoticeTone; label: string; cls: string }[] = [
  { value: 'info', label: 'সাধারণ খবর', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  { value: 'offer', label: 'অফার', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  { value: 'warning', label: 'জরুরি', cls: 'bg-red-50 text-red-900 border-red-200' },
];

const FONT_GROUPS = Array.from(new Set(RECIPE_FONT_OPTIONS.map((o) => o.categoryLabel))).map((label) => ({
  label,
  options: RECIPE_FONT_OPTIONS.filter((o) => o.categoryLabel === label),
}));
const SIZE_STEPS: string[] = FONT_SIZE_OPTIONS.map((o) => o.key);
const PREVIEW_CATEGORIES = ['ভাত', 'মাছ', 'মাংস', 'নাস্তা', 'মিষ্টি'];

const newId = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const move = <T,>(list: T[], i: number, dir: -1 | 1): T[] => {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

const selectCls = 'mt-1 w-full h-[38px] rounded-lg border border-gray-300 px-2 text-sm bg-white';
const iconBtn = 'w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30';

export function AppCustomizeSection() {
  const [load, setLoad] = useState<AppConfigLoad>({ kind: 'loading' });
  const [draft, setDraft] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [state, setState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [imgMsg, setImgMsg] = useState<string | null>(null);
  const touched = useRef(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const bannerTarget = useRef<string | null>(null);

  useEffect(() => subscribeAppConfig(setLoad), []);
  const live = load.kind === 'ready' ? load.config : DEFAULT_APP_CONFIG;
  useEffect(() => {
    if (load.kind === 'ready' && !touched.current) setDraft(load.config);
  }, [load]);

  const dirty = useMemo(
    () => load.kind === 'ready' && (!load.exists || JSON.stringify(draft) !== JSON.stringify(live)),
    [draft, live, load]
  );
  const size = useMemo(() => appConfigSize(draft), [draft]);

  const edit = (fn: (d: AppConfig) => AppConfig) => {
    touched.current = true;
    setState('idle');
    setDraft(fn);
  };
  const setBanner = (id: string, patch: Partial<AppBanner>) =>
    edit((d) => ({ ...d, banners: d.banners.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const setNotice = (id: string, patch: Partial<AppNotice>) =>
    edit((d) => ({ ...d, notices: d.notices.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));

  const pickImage = async (file: File | null | undefined, kind: 'logo' | 'banner') => {
    if (!file) return;
    setImgMsg(null);
    try {
      if (kind === 'logo') {
        const url = await fileToDataUrl(file, { maxSide: 512, maxChars: LOGO_MAX_CHARS, kind: 'logo' });
        edit((d) => ({ ...d, logoUrl: url }));
      } else if (bannerTarget.current) {
        const url = await fileToDataUrl(file, { maxSide: 1280, maxChars: BANNER_IMAGE_MAX_CHARS, kind: 'photo' });
        setBanner(bannerTarget.current, { imageUrl: url });
      }
    } catch (e) {
      setImgMsg(
        (e as Error).message === 'too-big'
          ? 'ছবিটা অনেক বড়। অন্য একটা ছবি দিন।'
          : 'এই ফাইলটা ছবি হিসেবে খোলা যায়নি। JPG বা PNG দিন।'
      );
    }
  };

  const save = async () => {
    if (load.kind !== 'ready') return;
    if (size > DOC_SOFT_LIMIT) {
      setError('ছবিগুলো মিলিয়ে অনেক বড় হয়ে গেছে। একটা ব্যানার কমান বা ছোট ছবি দিন।');
      setState('error');
      return;
    }
    const badUrl = draft.banners.find((b) => b.linkType === 'url' && b.linkValue && !/^https:\/\//i.test(b.linkValue.trim()));
    if (badUrl) {
      setError('ব্যানারের ওয়েব ঠিকানা https:// দিয়ে শুরু হতে হবে।');
      setState('error');
      return;
    }
    setState('saving');
    setError(null);
    try {
      await saveAppConfig({ ...draft, appName: draft.appName.trim() || DEFAULT_APP_CONFIG.appName });
      touched.current = false;
      setState('saved');
    } catch (e) {
      setError(saveErrorText(e));
      setState('error');
    }
  };

  const reset = () => {
    touched.current = false;
    setDraft(live);
    setState('idle');
  };

  if (load.kind === 'loading') {
    return <p className="px-6 py-6 text-sm text-gray-500">লোড হচ্ছে…</p>;
  }
  if (load.kind === 'blocked' || load.kind === 'error') {
    return (
      <div className="px-6 py-6 max-w-[900px]">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 leading-relaxed">
          {load.kind === 'blocked'
            ? 'অ্যাপের সেটিং রাখার জায়গাটা এখনো চালু হয়নি। Firebase-এর ডেটাবেসের নিয়মে (Firestore Rules) একটা ছোট অংশ যোগ করতে হবে। যোগ করার পর এই পাতা নিজে থেকেই কাজ করবে।'
            : 'অ্যাপের সেটিং আনা যায়নি। ইন্টারনেট দেখে আবার খুলুন।'}
        </div>
      </div>
    );
  }

  const c = draft.colors;
  const visibleNotice = draft.notices.find((n) => n.show && (n.title || n.text));
  const visibleBanner = draft.banners.find((b) => b.show);

  return (
    <div className="px-6 pt-6 max-w-[1400px]">
      <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0], 'logo'); e.target.value = ''; }} />
      <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0], 'banner'); e.target.value = ''; }} />

      <div className="mb-5 rounded-2xl border border-[color:var(--rs-primary)]/20 bg-[color:var(--rs-primary)]/5 px-5 py-3 text-sm text-gray-700 flex items-center gap-3">
        <Smartphone className="w-5 h-5 text-[color:var(--rs-primary)] shrink-0" />
        এখানকার সেটিং রান্না শিখুন অ্যান্ড্রয়েড অ্যাপ পড়বে। অ্যাপ তৈরি হলে সেভ করার সাথে সাথে অ্যাপে বদল দেখা যাবে। ওয়েবসাইটে এর কোনো প্রভাব নেই।
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          <Card title="অ্যাপের নাম ও লোগো">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <TextField label="অ্যাপের নাম" value={draft.appName} max={40} onChange={(v) => edit((d) => ({ ...d, appName: v }))} />
              <TextField label="ছোট পরিচিতি লাইন" value={draft.tagline} max={120} onChange={(v) => edit((d) => ({ ...d, tagline: v }))} />
            </div>
            <div className="mt-4 flex items-center gap-4">
              <span className="w-16 h-16 rounded-2xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center text-[11px] text-gray-400">
                {draft.logoUrl ? <img src={draft.logoUrl} alt="" className="w-full h-full object-contain" /> : 'লোগো নেই'}
              </span>
              <button type="button" onClick={() => logoRef.current?.click()} className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm hover:bg-gray-50">
                <ImagePlus className="w-4 h-4" /> লোগো বাছুন
              </button>
              {draft.logoUrl && (
                <button type="button" onClick={() => edit((d) => ({ ...d, logoUrl: '' }))} className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 className="w-4 h-4" /> সরান
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-500">লোগো না দিলে অ্যাপ নিজের ভেতরের লোগো দেখাবে। চারকোনা, স্বচ্ছ পেছনের PNG সবচেয়ে ভালো।</p>
            {imgMsg && <p className="mt-2 text-sm text-red-600">{imgMsg}</p>}
          </Card>

          <Card title="অ্যাপের রং">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 divide-y lg:divide-y-0 divide-gray-100">
              {COLOR_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center gap-3 py-2.5">
                  <input
                    type="color"
                    value={c[f.key]}
                    onChange={(e) => edit((d) => ({ ...d, colors: { ...d.colors, [f.key]: e.target.value.toUpperCase() } }))}
                    className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer bg-white p-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800">{f.label}</p>
                    <p className="text-xs text-gray-500 truncate">{f.hint}</p>
                  </div>
                  <span className="text-xs font-mono text-gray-500">{c[f.key]}</span>
                </div>
              ))}
            </div>
            <div className="mt-2 border-t border-gray-100">
              <Toggle
                label="ডার্ক মোড চালু রাখা যাবে"
                hint="বন্ধ করলে অ্যাপ সবসময় আলো রঙে চলবে"
                checked={draft.darkModeAllowed}
                onChange={(v) => edit((d) => ({ ...d, darkModeAllowed: v }))}
              />
            </div>
            <button type="button" onClick={() => edit((d) => ({ ...d, colors: { ...DEFAULT_APP_CONFIG.colors } }))} className="mt-2 text-sm text-[color:var(--rs-primary)] hover:underline">
              শুরুর রঙে ফেরত যান
            </button>
          </Card>

          <Card title="হোম স্ক্রিনের অংশগুলো" hint="কোনটা দেখাবে, নাম কী হবে, কয়টা জিনিস থাকবে, আর কোনটা আগে। তীর চেপে ক্রম বদলান।">
            <ol className="space-y-2">
              {draft.homeSections.map((s, i) => (
                <li key={s.key} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 rounded-xl border ${s.show ? 'border-gray-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50'}`}>
                  <span className="w-6 h-6 rounded-full bg-gray-100 text-xs font-bold flex items-center justify-center">{toBn(i + 1)}</span>
                  <span className="w-28 text-xs text-gray-500">{HOME_SECTION_LABELS[s.key]}</span>
                  <input
                    value={s.title}
                    maxLength={60}
                    onChange={(e) => edit((d) => ({ ...d, homeSections: d.homeSections.map((x) => (x.key === s.key ? { ...x, title: e.target.value } : x)) }))}
                    className="flex-1 min-w-[160px] h-9 rounded-lg border border-gray-300 px-3 text-sm"
                  />
                  {s.key !== 'banners' && (
                    <select
                      value={s.count}
                      onChange={(e) => edit((d) => ({ ...d, homeSections: d.homeSections.map((x) => (x.key === s.key ? { ...x, count: Number(e.target.value) } : x)) }))}
                      className="h-9 rounded-lg border border-gray-300 px-2 text-sm bg-white"
                      title="কয়টা দেখাবে"
                    >
                      {[3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => (
                        <option key={n} value={n}>{toBn(n)}টি</option>
                      ))}
                    </select>
                  )}
                  <button type="button" className={iconBtn} disabled={i === 0} onClick={() => edit((d) => ({ ...d, homeSections: move(d.homeSections, i, -1) }))} title="উপরে">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={iconBtn} disabled={i === draft.homeSections.length - 1} onClick={() => edit((d) => ({ ...d, homeSections: move(d.homeSections, i, 1) }))} title="নিচে">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <Toggle label="" checked={s.show} onChange={(v) => edit((d) => ({ ...d, homeSections: d.homeSections.map((x) => (x.key === s.key ? { ...x, show: v } : x)) }))} />
                </li>
              ))}
            </ol>
          </Card>

          <Card title="ব্যানার" hint={`হোম স্ক্রিনের উপরে স্লাইড হয়ে চলা ছবি, সর্বোচ্চ ${toBn(MAX_BANNERS)}টি। চাপলে কোথায় যাবে তা-ও ঠিক করা যায়।`}>
            <div className="space-y-4">
              {draft.banners.length === 0 && <p className="text-sm text-gray-500">এখনো কোনো ব্যানার নেই।</p>}
              {draft.banners.map((b, i) => (
                <div key={b.id} className={`rounded-xl border p-4 ${b.show ? 'border-gray-200' : 'border-dashed border-gray-200 opacity-70'}`}>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 text-sm font-semibold text-gray-800">ব্যানার {toBn(i + 1)}</p>
                    <button type="button" className={iconBtn} disabled={i === 0} onClick={() => edit((d) => ({ ...d, banners: move(d.banners, i, -1) }))} title="আগে">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={iconBtn} disabled={i === draft.banners.length - 1} onClick={() => edit((d) => ({ ...d, banners: move(d.banners, i, 1) }))} title="পরে">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => edit((d) => ({ ...d, banners: d.banners.filter((x) => x.id !== b.id) }))} title="মুছুন">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <Toggle label="" checked={b.show} onChange={(v) => setBanner(b.id, { show: v })} />
                  </div>
                  <div className="mt-3 grid grid-cols-1 lg:grid-cols-[180px_1fr] gap-4">
                    <div>
                      <span className="block w-full aspect-[16/9] rounded-lg border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center text-xs text-gray-400">
                        {b.imageUrl ? <img src={b.imageUrl} alt="" className="w-full h-full object-cover" /> : 'ছবি নেই'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          bannerTarget.current = b.id;
                          bannerRef.current?.click();
                        }}
                        className="mt-2 w-full inline-flex items-center justify-center gap-2 h-8 rounded-lg border border-gray-300 text-xs hover:bg-gray-50"
                      >
                        <ImagePlus className="w-3.5 h-3.5" /> ছবি বাছুন
                      </button>
                    </div>
                    <div className="space-y-3">
                      <TextField label="শিরোনাম" value={b.title} max={80} onChange={(v) => setBanner(b.id, { title: v })} />
                      <TextField label="ছোট লেখা" value={b.text} max={160} onChange={(v) => setBanner(b.id, { text: v })} />
                      <div className="grid grid-cols-1 lg:grid-cols-[180px_1fr] gap-3">
                        <label className="block">
                          <span className="text-sm font-medium text-gray-700">চাপলে যাবে</span>
                          <select value={b.linkType} onChange={(e) => setBanner(b.id, { linkType: e.target.value as AppLinkType, linkValue: '' })} className={selectCls}>
                            {(Object.keys(LINK_LABELS) as AppLinkType[]).map((k) => (
                              <option key={k} value={k}>{LINK_LABELS[k]}</option>
                            ))}
                          </select>
                        </label>
                        {(b.linkType === 'recipe' || b.linkType === 'category' || b.linkType === 'url') && (
                          <TextField
                            label={b.linkType === 'recipe' ? 'রেসিপির আইডি' : b.linkType === 'category' ? 'ক্যাটাগরির নাম' : 'ঠিকানা (https://…)'}
                            value={b.linkValue}
                            max={300}
                            onChange={(v) => setBanner(b.id, { linkValue: v })}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {draft.banners.length < MAX_BANNERS && (
                <button
                  type="button"
                  onClick={() =>
                    edit((d) => ({
                      ...d,
                      banners: [...d.banners, { id: newId('bnr'), show: true, imageUrl: '', title: '', text: '', linkType: 'none', linkValue: '' }],
                    }))
                  }
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm hover:bg-gray-50"
                >
                  <Plus className="w-4 h-4" /> ব্যানার যোগ করুন
                </button>
              )}
            </div>
          </Card>

          <Card title="নোটিশ" hint={`হোম স্ক্রিনের উপরে ছোট খবর বা অফারের লেখা, সর্বোচ্চ ${toBn(MAX_NOTICES)}টি।`}>
            <div className="space-y-4">
              {draft.notices.length === 0 && <p className="text-sm text-gray-500">এখনো কোনো নোটিশ নেই।</p>}
              {draft.notices.map((n, i) => (
                <div key={n.id} className={`rounded-xl border p-4 ${n.show ? 'border-gray-200' : 'border-dashed border-gray-200 opacity-70'}`}>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 text-sm font-semibold text-gray-800">নোটিশ {toBn(i + 1)}</p>
                    <select value={n.tone} onChange={(e) => setNotice(n.id, { tone: e.target.value as NoticeTone })} className="h-8 rounded-lg border border-gray-300 px-2 text-xs bg-white">
                      {TONES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                    <button type="button" className={`${iconBtn} text-red-600 hover:bg-red-50`} onClick={() => edit((d) => ({ ...d, notices: d.notices.filter((x) => x.id !== n.id) }))} title="মুছুন">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <Toggle label="" checked={n.show} onChange={(v) => setNotice(n.id, { show: v })} />
                  </div>
                  <div className="mt-3 space-y-3">
                    <TextField label="শিরোনাম" value={n.title} max={80} onChange={(v) => setNotice(n.id, { title: v })} />
                    <TextField label="লেখা" value={n.text} max={300} multiline onChange={(v) => setNotice(n.id, { text: v })} />
                  </div>
                </div>
              ))}
              {draft.notices.length < MAX_NOTICES && (
                <button
                  type="button"
                  onClick={() => edit((d) => ({ ...d, notices: [...d.notices, { id: newId('ntc'), show: true, title: '', text: '', tone: 'info' }] }))}
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm hover:bg-gray-50"
                >
                  <Plus className="w-4 h-4" /> নোটিশ যোগ করুন
                </button>
              )}
            </div>
          </Card>

          <Card title="রেসিপির লেখা ও নিচের মেনু" hint="অ্যাপে রেসিপির পাতার ফন্ট ও লেখার মাপ, আর নিচের মেনুতে কী দেখাবে।">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">রেসিপির পাতার ফন্ট</span>
                <select value={draft.recipeFont} onChange={(e) => edit((d) => ({ ...d, recipeFont: e.target.value }))} className={selectCls}>
                  <option value="">ওয়েবসাইটের মোবাইল ফন্টই থাকুক</option>
                  {FONT_GROUPS.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.options.map((o) => (
                        <option key={o.key} value={o.key}>{o.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="mt-1 block text-xs text-gray-500">রেসিপির নাম, উপকরণ, ধাপ আর টিপসে এই ফন্ট বসবে।</span>
              </label>
              <div>
                <span className="text-sm font-medium text-gray-700">রেসিপির লেখার মাপ</span>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={SIZE_STEPS.length - 1}
                    step={1}
                    disabled={!draft.recipeFontSize}
                    value={Math.max(0, SIZE_STEPS.indexOf(draft.recipeFontSize || '100'))}
                    onChange={(e) => edit((d) => ({ ...d, recipeFontSize: SIZE_STEPS[Number(e.target.value)] }))}
                    className="flex-1 accent-[color:var(--rs-primary)] disabled:opacity-40"
                  />
                  <span className="w-14 text-right text-sm font-semibold text-gray-800">
                    {draft.recipeFontSize ? `${toBn(Number(draft.recipeFontSize))}%` : '—'}
                  </span>
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    checked={!draft.recipeFontSize}
                    onChange={(e) => edit((d) => ({ ...d, recipeFontSize: e.target.checked ? '' : '100' }))}
                  />
                  ওয়েবসাইটের মোবাইল মাপই থাকুক
                </label>
              </div>
            </div>
            <div
              className={`mt-4 rounded-xl border border-gray-200 bg-[#FFFDF7] px-4 py-3 text-gray-800 ${draft.recipeFont ? `rf-m-${draft.recipeFont}` : 'rf-m-noto-serif'}`}
              style={{
                fontFamily: 'var(--recipe-font-family)',
                fontStyle: 'var(--recipe-font-style)' as any,
                fontSize: `${(Number(draft.recipeFontSize) || 100) * 0.15}px`,
                lineHeight: 1.6,
              }}
            >
              <p style={{ fontWeight: 'var(--recipe-heading-weight)' as any, fontSize: '1.2em' }}>সরষে ইলিশ</p>
              <p>ইলিশ মাছ ধুয়ে লবণ-হলুদ মাখিয়ে ১০ মিনিট রেখে দিন। সরষে বেটে কাঁচা মরিচ দিয়ে মিশিয়ে নিন।</p>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {draft.recipeFont ? 'উপরে ফন্ট ও মাপ যেমন দেখাবে তার নমুনা।' : 'ওয়েবসাইটের ফন্ট সাইটের সেটিং থেকে আসবে; নমুনায় নোটো শেরিফ দেখানো হচ্ছে।'}
            </p>
            <div className="mt-3 border-t border-gray-100">
              <Toggle
                label="নিচের মেনুতে মেম্বারশিপ দেখাবে"
                hint={draft.purchasesEnabled ? 'বন্ধ করলে মেম্বারশিপ ট্যাব আর প্ল্যানের লিংকগুলো অ্যাপে দেখাবে না' : 'গুগল প্লে মেম্বারশিপ বন্ধ থাকায় এখন মেম্বারশিপ ট্যাব এমনিতেই দেখাবে না'}
                checked={draft.showMembershipTab}
                onChange={(v) => edit((d) => ({ ...d, showMembershipTab: v }))}
              />
              <Toggle
                label="সাজেস্ট করা ক্যাটাগরি দেখাবে"
                hint="হোমে মেনুর ঠিক উপরের ছোট ক্যাটাগরির সারি, আর রেসিপি ও ক্যাটাগরি পাতায় ভেসে থাকা ছোট ক্যাটাগরি বোতাম। বন্ধ করলে দুটোই লুকাবে।"
                checked={draft.showCategoryBar}
                onChange={(v) => edit((d) => ({ ...d, showCategoryBar: v }))}
              />
            </div>
          </Card>

          <Card title="মেম্বারশিপ ও বিজ্ঞাপন" hint="অ্যাপে মেম্বারশিপ কেনা হয় শুধু গুগল প্লে দিয়ে। অ্যাপে হাতে টাকা পাঠানোর কোনো ব্যবস্থা নেই।">
            <Toggle
              label="অ্যাপে গুগল প্লে মেম্বারশিপ চালু"
              hint="চালু থাকলে অ্যাপে মেম্বারশিপের পাতা, প্ল্যান, গুগল প্লে দিয়ে কেনার বোতাম, মেম্বারশিপ ট্যাব আর প্ল্যানের লিংক দেখাবে। বন্ধ থাকলে এগুলোর কিছুই দেখাবে না। ওয়েবসাইটে কেনা আগের মতোই চলবে।"
              checked={draft.purchasesEnabled}
              onChange={(v) => edit((d) => ({ ...d, purchasesEnabled: v }))}
            />
            <div className="mt-2">
              <Toggle
                label="অ্যাপে গুগল বিজ্ঞাপন চালু"
                hint="চালু থাকলে অতিথি আর ফ্রি সদস্যরা অ্যাপে গুগলের বিজ্ঞাপন দেখবেন: ব্যানার, পুরো পর্দার বিজ্ঞাপন, আর বিজ্ঞাপন দেখে প্রিমিয়াম রেসিপি খোলা। বন্ধ করলে কোনো বিজ্ঞাপন দেখাবে না।"
                checked={draft.adsEnabled}
                onChange={(v) => edit((d) => ({ ...d, adsEnabled: v }))}
              />
            </div>
          </Card>

          <Card title="রক্ষণাবেক্ষণ ও আপডেট" hint="জরুরি কাজের সময় অ্যাপ সাময়িক বন্ধ রাখা, আর পুরনো অ্যাপ ব্যবহারকারীদের আপডেট করতে বলা।">
            <Toggle
              label="অ্যাপ সাময়িক বন্ধ রাখুন"
              hint="চালু করলে অ্যাপ খুললে শুধু নিচের লেখাটা দেখাবে"
              checked={draft.maintenance.enabled}
              onChange={(v) => edit((d) => ({ ...d, maintenance: { ...d.maintenance, enabled: v } }))}
            />
            <div className="mt-2">
              <TextField label="বন্ধ থাকার সময়ের লেখা" value={draft.maintenance.message} max={300} onChange={(v) => edit((d) => ({ ...d, maintenance: { ...d.maintenance, message: v } }))} />
            </div>
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">সর্বনিম্ন চলবে এমন সংস্করণ নম্বর</span>
                <input
                  type="number"
                  min={0}
                  value={draft.appUpdate.minVersionCode}
                  onChange={(e) => edit((d) => ({ ...d, appUpdate: { ...d.appUpdate, minVersionCode: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                  className="mt-1 w-full h-[38px] rounded-lg border border-gray-300 px-3 text-sm"
                />
                <span className="mt-1 block text-xs text-gray-500">এর চেয়ে পুরনো অ্যাপকে আপডেট না করে চালাতে দেবে না। ০ মানে বন্ধ।</span>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">সবশেষ সংস্করণ নম্বর</span>
                <input
                  type="number"
                  min={0}
                  value={draft.appUpdate.latestVersionCode}
                  onChange={(e) => edit((d) => ({ ...d, appUpdate: { ...d.appUpdate, latestVersionCode: Math.max(0, Math.round(Number(e.target.value) || 0)) } }))}
                  className="mt-1 w-full h-[38px] rounded-lg border border-gray-300 px-3 text-sm"
                />
                <span className="mt-1 block text-xs text-gray-500">এর চেয়ে পুরনো হলে আপডেটের অনুরোধ দেখাবে, তবে বাধ্য করবে না।</span>
              </label>
            </div>
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <TextField label="আপডেটের লেখা" value={draft.appUpdate.message} max={300} onChange={(v) => edit((d) => ({ ...d, appUpdate: { ...d.appUpdate, message: v } }))} />
              <TextField label="আপডেটের ঠিকানা (প্লে স্টোর)" value={draft.appUpdate.storeUrl} max={300} placeholder="https://play.google.com/…" onChange={(v) => edit((d) => ({ ...d, appUpdate: { ...d.appUpdate, storeUrl: v } }))} />
            </div>
          </Card>
        </div>

        {/* Phone preview */}
        <div className="xl:sticky xl:top-4">
          <p className="mb-2 text-sm font-medium text-gray-700">মোটামুটি দেখতে যেমন হবে</p>
          <div className="mx-auto w-[300px] rounded-[36px] border-[10px] border-gray-900 overflow-hidden shadow-lg" style={{ background: c.background }}>
            <div className="h-6" style={{ background: c.primaryDark }} />
            <div className="px-4 py-3 flex items-center gap-2" style={{ background: c.primary }}>
              <span className="w-8 h-8 rounded-lg bg-white overflow-hidden flex items-center justify-center">
                <img src={draft.logoUrl || './logo-icon.png'} alt="" className="w-full h-full object-contain" />
              </span>
              <div className="min-w-0">
                <p className="text-white font-bold text-sm truncate">{draft.appName || 'রান্না শিখুন'}</p>
                <p className="text-white/70 text-[10px] truncate">{draft.tagline}</p>
              </div>
            </div>
            <div className="h-[380px] overflow-hidden px-3 py-3 space-y-3">
              {draft.maintenance.enabled ? (
                <div className="h-full flex items-center justify-center text-center text-sm px-4" style={{ color: c.text }}>
                  {draft.maintenance.message}
                </div>
              ) : (
                <>
                  {visibleNotice && (
                    <div className={`rounded-xl border px-3 py-2 text-[11px] ${TONES.find((t) => t.value === visibleNotice.tone)?.cls}`}>
                      <p className="font-semibold flex items-center gap-1"><Bell className="w-3 h-3" /> {visibleNotice.title}</p>
                      {visibleNotice.text && <p className="mt-0.5 line-clamp-2">{visibleNotice.text}</p>}
                    </div>
                  )}
                  {draft.homeSections.filter((s) => s.show).map((s) =>
                    s.key === 'banners' ? (
                      visibleBanner ? (
                        <div key={s.key} className="relative rounded-xl overflow-hidden aspect-[16/9]" style={{ background: c.primary }}>
                          {visibleBanner.imageUrl && <img src={visibleBanner.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                          <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/60 to-transparent">
                            <p className="text-white text-xs font-bold truncate">{visibleBanner.title}</p>
                            <p className="text-white/80 text-[10px] truncate">{visibleBanner.text}</p>
                          </div>
                        </div>
                      ) : null
                    ) : (
                      <div key={s.key}>
                        <p className="text-xs font-bold mb-1.5" style={{ color: c.text }}>{s.title}</p>
                        <div className="flex gap-2">
                          {[0, 1, 2].map((k) => (
                            <div key={k} className="flex-1 rounded-lg h-14 border border-black/5" style={{ background: c.surface }}>
                              {s.key === 'premium' && k === 0 && (
                                <span className="m-1 inline-block text-[8px] px-1 rounded text-white" style={{ background: c.accent }}>প্রিমিয়াম</span>
                              )}
                              {s.key === 'free' && k === 0 && (
                                <span className="m-1 inline-block text-[8px] px-1 rounded text-white" style={{ background: c.primary }}>ফ্রি</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
            {!draft.maintenance.enabled && (
              <div className="border-t border-black/10" style={{ background: c.surface }}>
                {draft.showCategoryBar && (
                  <div className="flex gap-1.5 px-2 py-1.5 overflow-hidden border-b border-black/5">
                    {PREVIEW_CATEGORIES.map((name, i) => (
                      <span
                        key={name}
                        className="shrink-0 text-[9px] px-2 py-0.5 rounded-full border"
                        style={i === 0 ? { background: c.primary, color: '#fff', borderColor: c.primary } : { color: c.text, borderColor: 'rgba(0,0,0,0.1)' }}
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex justify-around px-1 py-1.5">
                  {[
                    { label: 'হোম', Icon: Home, show: true },
                    { label: 'রেসিপি', Icon: BookOpen, show: true },
                    { label: 'মেম্বারশিপ', Icon: Crown, show: draft.showMembershipTab && draft.purchasesEnabled },
                    { label: 'প্রিয়', Icon: Heart, show: true },
                    { label: 'প্রোফাইল', Icon: User, show: true },
                  ]
                    .filter((t) => t.show)
                    .map(({ label, Icon }, i) => (
                      <span key={label} className="flex flex-col items-center gap-0.5 text-[8px]" style={{ color: i === 0 ? c.primary : c.text, opacity: i === 0 ? 1 : 0.6 }}>
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-gray-500 text-center">
            আকার: {toBn(Math.round(size / 1024))} KB / {toBn(Math.round(DOC_SOFT_LIMIT / 1024))} KB
          </p>
        </div>
      </div>

      <SaveBar dirty={dirty} state={state} error={error} onSave={save} onReset={reset} saveLabel="অ্যাপের জন্য সেভ করুন" savedText="সেভ হয়েছে, অ্যাপ পরের বার খুললেই পাবে।" />
    </div>
  );
}
