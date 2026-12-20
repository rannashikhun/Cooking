#!/usr/bin/env node
// Turns a রান্না শিখুন recipe (public/imports/<slug>/recipe.json shape) into
// Blogger post HTML that follows docs/BLOGGER_POST_FORMAT.md (format 1).
//
// Usage:
//   node blogger/tools/recipe-to-blogger.mjs <recipe.json> --id <recipe-id> \
//        --images <https base URL for the recipe's image files> [--premium | --free] [--json]
//
// Prints the body HTML, or with --json a {title, labels, content} object that
// can be sent to the Blogger API as is.

import { readFileSync } from 'node:fs';

const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.rannashikhun.app';
const ID_RE = /^[a-z][a-z0-9-]{2,59}$/;
const META = [
  ['cookTime', 'রান্নার সময়'],
  ['prepTime', 'প্রস্তুতির সময়'],
  ['servings', 'পরিবেশন'],
  ['difficulty', 'কাঠিন্য'],
  ['cuisine', 'ধরন'],
  ['dietType', 'খাবার'],
];

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

function imageUrl(name, base) {
  if (!name) return '';
  if (/^https:\/\//.test(name)) return name;
  if (!base) throw new Error(`Image "${name}" needs --images <base URL>`);
  return base.replace(/\/+$/, '') + '/' + String(name).replace(/^\/+/, '');
}

export function recipeToBloggerHtml(recipe, { id, imagesBase = '', premium } = {}) {
  if (!ID_RE.test(id || '')) throw new Error(`Bad recipe id "${id}" (need ${ID_RE})`);
  const isPremium = premium ?? Boolean(recipe.isPremium);
  const out = [];
  out.push(
    `<div class="rs-recipe" data-rs-type="recipe" data-rs-format="1" data-rs-id="${id}" data-premium="${isPremium}">`,
  );
  const cover = imageUrl(recipe.coverImage || recipe.imageUrl, imagesBase);
  if (!cover) throw new Error('Recipe has no cover image');
  out.push(`  <img class="rs-cover" src="${esc(cover)}" alt="${esc(recipe.title)}" />`);
  out.push(`  <p class="rs-summary">${esc(recipe.subtitle || '')}</p>`);
  const meta = META.filter(([k]) => recipe[k]).map(
    ([k, label]) => `    <li data-key="${k}"><b>${label}:</b> <span class="rs-v">${esc(recipe[k])}</span></li>`,
  );
  out.push('  <ul class="rs-meta">', ...meta, '  </ul>');

  if (isPremium) {
    const href = `${PLAY_URL}&referrer=${encodeURIComponent(`utm_source=blogger&utm_content=${id}`)}`;
    out.push(
      '  <div class="rs-premium-box">',
      '    <p class="rs-premium-text">এটি একটি প্রিমিয়াম রেসিপি। পুরো উপকরণ আর ধাপগুলো রান্না শিখুন অ্যাপে দেখুন।</p>',
      `    <a class="rs-app-btn" href="${esc(href)}">পুরো রেসিপি অ্যাপে দেখুন</a>`,
      '  </div>',
    );
  } else {
    const ingredients = (recipe.ingredients || []).map((i) => `    <li>${esc(i)}</li>`);
    out.push('', '  <h2 class="rs-h" id="rs-ingredients">উপকরণ</h2>', '  <ul class="rs-ingredients">', ...ingredients, '  </ul>');
    out.push('', '  <h2 class="rs-h" id="rs-steps">রান্নার ধাপ</h2>', '  <ol class="rs-steps">');
    (recipe.steps || []).forEach((step, i) => {
      const s = typeof step === 'string' ? { text: step } : step;
      const n = i + 1;
      out.push(`    <li class="rs-step" id="rs-step-${n}">`);
      if (s.title) out.push(`      <h3 class="rs-step-title">${esc(s.title)}</h3>`);
      const img = imageUrl(s.image, imagesBase);
      if (img) out.push(`      <img class="rs-step-img" src="${esc(img)}" alt="ধাপ ${bn(n)}" />`);
      out.push(`      <p class="rs-step-text">${esc(s.text)}</p>`, '    </li>');
    });
    out.push('  </ol>');
    const tip = recipe.chefTip || recipe.tip;
    if (tip) {
      out.push(
        '',
        '  <div class="rs-tip">',
        '    <h2 class="rs-h">রাঁধুনির টিপস</h2>',
        `    <p class="rs-tip-text">${esc(tip)}</p>`,
        '  </div>',
      );
    }
  }
  out.push('</div>');
  return out.join('\n');
}

export function recipeToBloggerPost(recipe, opts) {
  const isPremium = opts.premium ?? Boolean(recipe.isPremium);
  const labels = [recipe.category].filter(Boolean);
  if (isPremium) labels.push('প্রিমিয়াম');
  return { title: recipe.title, labels, content: recipeToBloggerHtml(recipe, opts) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--') && !['--id', '--images'].includes(args[args.indexOf(a) - 1]));
  const opt = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  if (!file) {
    console.error('Usage: recipe-to-blogger.mjs <recipe.json> --id <id> --images <base URL> [--premium] [--json]');
    process.exit(1);
  }
  const recipe = JSON.parse(readFileSync(file, 'utf8'));
  const opts = {
    id: opt('--id'),
    imagesBase: opt('--images') || '',
    premium: args.includes('--premium') ? true : args.includes('--free') ? false : undefined,
  };
  const result = args.includes('--json')
    ? JSON.stringify(recipeToBloggerPost(recipe, opts), null, 2)
    : recipeToBloggerHtml(recipe, opts);
  process.stdout.write(result + '\n');
}
