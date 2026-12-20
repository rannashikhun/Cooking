# রান্না শিখুন — Blogger post format (version 1)

Every recipe on the রান্না শিখুন Blogger site is one Blogger post whose body
follows this exact HTML shape. Three programs depend on it:

1. **The Blogger theme** (`blogger/ranna-shikhun-theme.xml`) styles it and builds
   the PC sidebar table of contents, the "এক নজরে" card, ingredient ticks and
   related recipes from it.
2. **The Android app** reads free recipes from the blog's public JSON feed and
   parses this HTML.
3. **The future admin software** writes posts in this shape through the
   Blogger API (`blogger/tools/recipe-to-blogger.mjs` is a reference writer).

Do not hand-edit the structure in the Blogger editor's "Compose" view; it
rewrites HTML. Use the "HTML view" or the API.

---

## 1. Post fields (outside the body)

| Blogger field | Rule |
|---|---|
| Title | The recipe name, plain text, e.g. `রেস্টুরেন্ট স্টাইলে এগ চিলি`. |
| Labels | **Exactly one category label** (e.g. `চাইনিজ রেসিপি`, `মাছের রেসিপি`) — the theme shows labels as categories. Premium recipes also get the label `প্রিমিয়াম`. No other labels. |
| Search description | The summary (same text as `.rs-summary`), ≤150 characters if possible. |
| Permalink | Optional custom permalink = the recipe id (`egg-chilli.html`). Not relied on by the app. |
| Comments | Allowed. |

Kinds of post: the body's root `data-rs-type` says what it is: `recipe`
(this document), `tip` or `blog`. Tips and blog articles are normal posts with
the label `টিপস` or `ব্লগ` and a root `<div class="rs-article" data-rs-type="tip">`
(free HTML inside); the app may ignore them.

## 2. Recipe id

- Attribute `data-rs-id` on the root element. **Stable forever**: never change it,
  even when the title changes, because the app stores favorites, history and
  ad-unlock records by it.
- Format: lowercase ASCII `a-z`, `0-9` and `-`, 3–60 characters, starts with a letter.
  Regex: `^[a-z][a-z0-9-]{2,59}$`.
- Recipes that already exist keep their current id: the `public/imports/<slug>`
  folder name for imported ones (e.g. `egg-chilli`), or the Firestore `recipes/{id}`
  document id lowercased when it already matches the regex. New recipes: an English
  slug of the dish (`chingri-malai-curry`), add `-2`, `-3` … if taken.
- The app matches a Blogger recipe to a Firestore premium recipe by this id.

## 3. Body HTML

```html
<div class="rs-recipe" data-rs-type="recipe" data-rs-format="1" data-rs-id="egg-chilli" data-premium="false">
  <img class="rs-cover" src="https://…/00-cover.jpg" alt="রেস্টুরেন্ট স্টাইলে এগ চিলি" />
  <p class="rs-summary">ভাজা ডিম, পেঁয়াজ আর ক্যাপসিকাম ঝাল-মিষ্টি সসে মাখানো।</p>
  <ul class="rs-meta">
    <li data-key="cookTime"><b>রান্নার সময়:</b> <span class="rs-v">২০ মিনিট</span></li>
    <li data-key="servings"><b>পরিবেশন:</b> <span class="rs-v">২-৩ জন</span></li>
    <li data-key="difficulty"><b>কাঠিন্য:</b> <span class="rs-v">সহজ</span></li>
    <li data-key="cuisine"><b>ধরন:</b> <span class="rs-v">চাইনিজ</span></li>
    <li data-key="dietType"><b>খাবার:</b> <span class="rs-v">নন-ভেজ</span></li>
  </ul>

  <h2 class="rs-h" id="rs-ingredients">উপকরণ</h2>
  <ul class="rs-ingredients">
    <li>ডিম</li>
    <li>পেঁয়াজ</li>
  </ul>

  <h2 class="rs-h" id="rs-steps">রান্নার ধাপ</h2>
  <ol class="rs-steps">
    <li class="rs-step" id="rs-step-1">
      <h3 class="rs-step-title">ডিম ফেটিয়ে নিন</h3>
      <img class="rs-step-img" src="https://…/01-eggs.jpg" alt="ধাপ ১" />
      <p class="rs-step-text">একটি বাটিতে ৪টি ডিম ভেঙে এক চিমটি লবণ দিয়ে ভালো করে ফেটিয়ে নিন।</p>
    </li>
    <!-- more .rs-step … -->
  </ol>

  <div class="rs-tip">
    <h2 class="rs-h">রাঁধুনির টিপস</h2>
    <p class="rs-tip-text">ডিম বেশি শক্ত করে ভাজবেন না।</p>
  </div>
</div>
```

### Rules

| Part | Required | Rule |
|---|---|---|
| `div.rs-recipe` | yes | The only top-level element. Attributes: `data-rs-type="recipe"`, `data-rs-format="1"`, `data-rs-id`, `data-premium` = `"true"` or `"false"`. |
| `img.rs-cover` | yes | First element, so Blogger uses it as the post thumbnail in feeds. `src` is an `https://` image URL (best: uploaded to Blogger, `blogger.googleusercontent.com`). 4:3 or 16:9, ≥1200px wide. |
| `p.rs-summary` | yes | 1–2 sentences, plain text. |
| `ul.rs-meta > li[data-key]` | yes (keys may be missing) | Known keys: `cookTime`, `prepTime`, `servings`, `difficulty` (`সহজ` / `মাঝারি` / `কঠিন`), `cuisine`, `dietType` (`ভেজ` / `নন-ভেজ`). Value = text of `span.rs-v`. Ignore unknown keys. The `<b>` label is for readers only. |
| `ul.rs-ingredients > li` | free: yes; premium: no | One key ingredient per item, **no amounts** (amounts go inside the steps). Plain text. |
| `ol.rs-steps > li.rs-step` | free: yes; premium: no | In order. `id="rs-step-N"` (N from 1). |
| `h3.rs-step-title` | yes in new posts | Short step name for the table of contents. Old recipes without titles: omit the `h3`; readers show "ধাপ N". |
| `img.rs-step-img` | optional | 0 or 1 per step, `https://` URL. The last step should have the serving photo. |
| `p.rs-step-text` | yes | Plain text; may contain `<b>` only. Amounts are written here. |
| `div.rs-tip` | optional | Chef's tip; text in `p.rs-tip-text`. |
| `a.rs-app-btn` | premium only | See below. |

Text is plain text with HTML escaping (`&amp;`, `&lt;`, `&gt;`, `&quot;`). No inline
styles, no scripts, no YouTube embeds, no other elements inside `.rs-recipe`.
Parsers read `textContent` and ignore whitespace between elements.

### Premium recipes on the web

Premium recipes show only a teaser on Blogger. Body = root with
`data-premium="true"`, `img.rs-cover`, `p.rs-summary`, `ul.rs-meta`, then:

```html
  <div class="rs-premium-box">
    <p class="rs-premium-text">এটি একটি প্রিমিয়াম রেসিপি। পুরো উপকরণ আর ধাপগুলো রান্না শিখুন অ্যাপে দেখুন।</p>
    <a class="rs-app-btn" href="https://play.google.com/store/apps/details?id=com.rannashikhun.app&amp;referrer=utm_source%3Dblogger%26utm_content%3Degg-chilli">পুরো রেসিপি অ্যাপে দেখুন</a>
  </div>
```

No `.rs-ingredients`, `.rs-steps` or `.rs-tip` in premium posts. The full premium
recipe stays in Firestore for the app. Labels: category + `প্রিমিয়াম`.

## 4. Reading posts (for the app)

The blog's public feeds need no API key:

- All posts, newest first:
  `https://BLOG.blogspot.com/feeds/posts/default?alt=json&max-results=50&start-index=1`
  (page with `start-index` = 1, 51, 101 … until `feed.entry` is missing).
- One category: `https://BLOG.blogspot.com/feeds/posts/default/-/<label, URL-encoded>?alt=json`
- Search: `…/feeds/posts/default?alt=json&q=<words>`
- One post: `…/feeds/posts/default/<postId>?alt=json`

In each `entry`: `title.$t` (title), `content.$t` (body HTML), `category[].term`
(labels), `link[rel=alternate].href` (web URL), `published.$t`, `updated.$t`,
`media$thumbnail.url` (small cover; replace `/s72-c/` with `/s1200/` for a large
one), `id.$t` ends with `post-<postId>`.

Parse `content.$t`: find `.rs-recipe`, check `data-rs-format="1"`, read `data-rs-id`
and `data-premium`. The app should show free recipes (`data-premium="false"`) from
Blogger and keep premium ones from Firestore. Category = the label that is not
`প্রিমিয়াম`. Cache by `data-rs-id` + `updated.$t`.

Feeds are cached by Google for a few minutes; a new post can take that long to show.

## 5. Writing posts (for the admin software)

- Blogger API v3, `POST https://www.googleapis.com/blogger/v3/blogs/{blogId}/posts/`
  with OAuth scope `https://www.googleapis.com/auth/blogger`, body
  `{ "title", "content", "labels": [...] }`; `?isDraft=true` to save a draft.
- Update: `PUT …/posts/{postId}` (keep the same `data-rs-id`).
- The API cannot upload images. Upload images first to a stable `https://` host
  and put their URLs in the HTML. Uploading through the Blogger editor puts them on
  `blogger.googleusercontent.com`, which is the safest host.
- Reference writer: `node blogger/tools/recipe-to-blogger.mjs <recipe.json> --id <id> --images <baseUrl>`
  turns a site `public/imports/<slug>/recipe.json` into this HTML.

## 6. Changes to this format

Bump `data-rs-format` only for changes that old readers cannot ignore. Adding a
new `data-key` in `.rs-meta` or a new optional element is not a format change.
