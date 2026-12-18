import { useSyncExternalStore } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Extra site settings added with the new admin settings page:
 * which payment methods checkout shows, a Rocket number, bank details,
 * a WhatsApp number and social page links for the footer and contact page.
 *
 * Like siteTheme.ts, these live in their own document (siteSettings/siteExtras)
 * so no database rule change is needed. The document uses fields that the rules
 * already allow, holding other values:
 *   paymentBkashNumber   -> Rocket number
 *   paymentNagadNumber   -> WhatsApp number
 *   paymentInstructions  -> bank details (multi-line)
 *   robotsTxtExtra       -> compact JSON: payment methods on/off + social links
 */
export const SITE_EXTRAS_DOC = 'siteExtras';

export type PaymentMethodKey = 'bkash' | 'nagad' | 'rocket' | 'bank';

export interface SiteExtras {
  methods: Record<PaymentMethodKey, boolean>;
  rocketNumber: string;
  bankDetails: string;
  whatsappNumber: string;
  social: {
    facebook: string;
    youtube: string;
    instagram: string;
    tiktok: string;
  };
}

export const DEFAULT_SITE_EXTRAS: SiteExtras = {
  methods: { bkash: true, nagad: true, rocket: true, bank: true },
  rocketNumber: '',
  bankDetails: '',
  whatsappNumber: '',
  social: { facebook: '', youtube: '', instagram: '', tiktok: '' },
};

export const LINK_MAX = 200;
export const NUMBER_MAX = 40;
export const BANK_MAX = 400;

const cleanStr = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const cleanBool = (v: unknown, fallback: boolean): boolean =>
  v === 1 || v === true ? true : v === 0 || v === false ? false : fallback;

/** Keeps only http(s) links, so a saved value can't become a script link. */
export function cleanLink(v: unknown): string {
  const s = cleanStr(v, LINK_MAX).trim();
  if (!s) return '';
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === 'https:' || u.protocol === 'http:' ? withScheme : '';
  } catch {
    return '';
  }
}

export function extrasFromDoc(data: Record<string, unknown> | undefined | null): SiteExtras {
  const d = DEFAULT_SITE_EXTRAS;
  if (!data) return d;
  let packed: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(data.robotsTxtExtra || '{}'));
    if (parsed && typeof parsed === 'object') packed = parsed as Record<string, unknown>;
  } catch {
    packed = {};
  }
  const m = (packed.m && typeof packed.m === 'object' ? packed.m : {}) as Record<string, unknown>;
  const s = (packed.s && typeof packed.s === 'object' ? packed.s : {}) as Record<string, unknown>;
  return {
    methods: {
      bkash: cleanBool(m.bk, d.methods.bkash),
      nagad: cleanBool(m.ng, d.methods.nagad),
      rocket: cleanBool(m.rk, d.methods.rocket),
      bank: cleanBool(m.bn, d.methods.bank),
    },
    rocketNumber: cleanStr(data.paymentBkashNumber, NUMBER_MAX),
    bankDetails: cleanStr(data.paymentInstructions, BANK_MAX),
    whatsappNumber: cleanStr(data.paymentNagadNumber, NUMBER_MAX),
    social: {
      facebook: cleanLink(s.fb),
      youtube: cleanLink(s.yt),
      instagram: cleanLink(s.ig),
      tiktok: cleanLink(s.tt),
    },
  };
}

export function extrasToDoc(extras: SiteExtras): Record<string, unknown> {
  return {
    siteName: 'site-extras',
    tagline: '',
    showAnnouncement: false,
    contactEmail: '',
    contactPhone: '',
    contactAddress: '',
    paymentBkashNumber: extras.rocketNumber.trim().slice(0, NUMBER_MAX),
    paymentNagadNumber: extras.whatsappNumber.trim().slice(0, NUMBER_MAX),
    paymentInstructions: extras.bankDetails.trim().slice(0, BANK_MAX),
    robotsTxtExtra: JSON.stringify({
      v: 1,
      m: {
        bk: extras.methods.bkash ? 1 : 0,
        ng: extras.methods.nagad ? 1 : 0,
        rk: extras.methods.rocket ? 1 : 0,
        bn: extras.methods.bank ? 1 : 0,
      },
      s: {
        fb: cleanLink(extras.social.facebook),
        yt: cleanLink(extras.social.youtube),
        ig: cleanLink(extras.social.instagram),
        tt: cleanLink(extras.social.tiktok),
      },
    }),
  };
}

/** Saves the extras (admins only). */
export async function saveSiteExtras(extras: SiteExtras): Promise<SiteExtras> {
  const data = extrasToDoc(extras);
  await setDoc(doc(db, 'siteSettings', SITE_EXTRAS_DOC), { ...data, updatedAt: serverTimestamp() });
  const saved = extrasFromDoc(data);
  current = saved;
  loaded = true;
  listeners.forEach((fn) => fn());
  return saved;
}

/** Digits only, for wa.me links (adds Bangladesh's 880 to 01XXXXXXXXX numbers). */
export function whatsappLink(number: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const ascii = number.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
  let digits = ascii.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('01')) digits = `88${digits}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : '';
}

// ---- Shared live store ----

let current: SiteExtras = DEFAULT_SITE_EXTRAS;
let started = false;
let loaded = false;
const listeners = new Set<() => void>();

function start(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  onSnapshot(
    doc(db, 'siteSettings', SITE_EXTRAS_DOC),
    (snap) => {
      current = extrasFromDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null);
      loaded = true;
      listeners.forEach((fn) => fn());
    },
    () => {
      // Keep defaults if the document can't be read.
    }
  );
}

function subscribe(fn: () => void): () => void {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const getSnapshot = (): SiteExtras => current;

export function useSiteExtras(): SiteExtras {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function isSiteExtrasLoaded(): boolean {
  return loaded;
}
