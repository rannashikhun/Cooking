/**
 * Recipes from the রান্না শিখুন Blogger site.
 *
 * Free recipes are read whole from the blog's public feed (no Firebase cost).
 * Premium recipes appear on the blog only as a teaser (cover, summary, meta);
 * their full text stays in Firestore at recipes/{id}/content/detail.
 * Post format: docs/BLOGGER_POST_FORMAT.md on the blogger-theme branch.
 */
const Platform = { OS: 'web' };
export const DEFAULT_BLOGGER_URL = 'https://www.rannashikhun.com';
export const PREMIUM_LABEL = 'প্রিমিয়াম';
const ID_RE = /^[a-z][a-z0-9-]{2,59}$/;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function decodeHtml(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, code) => {
        if (code[0] === '#') {
            const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
            return Number.isFinite(n) ? String.fromCodePoint(n) : m;
        }
        return ENTITIES[code.toLowerCase()] ?? m;
    });
}
function text(html) {
    return decodeHtml(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
        .replace(/[ \t\r]+/g, ' ')
        .replace(/\s*\n\s*/g, '\n')
        .trim();
}
function attr(tag, name) {
    const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
    return m ? decodeHtml(m[2] ?? m[3] ?? '') : '';
}
function hasClass(tag, cls) {
    return attr(tag, 'class').split(/\s+/).includes(cls);
}
/** First opening tag of `tagName` that has class `cls`. */
function findTag(html, tagName, cls) {
    const re = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
    let m;
    while ((m = re.exec(html))) {
        if (hasClass(m[0], cls))
            return { tag: m[0], index: m.index };
    }
    return null;
}
/** Inner HTML of the first `tagName.cls` (no nesting of the same tag inside). */
function inner(html, tagName, cls) {
    const t = findTag(html, tagName, cls);
    if (!t)
        return null;
    const start = t.index + t.tag.length;
    const end = html.toLowerCase().indexOf(`</${tagName}>`, start);
    return end < 0 ? html.slice(start) : html.slice(start, end);
}
function allInner(html, tagName, cls) {
    const out = [];
    const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)</${tagName}>`, 'gi');
    let m;
    while ((m = re.exec(html))) {
        const open = m[0].slice(0, m[0].indexOf('>') + 1);
        if (!cls || hasClass(open, cls))
            out.push(m[1]);
    }
    return out;
}
function imgSrc(html, cls) {
    const re = /<img\b[^>]*>/gi;
    let m;
    while ((m = re.exec(html))) {
        if (!cls || hasClass(m[0], cls)) {
            const src = attr(m[0], 'src');
            if (/^https:\/\//i.test(src))
                return src;
        }
    }
    return '';
}
/** Parses one post body. Returns null when it is not a recipe in format 1. */
export function parseRecipeHtml(html) {
    const root = findTag(html, 'div', 'rs-recipe');
    if (!root)
        return null;
    if (attr(root.tag, 'data-rs-format') !== '1')
        return null;
    const id = attr(root.tag, 'data-rs-id').trim().toLowerCase();
    if (!ID_RE.test(id))
        return null;
    const isPremium = attr(root.tag, 'data-premium') === 'true';
    const body = html.slice(root.index);
    const meta = {};
    const metaHtml = inner(body, 'ul', 'rs-meta') || '';
    const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = liRe.exec(metaHtml))) {
        const key = attr(m[0].slice(0, m[0].indexOf('>') + 1), 'data-key');
        const v = inner(m[1], 'span', 'rs-v');
        if (key && v != null)
            meta[key] = text(v);
    }
    let content = null;
    if (!isPremium) {
        const ingredients = allInner(inner(body, 'ul', 'rs-ingredients') || '', 'li').map(text).filter(Boolean);
        const stepsHtml = (() => {
            const t = findTag(body, 'ol', 'rs-steps');
            if (!t)
                return '';
            const start = t.index + t.tag.length;
            const end = body.toLowerCase().lastIndexOf('</ol>');
            return end > start ? body.slice(start, end) : body.slice(start);
        })();
        const steps = [];
        const stepImages = [];
        for (const part of stepsHtml.split(/<li\b(?=[^>]*\brs-step\b)/i).slice(1)) {
            const title = text(inner(part, 'h3', 'rs-step-title') || '');
            const body2 = text(inner(part, 'p', 'rs-step-text') || '');
            if (!title && !body2)
                continue;
            steps.push(title ? `[[${title}]] ${body2}` : body2);
            stepImages.push(imgSrc(part, 'rs-step-img'));
        }
        const tip = text(inner(body, 'p', 'rs-tip-text') || '');
        content = { ingredients, steps, stepImages, chefTip: tip };
    }
    return {
        id,
        isPremium,
        summary: text(inner(body, 'p', 'rs-summary') || ''),
        cover: imgSrc(body, 'rs-cover') || imgSrc(body),
        meta,
        content,
    };
}
function fromEntry(e) {
    const parsed = parseRecipeHtml(e.content?.$t || '');
    if (!parsed)
        return null;
    const labels = (e.category || []).map((c) => (c.term || '').trim()).filter(Boolean);
    const category = labels.find((l) => l !== PREMIUM_LABEL) || 'অন্যান্য';
    return {
        ...parsed,
        // A post labelled প্রিমিয়াম is premium even if its body forgot to say so.
        isPremium: parsed.isPremium || labels.includes(PREMIUM_LABEL),
        content: parsed.isPremium || labels.includes(PREMIUM_LABEL) ? null : parsed.content,
        postId: (e.id?.$t || '').split('post-').pop() || '',
        title: decodeHtml(e.title?.$t || '').trim(),
        category,
        url: (e.link || []).find((l) => l.rel === 'alternate')?.href || '',
        published: Date.parse(e.published?.$t || '') || 0,
        updated: Date.parse(e.updated?.$t || '') || 0,
    };
}
let jsonpSeq = 0;
/** The browser can't read the feed directly (no CORS), so the web preview uses Blogger's script form. */
function jsonp(url) {
    return new Promise((resolve, reject) => {
        const name = `__rsFeed${Date.now()}_${jsonpSeq++}`;
        const w = globalThis;
        const doc = globalThis.document;
        const s = doc.createElement('script');
        const done = () => {
            delete w[name];
            s.remove();
            clearTimeout(timer);
        };
        const timer = setTimeout(() => {
            done();
            reject(new Error('timeout'));
        }, 20000);
        w[name] = (data) => {
            done();
            resolve(data);
        };
        s.onerror = () => {
            done();
            reject(new Error('network'));
        };
        s.src = `${url}&alt=json-in-script&callback=${name}`;
        doc.head.appendChild(s);
    });
}
async function getPage(base, start, size) {
    const url = `${base.replace(/\/+$/, '')}/feeds/posts/default?max-results=${size}&start-index=${start}`;
    let data;
    if (Platform.OS === 'web') {
        data = await jsonp(url);
    }
    else {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        try {
            const res = await fetch(`${url}&alt=json`, { signal: ctrl.signal });
            if (!res.ok)
                throw new Error(`feed ${res.status}`);
            data = await res.json();
        }
        finally {
            clearTimeout(timer);
        }
    }
    return (data?.feed?.entry || []);
}
/** Every recipe post on the blog, newest first. Throws when the blog can't be reached. */
export async function fetchBloggerRecipes(base = DEFAULT_BLOGGER_URL) {
    const size = 150;
    const out = [];
    const seen = new Set();
    for (let page = 0; page < 20; page++) {
        const entries = await getPage(base, 1 + page * size, size);
        for (const e of entries) {
            const r = fromEntry(e);
            if (r && !seen.has(r.id)) {
                seen.add(r.id);
                out.push(r);
            }
        }
        if (entries.length < size)
            break;
    }
    return out;
}
const DIETS = ['ভেজ', 'নন-ভেজ'];
const LEVELS = ['সহজ', 'মাঝারি', 'কঠিন'];
export function dietOf(v) {
    return DIETS.includes(v) ? v : 'নন-ভেজ';
}
export function levelOf(v) {
    return LEVELS.includes(v) ? v : 'সহজ';
}
/** For matching a blog teaser to a Firestore recipe by name. */
export function titleKey(s) {
    return (s || '').replace(/[\s()।,.!?:;'"“”‘’\-–—]+/g, '').toLowerCase();
}
