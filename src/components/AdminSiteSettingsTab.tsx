import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Facebook,
  Globe,
  Instagram,
  Landmark,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Music2,
  Phone,
  Youtube,
} from 'lucide-react';
import {
  BANK_MAX,
  LINK_MAX,
  NUMBER_MAX,
  isSiteExtrasLoaded,
  saveSiteExtras,
  useSiteExtras,
  type PaymentMethodKey,
  type SiteExtras,
} from '../utils/siteExtras';
import {
  SettingsCard,
  SettingsField,
  SettingsPageHeader,
  SettingsSaveBar,
  SettingsToggle,
  SwitchButton,
  settingsInputCls,
  settingsSaveErrorText,
  type SettingsSaveState,
} from './AdminUi';

export interface SiteInfoValues {
  siteName: string;
  tagline: string;
  showAnnouncement: boolean;
  announcementText: string;
  bkash: string;
  nagad: string;
  paymentInstructions: string;
  email: string;
  phone: string;
  address: string;
  footer: string;
}

interface Props {
  values: SiteInfoValues;
  onChange: <K extends keyof SiteInfoValues>(key: K, value: SiteInfoValues[K]) => void;
  /** Values as saved in the database; the page compares against them. */
  savedValues: SiteInfoValues;
  /** Saves the main site settings document (same save the rest of the admin panel uses). */
  onSaveSiteInfo: () => Promise<void>;
  /** True inside the Windows app, which shows its own page title. */
  inDesktop?: boolean;
}

const METHOD_META: Record<PaymentMethodKey, { label: string; color: string; tint: string }> = {
  bkash: { label: 'বিকাশ', color: '#E2136E', tint: '#FDEEF5' },
  nagad: { label: 'নগদ', color: '#EC6A1C', tint: '#FEF1E8' },
  rocket: { label: 'রকেট', color: '#8C3494', tint: '#F6EEF8' },
  bank: { label: 'ব্যাংক', color: '#1E3A8A', tint: '#EEF2FB' },
};

const SOCIAL_FIELDS: {
  key: keyof SiteExtras['social'];
  label: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'facebook', label: 'ফেসবুক পেজ', placeholder: 'https://facebook.com/আপনার-পেজ', icon: Facebook },
  { key: 'youtube', label: 'ইউটিউব চ্যানেল', placeholder: 'https://youtube.com/@আপনার-চ্যানেল', icon: Youtube },
  { key: 'instagram', label: 'ইনস্টাগ্রাম', placeholder: 'https://instagram.com/আপনার-নাম', icon: Instagram },
  { key: 'tiktok', label: 'টিকটক', placeholder: 'https://tiktok.com/@আপনার-নাম', icon: Music2 },
];

const sameExtras = (a: SiteExtras, b: SiteExtras) => JSON.stringify(a) === JSON.stringify(b);
const sameInfo = (a: SiteInfoValues, b: SiteInfoValues) => JSON.stringify(a) === JSON.stringify(b);

export const AdminSiteSettingsTab: React.FC<Props> = ({
  values,
  onChange,
  savedValues,
  onSaveSiteInfo,
  inDesktop,
}) => {
  const liveExtras = useSiteExtras();
  const [extras, setExtras] = useState<SiteExtras>(liveExtras);
  const extrasTouched = useRef(false);
  const [baseline, setBaseline] = useState<SiteInfoValues>(savedValues);
  const [state, setState] = useState<SettingsSaveState>('idle');
  const [error, setError] = useState<string | null>(null);

  // Follow saved values until the admin starts editing.
  useEffect(() => {
    setBaseline(savedValues);
  }, [savedValues]);

  useEffect(() => {
    if (extrasTouched.current) return;
    setExtras(liveExtras);
  }, [liveExtras]);

  const infoDirty = !sameInfo(values, baseline);
  const extrasDirty = !sameExtras(extras, liveExtras);
  const dirty = infoDirty || extrasDirty;

  const set = <K extends keyof SiteInfoValues>(key: K, value: SiteInfoValues[K]) => {
    onChange(key, value);
    setState('idle');
  };

  const setEx = (patch: Partial<SiteExtras>) => {
    extrasTouched.current = true;
    setExtras((prev) => ({ ...prev, ...patch }));
    setState('idle');
  };

  const methodNumber = (key: PaymentMethodKey): string =>
    key === 'bkash'
      ? values.bkash
      : key === 'nagad'
        ? values.nagad
        : key === 'rocket'
          ? extras.rocketNumber
          : extras.bankDetails;

  const setMethodNumber = (key: PaymentMethodKey, v: string) => {
    if (key === 'bkash') set('bkash', v);
    else if (key === 'nagad') set('nagad', v);
    else if (key === 'rocket') setEx({ rocketNumber: v });
    else setEx({ bankDetails: v });
  };

  const missing = useMemo(() => {
    const list: string[] = [];
    if (values.siteName.trim().length < 2) list.push('ওয়েবসাইটের নাম');
    if (!values.tagline.trim()) list.push('ট্যাগলাইন');
    if (!values.email.trim()) list.push('যোগাযোগ ইমেইল');
    if (!values.phone.trim()) list.push('যোগাযোগ ফোন');
    if (!values.address.trim()) list.push('ঠিকানা');
    return list;
  }, [values]);

  const save = async () => {
    if (missing.length) {
      setError(`এগুলো পূরণ করুন: ${missing.join(', ')}`);
      setState('error');
      return;
    }
    if (extrasDirty && !isSiteExtrasLoaded()) {
      setError('নতুন সেটিংগুলো এখনো লোড হয়নি। একটু পরে আবার চেষ্টা করুন।');
      setState('error');
      return;
    }
    setState('saving');
    setError(null);
    try {
      if (infoDirty) {
        await onSaveSiteInfo();
        setBaseline(values);
      }
      if (extrasDirty) {
        const saved = await saveSiteExtras(extras);
        setExtras(saved);
        extrasTouched.current = false;
      }
      setState('saved');
    } catch (e) {
      setError(settingsSaveErrorText(e));
      setState('error');
    }
  };

  const reset = () => {
    (Object.keys(baseline) as (keyof SiteInfoValues)[]).forEach((k) => onChange(k, baseline[k]));
    extrasTouched.current = false;
    setExtras(liveExtras);
    setState('idle');
    setError(null);
  };

  const enabledMethods = (Object.keys(METHOD_META) as PaymentMethodKey[]).filter(
    (k) => extras.methods[k] && methodNumber(k).trim()
  );
  const socialFilled = SOCIAL_FIELDS.filter((f) => extras.social[f.key].trim());

  return (
    <div className={inDesktop ? 'max-w-[1400px]' : 'mt-6 lg:mt-0'}>
      {!inDesktop && (
        <SettingsPageHeader
          title="সাইটের তথ্য ও পেমেন্ট"
          hint="সাইটের নাম, যোগাযোগ, পেমেন্ট নম্বর, ঘোষণা আর ফুটার এখান থেকে বদলান।"
        />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-6">
          <SettingsCard title="সাইটের পরিচয়" hint="হেডার, ফুটার আর ব্রাউজারের ট্যাবে এই নাম দেখা যায়।">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SettingsField
                label="ওয়েবসাইটের নাম"
                value={values.siteName}
                onChange={(v) => set('siteName', v)}
                max={60}
                required
              />
              <SettingsField
                label="ট্যাগলাইন"
                value={values.tagline}
                onChange={(v) => set('tagline', v)}
                max={160}
                required
              />
            </div>
          </SettingsCard>

          <SettingsCard title="যোগাযোগ" hint="যোগাযোগ পাতায় সদস্যরা এগুলো দেখেন।">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SettingsField
                label="ইমেইল"
                type="email"
                icon={<Mail className="w-4 h-4 text-gray-400" />}
                value={values.email}
                onChange={(v) => set('email', v)}
                max={120}
                required
              />
              <SettingsField
                label="ফোন"
                type="tel"
                icon={<Phone className="w-4 h-4 text-gray-400" />}
                value={values.phone}
                onChange={(v) => set('phone', v)}
                max={40}
                required
              />
              <SettingsField
                label="হোয়াটসঅ্যাপ নম্বর"
                type="tel"
                icon={<MessageCircle className="w-4 h-4 text-gray-400" />}
                value={extras.whatsappNumber}
                onChange={(v) => setEx({ whatsappNumber: v })}
                max={NUMBER_MAX}
                placeholder="01XXXXXXXXX"
                hint="দিলে যোগাযোগ পাতায় হোয়াটসঅ্যাপে মেসেজ করার বোতাম দেখাবে। খালি রাখলে দেখাবে না।"
              />
              <SettingsField
                label="ঠিকানা"
                icon={<MapPin className="w-4 h-4 text-gray-400" />}
                value={values.address}
                onChange={(v) => set('address', v)}
                max={200}
                required
              />
            </div>
          </SettingsCard>

          <SettingsCard
            title="পেমেন্ট মাধ্যম"
            hint="চেকআউট পাতায় কোন মাধ্যম দেখাবে, আর কোন নম্বরে টাকা পাঠাতে হবে। নম্বর খালি থাকলে সেই মাধ্যমের নম্বর দেখাবে না।"
          >
            <div className="divide-y divide-gray-100">
              {(Object.keys(METHOD_META) as PaymentMethodKey[]).map((key) => {
                const meta = METHOD_META[key];
                const on = extras.methods[key];
                return (
                  <div key={key} className="py-3.5 first:pt-0">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                        style={{ background: meta.tint, color: meta.color }}
                      >
                        {key === 'bank' ? <Landmark className="w-4 h-4" /> : meta.label.charAt(0)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">{meta.label}</p>
                        <p className="text-xs text-gray-500">{on ? 'চেকআউটে দেখাবে' : 'চেকআউটে দেখাবে না'}</p>
                      </div>
                      <SwitchButton
                        checked={on}
                        label={`${meta.label} চালু`}
                        onChange={(v) => setEx({ methods: { ...extras.methods, [key]: v } })}
                      />
                    </div>
                    {on && (
                      <div className="mt-2.5 sm:pl-12">
                        {key === 'bank' ? (
                          <textarea
                            rows={3}
                            maxLength={BANK_MAX}
                            value={methodNumber(key)}
                            onChange={(e) => setMethodNumber(key, e.target.value)}
                            placeholder={'ব্যাংকের নাম, শাখা\nঅ্যাকাউন্টের নাম\nঅ্যাকাউন্ট নম্বর'}
                            className={`${settingsInputCls} !mt-0 resize-y`}
                          />
                        ) : (
                          <input
                            type="text"
                            maxLength={NUMBER_MAX}
                            value={methodNumber(key)}
                            onChange={(e) => setMethodNumber(key, e.target.value)}
                            placeholder="01XXXXXXXXX (পার্সোনাল)"
                            className={`${settingsInputCls} !mt-0`}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 pt-4 border-t border-gray-100">
              <SettingsField
                label="পেমেন্ট নির্দেশনা"
                multiline
                rows={2}
                value={values.paymentInstructions}
                onChange={(v) => set('paymentInstructions', v)}
                max={400}
                placeholder="যেমন: Send Money করে TxID দিন। ১-২ ঘণ্টার মধ্যে প্ল্যান চালু হবে।"
              />
            </div>
          </SettingsCard>

          <SettingsCard title="ঘোষণা ব্যানার" hint="সাইটের একদম উপরে একটা ছোট লাইন, যেমন অফার বা জরুরি খবর।">
            <SettingsToggle
              label="ঘোষণা দেখান"
              hint={values.showAnnouncement ? 'এখন সাইটে দেখাচ্ছে' : 'এখন বন্ধ আছে'}
              checked={values.showAnnouncement}
              onChange={(v) => set('showAnnouncement', v)}
            />
            <div className="mt-2">
              <SettingsField
                label="ঘোষণার লেখা"
                value={values.announcementText}
                onChange={(v) => set('announcementText', v)}
                max={200}
                placeholder="যেমন: প্রো প্ল্যানে এই সপ্তাহে বিশেষ ছাড়!"
              />
            </div>
          </SettingsCard>

          <SettingsCard title="ফুটার ও সোশ্যাল লিংক" hint="লিংক দিলে ফুটার আর যোগাযোগ পাতায় আইকন দেখাবে।">
            <SettingsField
              label="ফুটারের লেখা"
              value={values.footer}
              onChange={(v) => set('footer', v)}
              max={240}
              placeholder="© ২০২৬ রান্না শিখুন — সর্বস্বত্ব সংরক্ষিত।"
            />
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {SOCIAL_FIELDS.map((f) => {
                const Icon = f.icon;
                return (
                  <SettingsField
                    key={f.key}
                    label={f.label}
                    type="url"
                    icon={<Icon className="w-4 h-4 text-gray-400" />}
                    value={extras.social[f.key]}
                    onChange={(v) => setEx({ social: { ...extras.social, [f.key]: v } })}
                    max={LINK_MAX}
                    placeholder={f.placeholder}
                  />
                );
              })}
            </div>
          </SettingsCard>
        </div>

        {/* Live preview */}
        <div className="space-y-6 xl:sticky xl:top-4">
          <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 pt-4 pb-3 border-b border-gray-100">
              <p className="font-display-bn text-base font-bold text-gray-900">যেমন দেখাবে</p>
              <p className="text-xs text-gray-500">সেভ করার আগেই এখানে দেখে নিন।</p>
            </div>

            {values.showAnnouncement && values.announcementText.trim() && (
              <div className="px-4 py-2 bg-[color:var(--rs-primary)] text-white text-xs font-medium text-center inline-flex w-full items-center justify-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{values.announcementText}</span>
              </div>
            )}

            <div className="p-5 space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[color:var(--rs-primary)] text-white flex items-center justify-center font-display-bn font-bold">
                  {(values.siteName || 'র').trim().charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="font-display-bn font-bold text-gray-900 truncate">{values.siteName || '—'}</p>
                  <p className="text-xs text-gray-500 truncate">{values.tagline}</p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold tracking-wide text-gray-400 mb-2">চেকআউটে টাকা পাঠানোর নম্বর</p>
                {enabledMethods.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    কোনো নম্বর দেওয়া নেই। সদস্যরা কোথায় টাকা পাঠাবেন বুঝবেন না।
                  </p>
                ) : (
                  <div className="space-y-2">
                    {enabledMethods.map((k) => {
                      const meta = METHOD_META[k];
                      return (
                        <div
                          key={k}
                          className="flex items-start gap-2.5 rounded-xl px-3 py-2.5"
                          style={{ background: meta.tint }}
                        >
                          <span className="text-xs font-bold mt-0.5 shrink-0" style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                          <span className="flex-1 text-sm font-semibold text-gray-900 whitespace-pre-line break-words">
                            {methodNumber(k)}
                          </span>
                          {k !== 'bank' && <Copy className="w-3.5 h-3.5 text-gray-400 mt-1 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100">
                <p className="text-[11px] font-semibold tracking-wide text-gray-400 mb-2">ফুটার</p>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-gray-500 min-w-0 truncate">
                    {values.footer || '© ২০২৬ রান্না শিখুন — সর্বস্বত্ব সংরক্ষিত।'}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {socialFilled.length === 0 ? (
                      <Globe className="w-4 h-4 text-gray-300" />
                    ) : (
                      socialFilled.map((f) => {
                        const Icon = f.icon;
                        return (
                          <span
                            key={f.key}
                            className="w-7 h-7 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] flex items-center justify-center"
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <SettingsSaveBar dirty={dirty} state={state} error={error} onSave={save} onReset={reset} />
    </div>
  );
};

