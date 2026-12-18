import type { ReactNode } from 'react';
import { CheckCircle2, Loader2, RotateCcw, Save } from 'lucide-react';

/*
 * Small building blocks for the admin settings pages.
 * They follow the look of the Windows admin app (desktop/renderer/sections/ui.tsx),
 * so a settings page looks the same on the site and in the app.
 */

export function SettingsCard({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display-bn text-base font-bold text-gray-900">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-gray-500 leading-relaxed">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SettingsToggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-800">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
      <SwitchButton checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

export function SwitchButton({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[color:var(--rs-primary)]' : 'bg-gray-300'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

export const settingsInputCls =
  'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[color:var(--rs-primary)]/30 focus:border-[color:var(--rs-primary)]';

export function SettingsField({
  label,
  value,
  onChange,
  max,
  multiline,
  rows,
  placeholder,
  type,
  icon,
  required,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  type?: 'text' | 'email' | 'url' | 'tel';
  icon?: ReactNode;
  required?: boolean;
  hint?: string;
}) {
  const missing = required && !value.trim();
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-sm font-medium text-gray-700">
        <span className="inline-flex items-center gap-1.5">
          {icon}
          {label}
          {required && <span className="text-[color:var(--rs-accent)]">*</span>}
        </span>
        <span className="text-xs font-normal text-gray-400 tabular-nums">
          {value.length}/{max}
        </span>
      </span>
      {multiline ? (
        <textarea
          className={`${settingsInputCls} min-h-[80px] resize-y`}
          rows={rows || 3}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={`${settingsInputCls} ${missing ? 'border-red-300' : ''}`}
          type={type || 'text'}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export type SettingsSaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Save and Undo bar at the bottom of a settings page (sticky on wide screens). */
export function SettingsSaveBar({
  dirty,
  state,
  error,
  onSave,
  onReset,
  savedText = 'সেভ হয়েছে, সাইটে এখনই দেখা যাবে।',
}: {
  dirty: boolean;
  state: SettingsSaveState;
  error?: string | null;
  onSave: () => void;
  onReset: () => void;
  savedText?: string;
}) {
  return (
    <div className="md:sticky bottom-0 z-10 mt-6 px-4 sm:px-5 py-3 rounded-2xl md:rounded-none md:rounded-t-2xl bg-white/95 backdrop-blur border border-gray-200 flex flex-col sm:flex-row sm:items-center gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.04)]">
      <p className="flex-1 text-sm">
        {state === 'error' ? (
          <span className="text-red-600">{error || 'সেভ করা যায়নি। আবার চেষ্টা করুন।'}</span>
        ) : state === 'saved' && !dirty ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="w-4 h-4" /> {savedText}
          </span>
        ) : dirty ? (
          <span className="text-amber-700">কিছু বদল এখনো সেভ হয়নি।</span>
        ) : (
          <span className="text-gray-500">সব বদল সেভ করা আছে।</span>
        )}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onReset}
          disabled={!dirty || state === 'saving'}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <RotateCcw className="w-4 h-4" /> বদল বাতিল
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!dirty || state === 'saving'}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-[color:var(--rs-primary)] text-white text-sm font-semibold hover:bg-[color:var(--rs-primary-dark)] disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          {state === 'saving' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          সাইটে সেভ করুন
        </button>
      </div>
    </div>
  );
}

export function settingsSaveErrorText(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'permission-denied') return 'অনুমতি নেই। পূর্ণ অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।';
  if (code === 'unavailable') return 'ইন্টারনেট সংযোগ নেই। সংযোগ দেখে আবার চেষ্টা করুন।';
  return 'সেভ করা যায়নি। আবার চেষ্টা করুন।';
}

/** Page title used on the site (the Windows app shows its own title bar instead). */
export function SettingsPageHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-display-bn text-xl font-bold text-gray-900">{title}</h2>
      {hint && <p className="mt-1 text-sm text-gray-500">{hint}</p>}
    </div>
  );
}
