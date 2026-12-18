import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import {
  isSiteThemeLoaded,
  saveSiteTheme,
  useSiteTheme,
  type BannerLinkTarget,
  type SiteThemeConfig,
} from '../../../src/utils/siteTheme';
import { HomeBanner } from '../../../src/components/HomeBanner';
import { fileToDataUrl } from '../imageTools';
import { toBn } from '../bridge';
import { Card, SaveBar, TextField, Toggle, saveErrorText, type SaveState } from './ui';

type HomeDraft = Pick<SiteThemeConfig, 'home' | 'banner'>;

const LINKS: { value: BannerLinkTarget; label: string }[] = [
  { value: 'recipes', label: 'সব রেসিপি' },
  { value: 'pricing', label: 'প্রিমিয়াম প্ল্যান' },
  { value: 'tips', label: 'রান্নার টিপস' },
  { value: 'blog', label: 'ব্লগ' },
  { value: 'contact', label: 'যোগাযোগ' },
];

const BANNER_MAX_CHARS = 700000;

export function HomeSection() {
  const live = useSiteTheme();
  const pick = (t: SiteThemeConfig): HomeDraft => ({ home: t.home, banner: t.banner });
  const [draft, setDraft] = useState<HomeDraft>(() => pick(live));
  const [state, setState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [imgMsg, setImgMsg] = useState<string | null>(null);
  const [imgBusy, setImgBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (!touched.current) setDraft({ home: live.home, banner: live.banner });
  }, [live.home, live.banner]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(pick(live)), [draft, live]);

  const setHome = (patch: Partial<HomeDraft['home']>) => {
    touched.current = true;
    setState('idle');
    setDraft((d) => ({ ...d, home: { ...d.home, ...patch } }));
  };
  const setBanner = (patch: Partial<HomeDraft['banner']>) => {
    touched.current = true;
    setState('idle');
    setDraft((d) => ({ ...d, banner: { ...d.banner, ...patch } }));
  };

  const pickImage = async (file?: File | null) => {
    if (!file) return;
    setImgMsg(null);
    setImgBusy(true);
    try {
      const url = await fileToDataUrl(file, { maxSide: 1600, maxChars: BANNER_MAX_CHARS, kind: 'photo' });
      setBanner({ imageUrl: url });
    } catch (e) {
      setImgMsg(
        (e as Error).message === 'too-big'
          ? 'ছবিটা অনেক বড়। অন্য একটা ছবি দিন।'
          : 'এই ফাইলটা ছবি হিসেবে খোলা যায়নি। JPG বা PNG দিন।'
      );
    } finally {
      setImgBusy(false);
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
      const home = {
        ...draft.home,
        feedTitle: draft.home.feedTitle.trim() || 'নতুন ও বাছাইকৃত রেসিপি',
        feedCount: Math.min(30, Math.max(3, Math.round(draft.home.feedCount) || 9)),
      };
      await saveSiteTheme({ ...live, home, banner: draft.banner });
      touched.current = false;
      setState('saved');
    } catch (e) {
      setError(saveErrorText(e));
      setState('error');
    }
  };

  const reset = () => {
    touched.current = false;
    setDraft(pick(live));
    setState('idle');
  };

  const { home, banner } = draft;

  // Order of the home page parts, as the site shows them.
  const order: { key: string; label: string; on: boolean }[] = [
    { key: 'banner', label: 'ব্যানার', on: banner.show },
    { key: 'hero', label: 'বড় স্লাইডার (বাছাই করা রেসিপি)', on: home.showHero },
    ...(home.pricingFirst
      ? [
          { key: 'pricing', label: 'প্রিমিয়াম প্ল্যান', on: home.showPricing },
          { key: 'feed', label: home.feedTitle || 'রেসিপির তালিকা', on: home.showFeed },
        ]
      : [
          { key: 'feed', label: home.feedTitle || 'রেসিপির তালিকা', on: home.showFeed },
          { key: 'pricing', label: 'প্রিমিয়াম প্ল্যান', on: home.showPricing },
        ]),
  ];

  return (
    <div className="px-6 pt-6 max-w-[1400px]">
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-6">
          <Card title="হোম পেজে কী কী দেখাবে" hint="বন্ধ করলে অংশটা সাইটের হোম পেজ থেকে লুকিয়ে যাবে, কিছু মুছবে না।">
            <div className="divide-y divide-gray-100">
              <Toggle label="বড় স্লাইডার" hint="উপরের বাছাই করা রেসিপির স্লাইড" checked={home.showHero} onChange={(v) => setHome({ showHero: v })} />
              <Toggle label="রেসিপির তালিকা" hint="নতুন ও বাছাই করা রেসিপির কার্ড" checked={home.showFeed} onChange={(v) => setHome({ showFeed: v })} />
              <Toggle label="প্রিমিয়াম প্ল্যান" hint="দাম ও প্ল্যানের অংশ" checked={home.showPricing} onChange={(v) => setHome({ showPricing: v })} />
            </div>
          </Card>

          <Card title="রেসিপির তালিকা" hint="হোম পেজের রেসিপি অংশের নাম আর কয়টা রেসিপি দেখাবে।">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-4 items-end">
              <TextField label="অংশের নাম" value={home.feedTitle} max={160} onChange={(v) => setHome({ feedTitle: v })} />
              <label className="block">
                <span className="text-sm font-medium text-gray-700">একবারে কয়টা রেসিপি</span>
                <select
                  value={home.feedCount}
                  onChange={(e) => setHome({ feedCount: Number(e.target.value) })}
                  className="mt-1 w-full h-[38px] rounded-lg border border-gray-300 px-2 text-sm bg-white"
                >
                  {[6, 8, 9, 10, 12, 15, 18, 20, 24, 30].map((n) => (
                    <option key={n} value={n}>
                      {toBn(n)}টি
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-700 mb-2">অংশগুলোর ক্রম</p>
              <ol className="space-y-1.5">
                {order.map((o, i) => (
                  <li
                    key={o.key}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-sm ${
                      o.on ? 'border-gray-200 bg-white text-gray-800' : 'border-dashed border-gray-200 text-gray-400'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-gray-100 text-xs font-bold flex items-center justify-center">{toBn(i + 1)}</span>
                    <span className="flex-1">{o.label}{!o.on && ' (বন্ধ)'}</span>
                    {(o.key === 'feed' || o.key === 'pricing') && (
                      <button
                        type="button"
                        onClick={() => setHome({ pricingFirst: !home.pricingFirst })}
                        title="ক্রম বদলান"
                        className="w-7 h-7 rounded-md border border-gray-200 flex items-center justify-center hover:bg-gray-50"
                      >
                        {(o.key === 'pricing') === home.pricingFirst ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-gray-500">ব্যানার আর স্লাইডার সবসময় উপরে থাকে। নিচের দুটো অংশ তীর চেপে আগে-পরে করা যায়।</p>
            </div>
          </Card>

          <Card title="ব্যানার" hint="হোম পেজের একদম উপরে একটা বড় ছবি ও লেখা, যেমন অফার বা নতুন কিছুর খবর।">
            <Toggle label="ব্যানার দেখান" checked={banner.show} onChange={(v) => setBanner({ show: v })} />
            <div className={`mt-3 space-y-4 ${banner.show ? '' : 'opacity-50'}`}>
              <div className="flex items-center gap-4">
                <span className="w-40 h-20 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center text-xs text-gray-400">
                  {banner.imageUrl ? <img src={banner.imageUrl} alt="" className="w-full h-full object-cover" /> : 'ছবি নেই'}
                </span>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={imgBusy}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm hover:bg-gray-50 disabled:opacity-50"
                    >
                      <ImagePlus className="w-4 h-4" /> {imgBusy ? 'ছবি তৈরি হচ্ছে…' : 'ছবি বাছুন'}
                    </button>
                    {banner.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setBanner({ imageUrl: '' })}
                        className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-gray-300 text-sm text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" /> সরান
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">চওড়া ছবি ভালো দেখায় (যেমন ১৬০০×৬০০)। ছবি নিজে থেকেই ছোট করে নেওয়া হবে।</p>
                  {imgMsg && <p className="text-xs text-red-600">{imgMsg}</p>}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    pickImage(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
              <TextField label="শিরোনাম" value={banner.title} max={160} onChange={(v) => setBanner({ title: v })} placeholder="যেমন: ঈদের বিশেষ রেসিপি এসেছে" />
              <TextField label="ছোট লেখা" value={banner.text} max={400} multiline onChange={(v) => setBanner({ text: v })} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <TextField label="বাটনের লেখা" value={banner.buttonText} max={200} onChange={(v) => setBanner({ buttonText: v })} />
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">বাটন চাপলে যাবে</span>
                  <select
                    value={banner.buttonLink}
                    onChange={(e) => setBanner({ buttonLink: e.target.value as BannerLinkTarget })}
                    className="mt-1 w-full h-[38px] rounded-lg border border-gray-300 px-2 text-sm bg-white"
                  >
                    {LINKS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </Card>
        </div>

        <div className="xl:sticky xl:top-6">
          <Card title="ব্যানার আগে দেখে নিন" hint={banner.show ? 'সাইটে ঠিক এভাবে দেখাবে।' : 'ব্যানার এখন বন্ধ, সাইটে দেখাবে না।'}>
            <div className="-mx-4 -mb-2">
              {banner.imageUrl || banner.title || banner.text ? (
                <HomeBanner banner={{ ...banner, show: true }} onButtonClick={() => {}} />
              ) : (
                <p className="mx-4 text-sm text-gray-500">ছবি বা লেখা দিলে এখানে দেখা যাবে।</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      <SaveBar dirty={dirty} state={state} error={error} onSave={save} onReset={reset} />
    </div>
  );
}
