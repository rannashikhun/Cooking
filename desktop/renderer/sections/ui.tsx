import type { ReactNode } from 'react';
import { CheckCircle2, Loader2, RotateCcw, Save } from 'lucide-react';

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5">
      <h2 className="font-display-bn text-base font-bold text-gray-900">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Toggle({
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
    <label className="flex items-center justify-between gap-4 py-2.5 cursor-pointer">
      <span>
        <span className="block text-sm font-medium text-gray-800">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[color:var(--rs-primary)]' : 'bg-gray-300'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  max,
  multiline,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  multiline?: boolean;
  placeholder?: string;
}) {
  const cls =
    'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[color:var(--rs-primary)]/30 focus:border-[color:var(--rs-primary)]';
  return (
    <label className="block">
      <span className="flex justify-between text-sm font-medium text-gray-700">
        {label}
        <span className="text-xs font-normal text-gray-400">
          {value.length}/{max}
        </span>
      </span>
      {multiline ? (
        <textarea
          className={`${cls} min-h-[80px] resize-y`}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={cls}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Sticky bar with Save and Undo changes, shown at the bottom of a section. */
export function SaveBar({
  dirty,
  state,
  error,
  onSave,
  onReset,
  saveLabel = 'সাইটে সেভ করুন',
  savedText = 'সেভ হয়েছে, সাইটে এখনই দেখা যাবে।',
}: {
  dirty: boolean;
  state: SaveState;
  error?: string | null;
  onSave: () => void;
  onReset: () => void;
  saveLabel?: string;
  savedText?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-6 mt-6 px-6 py-3 bg-white/95 backdrop-blur border-t border-gray-200 flex items-center gap-3">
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
      <button
        type="button"
        onClick={onReset}
        disabled={!dirty || state === 'saving'}
        className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40"
      >
        <RotateCcw className="w-4 h-4" /> বদল বাতিল
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={!dirty || state === 'saving'}
        className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[color:var(--rs-primary)] text-white text-sm font-semibold hover:bg-[color:var(--rs-primary-dark)] disabled:opacity-40"
      >
        {state === 'saving' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {saveLabel}
      </button>
    </div>
  );
}

export function saveErrorText(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'permission-denied') return 'অনুমতি নেই। পূর্ণ অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।';
  if (code === 'unavailable') return 'ইন্টারনেট সংযোগ নেই। সংযোগ দেখে আবার চেষ্টা করুন।';
  return 'সেভ করা যায়নি। আবার চেষ্টা করুন।';
}
