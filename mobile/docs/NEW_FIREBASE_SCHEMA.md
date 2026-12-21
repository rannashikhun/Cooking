# New Firebase project `ranna-shikhun-app`


> **2026-12-21:** অ্যাপে আর কিছু কেনা যায় না। Play Billing, `appMemberships`, `playPurchases`, `plans`-এর Play ফিল্ড আর নিচের ভবিষ্যৎ নকশার Play অংশ এখন বাদ। প্রিমিয়াম চালু হয় শুধু অ্যাডমিন হাতে `users/{uid}`-এর subscriptionPlan/Status/ExpiresAt বসালে (পেমেন্ট হয় আলাদা সাইটে, `subscriptionOrders`-এ)। নতুন appConfig ফিল্ড: `showPremiumTab`, `bloggerUrl`, `catalogRefreshDays`, `ads` (বিস্তারিত `APP_SETTINGS.md`)। এগুলো `firebase/firestore.rules`-এ যোগ আছে, পাবলিশ হয়নি।
## Phase 1 (now, free Spark plan) — what is live

Status 2026-12-20. Google could not take the owner's card for the Blaze plan, so the
project runs on the free **Spark** plan for now. That means no Cloud Functions and no
Storage bucket yet, so phase 1 keeps the **old layout**:

- Same collection and field names as the old project (`users`, `recipes` +
  `recipes/{id}/content/detail` + `recipes/{id}/comments`, `categories`, `tips`,
  `blogPosts`, `subscriptionPlans`, `subscriptionOrders`, `appConfig/main`,
  `siteSettings/*`, `adUnlocks`, `directThreads` + `messages`, `recycleBin`,
  `users/{uid}/notifications`). Admin rights come from the `role` field in `users/{uid}`.
- Pictures stay inside the documents (base64 / site paths), as before.
- Firestore: the `(default)` database, region `asia-south1`.
- Rules: `mobile/firebase/firestore.rules` = the old project's live rules plus
  `appMemberships` (owner read only), `playPurchases` (closed) and the app's
  `appConfig/main` fields (`adsEnabled`, `recipeFont`, `recipeFontSize`,
  `showMembershipTab`, `showCategoryBar`, `guestFreeLimit` 0-100,
  `adUnlocksPerDay` 0-20). Published 2026-12-20.
- Data: all 29 sign-in accounts (same uid and password) and all 122 documents were
  copied from the old project on 2026-12-20. The website and the old software still
  write to the old project, so copy again just before the final switch.
- The Android app (`mobile/src/lib/config.ts`) points here. Google sign-in still uses
  the old project's web client id, which this project trusts.
- The new app admin software should read and write this same phase-1 layout.

The v2 plan below (catalog documents, stats, functions-only writes, Storage pictures,
rules in `mobile/firebase/firestore.v2-blaze.rules`) starts once Blaze is on.

---

# Phase 2 (with Blaze) — data plan (v2)

Status: **in progress**, 2026-12-20. Project `ranna-shikhun-app` exists; rules for v2: `mobile/firebase/firestore.v2-blaze.rules`. The live website and the old Windows software still use the old
project (`gen-lang-client-0377471276`, named database `ai-studio-4db24193-…`). That old
database is an AI Studio "free tier database": it stops at the daily free read quota and
cannot go past it even with billing. Nothing moves off it without the owner's yes.

Who uses the new project:

- **Android app** (`mobile/`, package `com.rannashikhun.app`).
- **New app admin software** (channel অ্যাপ-অ্যাডমিন-সফটওয়্যার): dashboard + every customisation,
  later the Blogger auto-post.
- Later, maybe: the Blogger site only links to the app; it does not read Firebase.

## Project settings

| Item | Value |
|---|---|
| Project id | chosen at creation (written in `mobile/src/lib/config.ts`) |
| Plan | Blaze (pay as you go) with a small budget alert — needed for Cloud Functions, the Storage bucket and to go past 50k reads a day |
| Firestore | `(default)` database, Native mode, region `asia-south1` (Mumbai) |
| Storage | default bucket, same region; all pictures live here (no base64 in documents) |
| Auth | Google + Email/Password; authorised domain `rannashikhun.github.io` |
| Apps | Android `com.rannashikhun.app` (+ SHA-1 of every signing key), Web app (app web preview + admin software) |
| Functions | region `asia-south1` (`mobile/functions`) |

## Reading rules of thumb (keep reads low)

1. Lists come from **one summary document**, not from the whole collection:
   `catalog/recipes`, `catalog/home`. A Cloud Function rebuilds them when a recipe,
   category, tip or plan changes. One app start = a few reads, not hundreds.
2. Full recipe text is read only when a recipe is opened (`recipes/{id}/content/detail`).
3. Pictures are Storage URLs (Storage downloads are not Firestore reads).
4. Counters (views, users, members, income) are kept by functions in `stats/*`, so the
   dashboard reads a handful of documents.
5. The app keeps its phone cache and only re-reads `catalog/*` when `catalog/version` changes.

## Collections

Field names follow the old ones wherever they mean the same thing, so the old data copies
across without guessing.

### Settings

| Path | Read | Write | Holds |
|---|---|---|---|
| `config/app` | everyone | admin | Everything the app's look and switches read today from `appConfig/main` (colours, logo, homeSections, banners, notices, maintenance, appUpdate, purchasesEnabled, adsEnabled, recipeFont, recipeFontSize, showMembershipTab, showCategoryBar, guestFreeLimit, adUnlocksPerDay) |
| `config/site` | everyone | admin | Old `siteSettings/main` + `extras`: name, tagline, announcement, contact, social links, SEO, Blogger blog id/url |
| `config/blogger` | admin | admin | Blogger auto-post settings (blogId, label map, which recipes to post). No secrets here. |

### Content

| Path | Read | Write | Holds |
|---|---|---|---|
| `recipes/{id}` | everyone (published) / admin+moderator (drafts) | admin, moderator | Card fields (title, subtitle, imageUrl, category, cuisine, dietType, cookTime, prepTime, difficulty, servings, isPremium, isFeatured, orderIndex, rating, ratingCount) + `status` (`published`/`draft`), `slug`, `bloggerPostId`, `bloggerUrl`, `createdBy*`, `createdAt`, `updatedAt` |
| `recipes/{id}/content/detail` | free recipe: everyone. Premium: active member, an account that unlocked it, or an ad unlock today | admin, moderator | `ingredients[]`, `steps[]` (`{title, text, imageUrl}`), `chefTip` |
| `recipes/{id}/comments/{cid}` | everyone | signed-in author (create/delete own), admin | Same as today; `imageUrl` is a Storage URL |
| `categories/{id}` | everyone | admin | name, iconImageUrl, orderIndex, isActive |
| `tips/{id}`, `blogPosts/{id}` | everyone (published) | admin, moderator | Same as today |
| `catalog/recipes` | everyone | functions only | `{version, updatedAt, items:[card fields + id]}` for every published recipe |
| `catalog/home` | everyone | functions only | categories, plans, tips list, featured ids |
| `catalog/version` | everyone | functions only | `{recipes: n, home: n}` — the app listens to this one document |

### Membership and limits

| Path | Read | Write | Holds |
|---|---|---|---|
| `plans/{id}` | everyone | admin | Old `subscriptionPlans` + `playProductId`, `playBasePlans` (`monthly`/`yearly`), `trialOfferId` |
| `entitlements/{uid}` | owner, admin | **functions only** | `tier`, `status`, `expiresAt`, `source` (`play`/`site`/`admin`), `productId`, `basePlanId`, `autoRenewing`, `premiumQuota`, `trialUsed`. Replaces the plan fields on the user document, so a person can't give themselves a plan |
| `usage/{uid}` | owner, admin | owner (rule-checked) | `freeUnlockedRecipeIds`, `premiumUnlockedRecipeIds` (only while a member, up to `entitlements.premiumQuota`), `adRecipeIds`, `adDayNum`, `adDayCount` (one new recipe per write, max `config/app.adUnlocksPerDay` a day), `updatedAt`. Unlocked recipes stay unlocked. |
| `playPurchases/{tokenHash}` | admin | functions only | Play purchase record (orderId, uid, product, state) |
| `legacyOrders/{id}` | owner, admin | admin | Old website manual orders, copied for history and income totals |

### People

| Path | Read | Write | Holds |
|---|---|---|---|
| `users/{uid}` | owner, admin | owner (profile fields only), admin | displayName, email, phoneNumber, photoURL, address, favoriteRecipeIds, viewedHistory (last 50), lastActiveAt, lastLoginDevice, createdAt |
| `roles/{uid}` | owner, admin | admin | `{role: 'admin' | 'moderator'}` (replaces `admins/*`, `moderators/*`) |
| `notifications/{uid}/items/{id}` | owner, admin | admin, functions; owner may mark read | Same fields as today |
| `threads/{uid}` + `threads/{uid}/messages/{id}` | owner, admin | owner, admin | Old `directThreads` |
| `contactMessages/{id}` | admin | anyone (create only) | Same as today |

### Admin only

| Path | Holds |
|---|---|
| `stats/totals` | users, members by tier, recipes, views, income (Play + legacy), expenses |
| `stats/day-YYYYMMDD` | new users, new members, income, ad unlocks, views that day |
| `adminExpenses/{id}` | expense notes from the admin software |
| `recycleBin/{id}` | deleted recipes/tips/blog (30 days) |
| `audit/{id}` | who changed what in the admin software |

## Storage paths

| Path | Read | Write |
|---|---|---|
| `recipes/{id}/cover.jpg`, `recipes/{id}/steps/{n}.jpg` | everyone | admin, moderator |
| `categories/{id}.jpg`, `app/{name}` (logo, banners) | everyone | admin |
| `users/{uid}/avatar.jpg` | everyone | owner (≤ 1 MB, image) |
| `comments/{recipeId}/{cid}.jpg` | everyone | signed-in (≤ 500 KB, image) |

## Moving the old data (one time)

1. Auth users exported with their password hashes and imported with the same uids, so
   every account (Google and email) signs in as before.
2. Firestore copied collection by collection with the field mapping above
   (`appConfig/main` → `config/app`, `siteSettings/*` → `config/site`,
   `subscriptionPlans` → `plans`, user plan fields → `entitlements`, unlock lists and
   `adUnlocks` → `usage`, `admins`/`moderators` → `roles`, `directThreads` → `threads`,
   `subscriptionOrders` → `legacyOrders`).
3. Every base64 picture and every `/Cooking/...` site picture uploaded to Storage and the
   document field replaced by the Storage URL.
4. `catalog/*` and `stats/*` built once by the migration script.
5. Old project kept untouched until the owner says it can go.
