#!/usr/bin/env node
// Builds blogger/ranna-shikhun-theme.xml from blogger/src (template + CSS + JS + logo).
// Usage: node blogger/tools/build-theme.mjs [--play <Play Store URL>]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const play = args.includes('--play') ? args[args.indexOf('--play') + 1]
  : 'https://play.google.com/store/apps/details?id=com.rannashikhun.app';
const read = (p) => readFileSync(join(root, p), 'utf8');
const css = read('src/theme.css');
const js = read('src/theme.js');
const logo = read('src/logo.datauri.txt').trim();
for (const [name, text] of [['theme.css', css], ['theme.js', js]]) {
  if (text.includes(']]>')) throw new Error(`${name} must not contain "]]>"`);
}
const xml = read('src/theme.template.xml')
  .replace('{{CSS}}', () => css)
  .replace('{{JS}}', () => js)
  .replaceAll('{{LOGO}}', logo)
  .replace('{{PLAY}}', play.replace(/'/g, "\\'"));
if (/\{\{[A-Z]+\}\}/.test(xml)) throw new Error('Unfilled placeholder');
writeFileSync(join(root, 'ranna-shikhun-theme.xml'), xml);
console.log('Wrote blogger/ranna-shikhun-theme.xml', (xml.length / 1024).toFixed(1) + ' KB');
