/**
 * Contact extras from siteSettings/siteExtras (saved by the website's admin
 * settings page): the WhatsApp number and social links. The app reads only
 * these; it shows nothing about buying outside Google Play. The document reuses
 * allowed field names: paymentNagadNumber -> WhatsApp number,
 * robotsTxtExtra -> JSON {s: social}.
 */
export interface SiteExtras {
  whatsappNumber: string;
  social: { facebook: string; youtube: string; instagram: string; tiktok: string };
}

/** The owner's Facebook page (রান্না শিখুন), shown when the database gives none. */
export const FACEBOOK_PAGE_URL = 'https://www.facebook.com/rannapage';

export const DEFAULT_SITE_EXTRAS: SiteExtras = {
  whatsappNumber: '',
  social: { facebook: FACEBOOK_PAGE_URL, youtube: '', instagram: '', tiktok: '' },
};

const cleanStr = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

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
  const s = (packed.s && typeof packed.s === 'object' ? packed.s : {}) as Record<string, unknown>;
  return {
    whatsappNumber: cleanStr(data.paymentNagadNumber, 40),
    social: {
      facebook: cleanLink(s.fb) || FACEBOOK_PAGE_URL,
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
