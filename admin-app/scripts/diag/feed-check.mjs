// Temporary check: does the phone app's parser read every post on the blog?
import { readFileSync } from 'node:fs';
const { parseRecipeHtml } = await import(process.argv[2]);
const base = 'https://www.rannashikhun.com';
let all = [];
for (let s = 1; ; s += 150) {
  const r = await fetch(`${base}/feeds/posts/default?max-results=150&start-index=${s}&alt=json`);
  const j = await r.json();
  const e = j.feed.entry || [];
  all = all.concat(e);
  if (e.length < 150) break;
}
console.log('posts', all.length);
for (const e of all) {
  const html = e.content.$t;
  const labels = (e.category || []).map((c) => c.term).join('|');
  let p = null, err = '';
  try { p = parseRecipeHtml(html); } catch (x) { err = String(x); }
  const root = (html.match(/<div[^>]*rs-(recipe|article|post)[^>]*>/) || [''])[0];
  console.log(JSON.stringify({ t: e.title.$t, pub: e.published.$t, labels, ok: !!p, id: p?.id, prem: p?.isPremium, ing: p?.content?.ingredients?.length, steps: p?.content?.steps?.length, cover: (p?.cover || '').slice(0, 60), err, root: root.slice(0, 220), len: html.length }));
}
const want = process.env.DUMP || '';
for (const e of all) if (want && e.title.$t.includes(want)) console.log('DUMP', e.content.$t.slice(0, 6000));
