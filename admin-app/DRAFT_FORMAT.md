# Draft recipes for the app admin ("খসড়া রেসিপি")

Drafts written from cooking videos appear in both admin apps (Windows and Android) under **খসড়া রেসিপি**.
The admin opens one, checks it, presses **সেভ করে সাইট ও অ্যাপে পাঠান**, and it becomes a recipe.

## Where

- Repository `rannashikhun/cooking`, branch **`recipe-drafts`** (an orphan branch with only `drafts/`; pushing
  there starts no build and no site deploy). Never put drafts on `main`.
- One folder per draft: `drafts/<slug>/`, holding `recipe.json` and the pictures.
- One list: `drafts/index.json`. A draft that is not in the list is not shown.
- The admin app reads `https://raw.githubusercontent.com/rannashikhun/cooking/recipe-drafts/drafts/...`.
  GitHub caches these for up to 5 minutes, so a new draft can take a few minutes to show.
- The repository is **public**: anyone can read a draft on GitHub, premium text included, until it is removed.

`slug`: lowercase English letters, digits and `-`, 3 to 60 characters, starting and ending with a letter or digit
(`^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$`). Use a new slug for every draft and never reuse one: a slug that was
deleted or imported stays hidden for good.

## `drafts/index.json`

An array, one entry per draft (order doesn't matter; the app shows the newest `addedAt` first):

```json
[
  {
    "slug": "egg-chilli",
    "title": "রেস্টুরেন্ট স্টাইলে এগ চিলি",
    "isPremium": false,
    "coverImage": "00-cover.jpg",
    "addedAt": "2026-12-23T03:00:00Z"
  }
]
```

`title` and `isPremium` must match `recipe.json`. `coverImage` is the list thumbnail.

## `drafts/<slug>/recipe.json` (UTF-8)

```json
{
  "title": "রেস্টুরেন্ট স্টাইলে এগ চিলি",
  "subtitle": "ভাজা ডিম, পেঁয়াজ আর ক্যাপসিকাম ঝাল-মিষ্টি সসে মাখানো।",
  "category": "চাইনিজ রেসিপি",
  "cookTime": "২০ মিনিট",
  "prepTime": "১০ মিনিট",
  "servings": "২-৩ জন",
  "difficulty": "সহজ",
  "cuisine": "চাইনিজ",
  "dietType": "নন-ভেজ",
  "isPremium": false,
  "coverImage": "00-cover.jpg",
  "ingredients": ["৪টি ডিম", "১টি বড় পেঁয়াজ"],
  "steps": [
    { "title": "ডিম ফেটানো", "text": "একটি বাটিতে ৪টি ডিম ভেঙে এক চিমটি লবণ দিয়ে ফেটিয়ে নিন।", "image": "01-eggs.jpg" },
    { "title": "", "text": "প্যানে তেল গরম করে ডিম ঢেলে দিন।", "image": "" }
  ],
  "chefTip": "পেঁয়াজ আর ক্যাপসিকাম বেশি আঁচে অল্প সময় ভাজুন।"
}
```

| Field | Rule |
|---|---|
| `title` | Required, 2 to 140 characters. If a recipe with exactly this title already exists, the draft is hidden. |
| `subtitle` | Up to 260 characters. Needed to post (it is the blog summary). |
| `category` | Exactly one of the app's category names (read them from Firestore, below). Needed to post. |
| `cookTime`, `prepTime` | Up to 40 characters each, Bangla digits, e.g. `"২০ মিনিট"`. |
| `servings` | Up to 30 characters, e.g. `"৪ জন"`. |
| `difficulty` | `"সহজ"`, `"মাঝারি"` or `"কঠিন"` (anything else becomes সহজ). |
| `cuisine` | Up to 40 characters, e.g. `"বাংলাদেশি"`. |
| `dietType` | `"ভেজ"` or `"নন-ভেজ"`. |
| `isPremium` | `true` for premium (full text stays in Firebase, blog gets a teaser), `false` for free (all on the blog). |
| `coverImage` | File name in the folder (or a full `https://` link). Needed to post. |
| `ingredients` | Up to 40 strings. A free recipe needs at least one. |
| `steps` | Up to 40 items `{ "title", "text", "image" }`. `title` may be `""`; `image` is a file name or `""`. A free recipe needs at least one step with text. A plain string is also accepted as a step's text. |
| `chefTip` | Up to 1200 characters. |

Featured is never set from a draft.

### Pictures

- JPEG is best (PNG and WebP also work). Names are relative to the draft folder; keep them plain ASCII, e.g. `00-cover.jpg`, `01-eggs.jpg`.
- Cover: longest side 1000 px or less, file 240 KB or less.
- Step pictures: longest side 800 px or less, file 60 KB or less each, all step pictures together 650 KB or less
  (the recipe text and step pictures share one database document of about 1 MB).
- The admin app shrinks anything bigger when the draft is opened, but pictures prepared to these sizes look better
  and open faster. A picture that can't be loaded is left out and the admin is told.

### Category names

The current names can be read without signing in:
`https://firestore.googleapis.com/v1/projects/ranna-shikhun-app/databases/(default)/documents/categories?mask.fieldPaths=name&mask.fieldPaths=isActive`

## What the admin app does with a draft

- **খুলুন**: loads the text, downloads and shrinks the pictures, fills the recipe editor.
- **সেভ করে সাইট ও অ্যাপে পাঠান**: saves it as a recipe in Firebase, then opens the blog step (free: the whole
  recipe; premium: a teaser with "পুরো রেসিপি অ্যাপে দেখুন"). Once saved, the draft leaves the list.
- **মুছুন**: hides the draft from the list (remembered in Firebase). The files stay on GitHub; remove them from the
  branch when convenient.

## Recipes taken off the app and the site ("খসড়া করুন")

From **রেসিপি** (or the recipe editor) an admin can make any recipe a draft. Its blog post goes back to draft
(off the site and the app's free feed), and the whole recipe moves into the admin-only `recycleBin` collection
(ids `hide-<recipeId>` plus `hidc-<recipeId>-<n>` parts), so it leaves the app's premium list after the next catalog
refresh ("অ্যাপে এখনই পাঠান"). It is listed under **খসড়া রেসিপি → সরিয়ে রাখা রেসিপি**; saving it puts it back under
the same id, and "সাইট ও অ্যাপে পাঠান" publishes the same blog post again.

**মুছুন** on a recipe deletes it for good and moves its blog post to Blogger's trash, after a confirmation.
Dismissed GitHub drafts are remembered as `recycleBin/skip-<slug>`.

# Draft tips and blog posts ("খসড়া টিপস ও ব্লগ")

Same branch (`recipe-drafts`), next to the recipe drafts. The admin opens **খসড়া টিপস ও ব্লগ**, looks at one
(**দেখুন**, where every field can be changed) or presses **প্রকাশ করুন** straight from the list; after one
question it is published in the app. The phones get it at the next catalog refresh, or at once after
**অ্যাপে এখনই পাঠান**. Nothing goes to Blogger.

```
drafts/tips/index.json            [{ "slug", "title", "category", "coverImage", "addedAt" }]
drafts/tips/<slug>/tip.json
drafts/tips/<slug>/cover.jpg
drafts/blog/index.json            [{ "slug", "title", "category", "coverImage", "addedAt" }]
drafts/blog/<slug>/post.json
drafts/blog/<slug>/cover.jpg
```

- `slug`: the same rule as recipe slugs; start tips with `tip-` and blog posts with `blog-`. The slug becomes the
  Firestore id (`tips/<slug>`, `blogPosts/<slug>`), so a published draft leaves the list by itself and can't be
  published twice. Never reuse a slug.
- A draft that is not in its `index.json` is not shown. `title` in the index is only for the list.
- `addedAt`: ISO time, newest first.

### `tip.json`

```json
{
  "title": "ডাল তাড়াতাড়ি সেদ্ধ করার কৌশল",
  "category": "রান্নার কৌশল",
  "summary": "এক-দুই লাইনের সারাংশ।",
  "content": "১. প্রথম কথা।\n\n২. দ্বিতীয় কথা।",
  "readTime": "২ মিনিট পাঠ",
  "coverImage": "cover.jpg"
}
```

### `post.json`

```json
{
  "title": "শীতের পিঠা",
  "excerpt": "তালিকায় দেখানো ছোট বিবরণ।",
  "content": "প্রথম অনুচ্ছেদ।\n\nদ্বিতীয় অনুচ্ছেদ।",
  "coverImage": "cover.jpg",
  "authorName": "রান্না শিখুন",
  "category": "উৎসবের রান্না",
  "readTime": "৩ মিনিট পাঠ"
}
```

| Field | Tip | Blog |
|---|---|---|
| `title` | required, 2 to 140 characters | required, 2 to 160 |
| `summary` / `excerpt` | up to 300 | up to 320 |
| `content` | required, up to 5,000; plain text, a blank line between paragraphs | required, up to 8,000 |
| `category` | up to 50 (free text; the app makes its filter chips from these) | up to 50 |
| `readTime` | up to 30, e.g. `"২ মিনিট পাঠ"` | up to 30 |
| `authorName` | not used | up to 80 (default `"রান্না শিখুন"`) |
| `coverImage` | file name in the folder (or `https://` link) | same; needed for the blog card |

Longer text is cut to the limit when opened (the admin is told). `isPublished` in the files is ignored: publishing
always makes it visible.

Pictures: JPEG, about 1200x700, 200 KB or less (bigger ones are shrunk when opened). A blog picture shows in the
app now. A tip picture is saved only after the phone app's patch `handoff/mobile-tip-images.patch` and its rule are
in; before that, tips are published without the picture.

**মুছুন** (admin) hides a draft from the list (remembered as `recycleBin/skiptip-<slug>` or `skipblog-<slug>`).
The files stay on GitHub.
