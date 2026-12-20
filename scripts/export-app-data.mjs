// Copies the public part of the database (recipe list, categories, plans, tips,
// blog posts, site settings and the text of FREE recipes) to the `app-data`
// branch, so the Android app can still show recipes when the database can't
// answer (for example when its free daily read limit is used up).
//
// Premium recipe text is never copied here: the branch is public.
//
// Usage: node scripts/export-app-data.mjs <output-folder> [--full]
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const PROJECT = 'gen-lang-client-0377471276';
const DATABASE = 'ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3';
// The site's public web key (the same one every visitor's browser uses).
const KEY = 'AIzaSyATcZ4IFtvw5qV8W8FUv-NR5ZrlcrpdKSA';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/${DATABASE}/documents`;

const BIG = ['recipes', 'tips', 'blogPosts'];
const SMALL = ['categories', 'subscriptionPlans'];
const DOCS = ['siteSettings/main', 'siteSettings/siteExtras'];
const FULL_EVERY_MS = 20 * 60 * 60 * 1000;

const out = process.argv[2];
const forceFull = process.argv.includes('--full');
if (!out) {
  console.error('usage: export-app-data.mjs <output-folder> [--full]');
  process.exit(2);
}

class Busy extends Error {}

async function call(url, init) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    const body = await res.text();
    if (res.status === 404) return null;
    if (res.status === 429 || /RESOURCE_EXHAUSTED/.test(body)) throw new Busy(body.slice(0, 300));
    if (res.status >= 500 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    throw new Error(`${res.status} ${url.replace(KEY, '…')}: ${body.slice(0, 300)}`);
  }
}

/** Firestore REST value -> plain JSON. Timestamps become {seconds, nanoseconds}, as the app reads them. */
function plain(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) {
    const ms = Date.parse(v.timestampValue);
    const frac = /\.(\d+)Z$/.exec(v.timestampValue);
    const nanos = frac ? Number(frac[1].padEnd(9, '0').slice(0, 9)) : 0;
    return { seconds: Math.floor(ms / 1000), nanoseconds: nanos };
  }
  if ('mapValue' in v) return fields(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain);
  if ('referenceValue' in v) return v.referenceValue.split('/documents/')[1] || v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('bytesValue' in v) return v.bytesValue;
  return null;
}
function fields(f) {
  const o = {};
  for (const [k, v] of Object.entries(f || {})) o[k] = plain(v);
  return o;
}
function row(docJson) {
  const id = docJson.name.split('/').pop();
  return { id, ...fields(docJson.fields) };
}
function ms(t) {
  return t && typeof t.seconds === 'number' ? t.seconds * 1000 + Math.floor(t.nanoseconds / 1e6) : 0;
}
function newestOf(rows, floor = 0) {
  return rows.reduce((m, r) => Math.max(m, ms(r.updatedAt)), floor);
}

async function listAll(name) {
  const rows = [];
  let token = '';
  do {
    const url = `${BASE}/${name}?pageSize=300&key=${KEY}${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
    const j = await call(url);
    for (const d of j?.documents || []) rows.push(row(d));
    token = j?.nextPageToken || '';
  } while (token);
  return rows;
}

async function changedSince(name, sinceMs) {
  const body = {
    structuredQuery: {
      from: [{ collectionId: name }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'updatedAt' },
          op: 'GREATER_THAN',
          value: { timestampValue: new Date(sinceMs).toISOString() },
        },
      },
    },
  };
  const j = await call(`${BASE}:runQuery?key=${KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (j || []).filter((x) => x.document).map((x) => row(x.document));
}

function merge(list, rows) {
  const byId = new Map((list || []).map((r) => [r.id, r]));
  for (const r of rows) byId.set(r.id, r);
  return [...byId.values()];
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

function hash(x) {
  return createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
}

async function main() {
  const catFile = path.join(out, 'catalog.json');
  const contentDir = path.join(out, 'content');
  await mkdir(contentDir, { recursive: true });

  const prev = (await readJson(catFile)) || { version: 1, fullAt: {}, newest: {}, lists: {}, docs: {} };
  const cat = { version: 1, fullAt: { ...prev.fullAt }, newest: { ...prev.newest }, lists: { ...prev.lists }, docs: { ...prev.docs } };
  const now = Date.now();
  const changedRecipes = new Map();
  let fullRecipes = false;

  for (const name of BIG) {
    const full = forceFull || !cat.lists[name] || now - (cat.fullAt[name] || 0) > FULL_EVERY_MS;
    if (full) {
      const rows = await listAll(name);
      cat.lists[name] = rows;
      cat.fullAt[name] = now;
      cat.newest[name] = newestOf(rows);
      if (name === 'recipes') {
        fullRecipes = true;
        rows.forEach((r) => changedRecipes.set(r.id, r));
      }
    } else {
      const since = cat.newest[name] || 0;
      const rows = await changedSince(name, since);
      if (rows.length) {
        cat.lists[name] = merge(cat.lists[name], rows);
        cat.newest[name] = newestOf(rows, since);
        if (name === 'recipes') rows.forEach((r) => changedRecipes.set(r.id, r));
      }
    }
    console.log(`${name}: ${cat.lists[name].length} (${full ? 'full' : 'changes only'})`);
  }
  for (const name of SMALL) {
    cat.lists[name] = await listAll(name);
    console.log(`${name}: ${cat.lists[name].length}`);
  }
  for (const p of DOCS) {
    const j = await call(`${BASE}/${p}?key=${KEY}`);
    cat.docs[p] = j ? fields(j.fields) : null;
  }

  // Free recipe text only. A recipe counts as free only when isPremium is exactly false.
  const free = new Set(cat.lists.recipes.filter((r) => r.isPremium === false).map((r) => r.id));
  let wrote = 0;
  for (const [id, r] of changedRecipes) {
    const file = path.join(contentDir, `${id}.json`);
    if (r.isPremium !== false) {
      await rm(file, { force: true });
      continue;
    }
    const j = await call(`${BASE}/recipes/${encodeURIComponent(id)}/content/detail?key=${KEY}`);
    if (j) {
      await writeFile(file, JSON.stringify(fields(j.fields)));
      wrote++;
    }
  }
  // Remove text for recipes that were deleted or became premium.
  for (const f of await readdir(contentDir)) {
    const id = f.replace(/\.json$/, '');
    if (!free.has(id)) {
      await rm(path.join(contentDir, f), { force: true });
    }
  }
  console.log(`free recipe texts written: ${wrote}, kept: ${free.size}`);

  const sameData = hash({ l: cat.lists, d: cat.docs }) === hash({ l: prev.lists, d: prev.docs });
  if (sameData && !wrote && !fullRecipes) {
    console.log('nothing changed');
    return;
  }
  cat.exportedAt = now;
  await writeFile(catFile, JSON.stringify(cat));
  await writeFile(
    path.join(out, 'version.json'),
    JSON.stringify({ exportedAt: now, fullAt: cat.fullAt, recipes: cat.lists.recipes.length, freeTexts: free.size })
  );
}

main().catch((e) => {
  if (e instanceof Busy) {
    // The database's daily free reads are used up; the next run tries again.
    console.log('Database is over its daily limit right now; leaving the copy as it is.', e.message);
    process.exit(0);
  }
  console.error(e);
  process.exit(1);
});
