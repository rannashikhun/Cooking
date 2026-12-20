# রান্না শিখুন — Blogger version

- `ranna-shikhun-theme.xml` — the built theme. Blogger → Theme → ⋮ → Restore / Edit HTML → paste.
- `src/` — theme source (template, CSS, JS, logo). Edit here, then run
  `node blogger/tools/build-theme.mjs` to rebuild the XML.
- `tools/recipe-to-blogger.mjs` — turns a site `recipe.json` into a Blogger post
  (format in `docs/BLOGGER_POST_FORMAT.md`).
- `samples/` — example post bodies (free + premium).

## Setup after applying the theme
1. Labels: one category label per recipe; premium recipes also `প্রিমিয়াম`; tips `টিপস`; blog `ব্লগ`.
2. Pages (Blogger → Pages) with these permalinks: `about`, `contact`, `privacy-policy`
   (AdSense asks for them).
3. Ads: Layout → the five gadgets named "বিজ্ঞাপন: …" → paste the AdSense ad unit code.
   Empty gadgets show nothing. AdSense Auto ads also work (code in Blogger → Earnings).
4. Settings → Posts: posts on main page = 12.
