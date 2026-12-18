/**
 * Extra site settings from siteSettings/siteExtras, saved by the website's admin
 * settings page: which payment methods checkout shows, the Rocket number, bank
 * details, a WhatsApp number and social links. Copied from the site's
 * src/utils/siteExtras.ts (read side only). The document reuses allowed field names:
 *   paymentBkashNumber -> Rocket number, paymentNagadNumber -> WhatsApp number,
 *   paymentInstructions -> bank details, robotsTxtExtra -> JSON {m: methods, s: social}.
 */
export type PaymentMethodKey = 'bkash' | 'nagad' | 'rocket' | 'bank';

export interface SiteExtras {
  methods: Record<PaymentMethodKey, boolean>;
  rocketNumber: string;
  bankDetails: string;
  whatsappNumber: string;
  social: { facebook: string; youtube: string; instagram: string; tiktok: string };
}

export const DEFAULT_SITE_EXTRAS: SiteExtras = {
  methods: { bkash: true, nagad: true, rocket: true, bank: true },
  rocketNumber: '',
  bankDetails: '',
  whatsappNumber: '',
  social: { facebook: '', youtube: '', instagram: '', tiktok: '' },
};

const cleanStr = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const cleanBool = (v: unknown, fallback: boolean): boolean =>
  v === 1 || v === true ? true : v === 0 || v === false ? false : fallback;

/** Keeps only http(s) links. */
export function cleanLink(v: unknown): string {
  const s = cleanStr(v, 200).trim();
  if (!s) return '';
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(withScheme) ? withScheme : '';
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
    rocketNumber: cleanStr(data.paymentBkashNumber, 40),
    bankDetails: cleanStr(data.paymentInstructions, 400),
    whatsappNumber: cleanStr(data.paymentNagadNumber, 40),
    social: {
      facebook: cleanLink(s.fb),
      youtube: cleanLink(s.yt),
      instagram: cleanLink(s.ig),
      tiktok: cleanLink(s.tt),
    },
  };
}

/** wa.me link (adds 880 to 01XXXXXXXXX numbers). */
export function whatsappLink(number: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const ascii = number.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
  let digits = ascii.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('01')) digits = `88${digits}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : '';
}
