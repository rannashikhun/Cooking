/**
 * Short English link names for new Blogger posts.
 *
 * Blogger makes a post's address from its title the first time the post is published, and never changes it
 * after that, even when the title changes. A Bangla title gives an address like /2026/12/blog-post_685.html.
 * So a new post is published once with an English title made from the link name (for example "aloo kachori",
 * which Blogger turns into /2026/12/aloo-kachori.html), and the real Bangla title is put back straight after.
 *
 * This file has no app imports, so it can be checked on its own.
 */

/** Blogger cuts automatic addresses at about 40 characters, so the link name stays inside that. */
export const SLUG_MAX = 40;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Common cooking words, spelled the way people usually write them in English. Checked before letter-by-letter. */
const WORDS: Record<string, string> = {
  আলু: 'aloo',
  আলুর: 'aloor',
  কচুরি: 'kachori',
  খাস্তা: 'khasta',
  সিঙ্গারা: 'singara',
  সমুচা: 'samosa',
  পরোটা: 'paratha',
  রুটি: 'ruti',
  লুচি: 'luchi',
  পিঠা: 'pitha',
  পায়েস: 'payesh',
  খিচুড়ি: 'khichuri',
  পোলাও: 'polao',
  বিরিয়ানি: 'biryani',
  তেহারি: 'tehari',
  ভাত: 'bhat',
  ডাল: 'dal',
  ডালের: 'daler',
  মাছ: 'mach',
  মাছের: 'macher',
  ইলিশ: 'ilish',
  চিংড়ি: 'chingri',
  ডিম: 'dim',
  ডিমের: 'dimer',
  মুরগি: 'murgi',
  মুরগির: 'murgir',
  চিকেন: 'chicken',
  বিফ: 'beef',
  গরুর: 'beef',
  খাসির: 'mutton',
  মাংস: 'mangsho',
  মাংসের: 'mangsher',
  কাবাব: 'kabab',
  কোরমা: 'korma',
  রেজালা: 'rezala',
  ভুনা: 'bhuna',
  ঝোল: 'jhol',
  ভর্তা: 'bhorta',
  ভাজি: 'bhaji',
  ভাজা: 'bhaja',
  চপ: 'chop',
  পাকোড়া: 'pakora',
  পেঁয়াজু: 'peyaju',
  বেগুনি: 'beguni',
  ফুচকা: 'fuchka',
  চটপটি: 'chotpoti',
  হালিম: 'haleem',
  নুডলস: 'noodles',
  পাস্তা: 'pasta',
  কেক: 'cake',
  পুডিং: 'pudding',
  মিষ্টি: 'mishti',
  রসমালাই: 'roshmalai',
  সেমাই: 'semai',
  ফিরনি: 'firni',
  হালুয়া: 'halua',
  চা: 'cha',
  কফি: 'coffee',
  শরবত: 'shorbot',
  লাচ্ছি: 'lassi',
  স্যুপ: 'soup',
  সালাদ: 'salad',
  চিজ: 'cheese',
  পনির: 'paneer',
  নাস্তা: 'nasta',
  সবজি: 'sobji',
  মসলা: 'moshla',
  আচার: 'achar',
  চাটনি: 'chutney',
  ঝাল: 'jhal',
  মিষ্টির: 'mishtir',
  সহজ: 'easy',
  মজাদার: 'mojadar',
  ও: '',
  এবং: '',
  দিয়ে: 'diye',
  রেসিপি: 'recipe',
};

/** One spelling for letters Unicode can write two ways (ড় as one letter, or ড plus a dot). */
const canon = (s: string) =>
  s
    .normalize('NFC')
    .replace(/\u09A1\u09BC/g, '\u09DC')
    .replace(/\u09A2\u09BC/g, '\u09DD')
    .replace(/\u09AF\u09BC/g, '\u09DF');
const WORD_MAP = new Map(Object.entries(WORDS).map(([k, v]) => [canon(k), v]));

const INDEPENDENT: Record<string, string> = {
  'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
};
const SIGNS: Record<string, string> = {
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
};
const CONSONANTS: Record<string, string> = {
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n', 'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh',
  'স': 's', 'হ': 'h', '\u09DC': 'r', '\u09DD': 'rh', '\u09DF': 'y', 'ৎ': 't',
};
const OTHER: Record<string, string> = { 'ং': 'ng', 'ঃ': 'h', 'ঁ': '', '়': '' };
const DIGITS = '০১২৩৪৫৬৭৮৯';
const HASANT = '্';

/** One Bangla word in Latin letters, close to how it sounds. */
function romanizeWord(word: string): string {
  const w = canon(word);
  const known = WORD_MAP.get(w);
  if (known !== undefined) return known;
  const chars = Array.from(w);
  let out = '';
  // Whether the last consonant was said with its built-in "o". Two in a row rarely are (মসলা is "mosla").
  let lastGotO = false;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (CONSONANTS[c] !== undefined) {
      out += CONSONANTS[c];
      if (next === HASANT) {
        // য-ফলা (্য) after a consonant is said as a doubled sound; writing nothing reads closest.
        i += chars[i + 2] === 'য' ? 2 : 1;
        lastGotO = false;
        continue;
      }
      if (next !== undefined && SIGNS[next] !== undefined) {
        lastGotO = false;
        continue;
      }
      // The built-in vowel is dropped at the end of a word, and said "o" before another consonant.
      const before = next !== undefined && (CONSONANTS[next] !== undefined || OTHER[next] !== undefined);
      if (before && (!lastGotO || OTHER[next] !== undefined)) {
        out += 'o';
        lastGotO = true;
      } else lastGotO = false;
      continue;
    }
    lastGotO = false;
    if (SIGNS[c] !== undefined) out += SIGNS[c];
    else if (INDEPENDENT[c] !== undefined) out += INDEPENDENT[c];
    else if (OTHER[c] !== undefined) out += OTHER[c];
    else if (DIGITS.includes(c)) out += String(DIGITS.indexOf(c));
    else if (/[a-z0-9]/i.test(c)) out += c.toLowerCase();
    else out += ' ';
  }
  return out;
}

/** Cleans what was typed into a link name: small English letters, digits and single dashes, at most SLUG_MAX long. */
export function normalizeSlug(s: string): string {
  const words = s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let out = '';
  for (const w of words) {
    const next = out ? `${out}-${w}` : w;
    if (next.length > SLUG_MAX) {
      if (!out) out = w.slice(0, SLUG_MAX);
      break;
    }
    out = next;
  }
  return out;
}

/** A first guess at the link name from a recipe's Bangla (or English) title. */
export function slugFromTitle(title: string): string {
  const words = canon(title).split(/[\s\-–—,।|/()'"!?:;.]+/).filter(Boolean);
  return normalizeSlug(words.map(romanizeWord).join(' '));
}

/** What is wrong with a link name, in Bangla, or '' when it is fine. */
export function slugProblem(slug: string): string {
  if (!slug) return 'ইংরেজি লিংকের নাম লিখুন।';
  if (!SLUG_RE.test(slug)) return 'লিংকে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা আর ড্যাশ (-) থাকবে।';
  if (slug.length < 3) return 'লিংকের নাম অন্তত ৩ অক্ষরের হতে হবে।';
  if (slug.length > SLUG_MAX) return `লিংকের নাম ${SLUG_MAX} অক্ষরের মধ্যে রাখুন।`;
  if (!/[a-z]/.test(slug)) return 'লিংকে অন্তত একটা ইংরেজি অক্ষর থাকতে হবে।';
  return '';
}

/** The English title the post is first published under. Blogger joins the words with dashes itself. */
export const slugTitle = (slug: string) => slug.split('-').join(' ');

/** The address Blogger should give the post, for showing before it is published. */
export function expectedPostUrl(bloggerUrl: string, slug: string, when = new Date()): string {
  const base = bloggerUrl.replace(/\/+$/, '');
  const mm = String(when.getMonth() + 1).padStart(2, '0');
  return `${base}/${when.getFullYear()}/${mm}/${slug}.html`;
}

/** True when Blogger gave the post the address made from the link name (it may add a number if the name was taken). */
export function urlUsesSlug(url: string | undefined, slug: string): boolean {
  if (!url) return false;
  const last = url.split('?')[0].split('/').pop() || '';
  return last === `${slug}.html` || new RegExp(`^${slug.replace(/-/g, '\\-')}(?:[_-]\\d+)?\\.html$`).test(last);
}
