/**
 * A recipe step can carry a short title (shown in the desktop table of contents and as the
 * step heading). It is stored inside the step string itself, as a "[[title]]" prefix, so no new
 * database field (and no Firestore rules change) is needed:
 *
 *   "[[চাল প্রস্তুত করুন]] চাল ভালোভাবে ধুয়ে ৩০ মিনিট ভিজিয়ে রাখুন।"
 *
 * Steps without the prefix keep working exactly as before (title is empty).
 */
const STEP_TITLE_RE = /^\s*\[\[([^\]\n]{0,120})\]\]\s*/;

export function splitStepTitle(step: string): { title: string; text: string } {
  const raw = typeof step === 'string' ? step : '';
  const match = raw.match(STEP_TITLE_RE);
  if (!match) return { title: '', text: raw };
  return { title: match[1].trim(), text: raw.slice(match[0].length) };
}

export function joinStepTitle(title: string, text: string): string {
  const cleanTitle = (title || '').replace(/[[\]\n]/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanText = (text || '').trim();
  return cleanTitle ? `[[${cleanTitle}]] ${cleanText}` : cleanText;
}
