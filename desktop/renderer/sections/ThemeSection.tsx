import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Crown, ImagePlus, Lock, Trash2 } from 'lucide-react';
import {
  DEFAULT_SITE_THEME,
  isSiteThemeLoaded,
  saveSiteTheme,
  useSiteTheme,
  type SiteThemeColors,
} from '../../../src/utils/siteTheme';
import { fileToDataUrl } from '../imageTools';
import { Card, SaveBar, saveErrorText, type SaveState } from './ui';

const COLOR_FIELDS: { key: keyof SiteThemeColors; label: string; hint: string }[] = [
  { key: 'primary', label: 'মূল রং', hint: 'বাটন, লিংক, হেডার' },
  { key: 'primaryDark', label: 'গাঢ় মূল রং', hint: 'বাটনের উপর মাউস, ফুটার' },
  { key: 'accent', label: 'জোর দেওয়ার রং', hint: 'ব্যাজ, সতর্কতা, বিশেষ লেবেল' },
  { key: 'gold', label: 'প্রিমিয়াম রং', hint: 'প্রিমিয়াম চিহ্ন ও তারকা' },
  { key: 'softBg', label: 'হালকা পটভূমি', hint: 'পাতার হালকা অংশ' },
];

const PRESETS: { name: string; colors: SiteThemeColors }[] = [
  { name: 'আসল সবুজ', colors: DEFAULT_SITE_THEME.colors },
  { name: 'মেরুন', colors: { primary: '#7A1E2C', primaryDark: '#5C1621', accent: '#D9480F', gold: '#D4A017', softBg: '#FBF8F6' } },
  { name: 'গাঢ় নীল', colors: { primary: '#1E3A8A', primaryDark: '#172E6B', accent: '#DC2626', gold: '#D4A017', softBg: '#F7F9FC' } },
  { name: 'কমলা মশলা', colors: { primary: '#B45309', primaryDark: '#8A3F07', accent: '#B91C1C', gold: '#CA8A04', softBg: '#FFFBF5' } },
  { name: 'টিল', colors: { primary: '#0F766E', primaryDark: '#0B5953', accent: '#BE123C', gold: '#D4A017', softBg: '#F6FBFA' } },
  { name: 'বেগুনি', colors: { primary: '#5B21B6', primaryDark: '#46198C', accent: '#DB2777', gold: '#D4A017', softBg: '#FAF8FD' } },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const LOGO_MAX_CHARS = 150000;

export function ThemeSection() {
  const live = useSiteTheme();
  const [colors, setColors] = useState<SiteThemeColors>(live.colors);
  const [logoUrl, setLogoUrl] = useState(live.logoUrl);
  const [hexText, setHexText] = useState<Record<string, string>>({});
  const [state, setState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [logoMsg, setLogoMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  // Follow the live values until the user starts editing.
  useEffect(() => {
    if (touched.current) return;
    setColors(live.colors);
    setLogoUrl(live.logoUrl);
  }, [live.colors, live.logoUrl]);

  const dirty = useMemo(
    () => JSON.stringify(colors) !== JSON.stringify(live.colors) || logoUrl !== live.logoUrl,
    [colors, logoUrl, live.colors, live.logoUrl]
  );

  const setColor = (key: keyof SiteThemeColors, value: string) => {
    touched.current = true;
    setColors((c) => ({ ...c, [key]: value.toUpperCase() }));
    setState('idle');
  };

  const pickLogo = async (file?: File | null) => {
    if (!file) return;
    setLogoMsg(null);
    try {
      const url = await fileToDataUrl(file, { maxSide: 256, maxChars: LOGO_MAX_CHARS, kind: 'logo' });
      touched.current = true;
      setLogoUrl(url);
      setState('idle');
    } catch (e) {
      setLogoMsg(
        (e as Error).message === 'too-big'
          ? 'ছবিটা অনেক বড়। আরও ছোট বা সাদামাটা একটা লোগো দিন।'
          : 'এই ফাইলটা ছবি হিসেবে খোলা যায়নি। PNG বা JPG দিন।'
      );
    }
  };

  const save = async () => {
    if (!isSiteThemeLoaded()) {
      setError('সাইটের এখনকার সেটিং এখনো লোড হয়নি। একটু পরে আবার চেষ্টা করুন।');
      setState('error');
      return;
    }
    setState('saving');
    setError(null);
    try {
      await saveSiteTheme({ ...live, colors, logoUrl });
      touched.current = false;
      setState('saved');
    } catch (e) {
      setError(saveErrorText(e));
      setState('error');
    }
  };

  const reset = () => {
    touched.current = false;
    setColors(live.colors);
    setLogoUrl(live.logoUrl);
    setHexText({});
    setState('idle');
  };

  const previewVars = {
    '--rs-primary': colors.primary,
    '--rs-primary-dark': colors.primaryDark,
    '--rs-accent': colors.accent,
    '--rs-gold': colors.gold,
    '--rs-soft-bg': colors.softBg,
  } as CSSProperties;

  return (
    <div className="px-6 pt-6 max-w-[1400px]">
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-6 items-start">
        <div className="space-y-6">
          <Card title="তৈরি রঙের সেট" hint="একটা বেছে নিন, তারপর চাইলে নিচে আলাদা করে বদলান।">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {PRESETS.map((p) => {
                const selected = JSON.stringify(p.colors) === JSON.stringify(colors);
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      touched.current = true;
                      setColors(p.colors);
                      setHexText({});
                      setState('idle');
                    }}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left text-sm ${
                      selected ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <span className="flex -space-x-1.5">
                      {[p.colors.primary, p.colors.accent, p.colors.gold].map((c) => (
                        <span key={c} className="w-6 h-6 rounded-full border-2 border-white" style={{ background: c }} />
                      ))}
                    </span>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="রং আলাদা করে বদলান" hint="রঙের ঘরে চাপ দিন, বা কোড (#১২৩৪৫৬ ধরনের) লিখুন।">
            <div className="divide-y divide-gray-100">
              {COLOR_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center gap-4 py-3">
                  <input
                    type="color"
                    value={colors[f.key]}
                    onChange={(e) => {
                      setColor(f.key, e.target.value);
                      setHexText((h) => ({ ...h, [f.key]: '' }));
                    }}
                    className="w-11 h-11 rounded-lg border border-gray-200 cursor-pointer bg-white p-0.5"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{f.label}</p>
                    <p className="text-xs text-gray-500">{f.hint}</p>
                  </div>
                  <input
                    value={hexText[f.key] || colors[f.key]}
                    onChange={(e) => {
                      const v = e.target.value.trim();
                      setHexText((h) => ({ ...h, [f.key]: v }));
                      if (HEX_RE.test(v)) setColor(f.key, v);
                    }}
                    className="w-28 h-9 rounded-lg border border-gray-300 px-2 font-mono text-sm uppercase"
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card title="লোগো" hint="হেডারে নামের পাশে যে ছোট ছবি দেখা যায়। বর্গাকার, স্বচ্ছ পটভূমির PNG সবচেয়ে ভালো দেখায়।">
            <div className="flex items-center gap-5">
              <span className="w-20 h-20 rounded-2xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                <img
                  src={logoUrl || './logo-icon.png'}
                  alt=""
                  className="max-w-[72px] max-h-[72px] object-contain"
                />
              </span>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm hover:bg-gray-50"
                  >
                    <ImagePlus className="w-4 h-4" /> নতুন লোগো বাছুন
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        touched.current = true;
                        setLogoUrl('');
                        setState('idle');
                      }}
                      className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" /> আসল লোগোতে ফিরুন
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500">ছবি নিজে থেকেই ছোট করে নেওয়া হবে।</p>
                {logoMsg && <p className="text-xs text-red-600">{logoMsg}</p>}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  pickLogo(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </Card>
        </div>

        {/* Preview */}
        <div className="xl:sticky xl:top-6">
          <Card title="আগে দেখে নিন" hint="সেভ করার আগে সাইট এমন দেখাবে।">
            <div style={previewVars} className="rounded-xl overflow-hidden border border-gray-200 bg-[color:var(--rs-soft-bg)]">
              <div className="h-12 px-4 flex items-center gap-2 bg-white border-b border-gray-100">
                <img src={logoUrl || './logo-icon.png'} alt="" className="w-7 h-7 object-contain" />
                <span className="font-display-bn font-bold text-[color:var(--rs-primary)]">রান্না শিখুন</span>
                <span className="ml-auto text-xs text-gray-500">রেসিপি · টিপস · ব্লগ</span>
              </div>
              <div className="p-4 space-y-3">
                <div className="rounded-xl bg-[color:var(--rs-primary)] p-4 text-white">
                  <p className="font-display-bn font-bold">আজকের বিশেষ রেসিপি</p>
                  <p className="text-xs text-white/80 mt-0.5">ঘরে বসেই সহজ রান্না শিখুন</p>
                  <span className="mt-3 inline-block px-3 py-1.5 rounded-lg bg-white text-[color:var(--rs-primary)] text-xs font-semibold">
                    রেসিপি দেখুন
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {['ভুনা খিচুড়ি', 'চিকেন রোস্ট'].map((t, i) => (
                    <div key={t} className="rounded-xl bg-white border border-gray-100 overflow-hidden">
                      <div className="relative h-16 bg-gray-200">
                        {i === 1 ? (
                          <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[color:var(--rs-gold)] text-white text-[10px] font-bold">
                            <Crown className="w-3 h-3" /> প্রিমিয়াম
                          </span>
                        ) : (
                          <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[color:var(--rs-accent)] text-white text-[10px] font-bold">
                            নতুন
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-xs font-semibold text-gray-800">{t}</p>
                        <p className="text-[10px] text-[color:var(--rs-primary)] mt-0.5 inline-flex items-center gap-1">
                          {i === 1 && <Lock className="w-2.5 h-2.5" />} বিস্তারিত দেখুন
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="w-full h-9 rounded-lg bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs font-semibold"
                >
                  প্রিমিয়াম নিন
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <SaveBar dirty={dirty} state={state} error={error} onSave={save} onReset={reset} />
    </div>
  );
}
