# Android app settings (Firestore `appConfig/main`)

The রান্না শিখুন Android app reads its look and home-screen layout from one
Firestore document. The admin edits it in the Windows admin app, under
**অ্যাপ → অ্যাপ কাস্টমাইজ** (`desktop/renderer/sections/AppCustomizeSection.tsx`,
data code in `desktop/renderer/appConfig.ts`).

- Path: `appConfig/main`
- Read: anyone, signed in or not (the app reads it on start, before sign-in).
- Write: admins only. Rules: `firestore.rules` (block "14. Android app look and
  settings"); the same block is in `docs/firestore-rules-admin-finance-and-app.rules`.
- The document may not exist yet. Then use the defaults below.
- Listen with a snapshot listener so changes show without a new app release.
- Treat every field as optional and fall back to the default when a field is
  missing or has the wrong type; newer admin apps may add fields.

## Fields

| Field | Type | Default | Meaning |
|---|---|---|---|
| `schemaVersion` | number | `1` | Format version of this document. |
| `appName` | string (1–40) | `রান্না শিখুন` | Name in the top bar. |
| `tagline` | string (≤120) | `ঘরে বসে সহজে রান্না শিখুন` | Short line under the name / on the splash. |
| `logoUrl` | string | `""` | Logo as a data URL (`data:image/png;base64,…`, ≤150 000 chars). Empty: use the logo built into the app. |
| `colors` | map | see below | All `#RRGGBB`. |
| `colors.primary` | string | `#1B4D24` | Main colour: top bar, buttons, selected tab. |
| `colors.primaryDark` | string | `#143A1B` | Status bar, pressed buttons. |
| `colors.accent` | string | `#B92B27` | Offers, badges, premium marks. |
| `colors.background` | string | `#FAFAF8` | Screen background (light mode). |
| `colors.surface` | string | `#FFFFFF` | Cards and boxes (light mode). |
| `colors.text` | string | `#1F2937` | Normal text (light mode). |
| `darkModeAllowed` | bool | `true` | `false`: always use light mode. |
| `purchasesEnabled` | bool | `false` | `true`: show plan buying (pricing, checkout) in the app. Missing or `false`: hide every buy button and page. Set by the switch "অ্যাপে প্ল্যান কেনা চালু" in the desktop app. |
| `recipeFont` | string | `""` | Font for the recipe page (title, ingredients, steps, tip). One of `bensen`, `atma`, `alkatra`, `galada`, `tiro-italic`, `noto-serif`, `tiro`, `hind-siliguri`, `anek-bangla`, `baloo-da-2`, `mina`, `noto-sans`. Empty or unknown: use the site's mobile recipe font (`siteSettings/main.recipeFontMobile`), else `noto-serif`. |
| `recipeFontSize` | string | `""` | Recipe text size: `100`, `105`, `110`, `115` or `120` (percent). Empty: use the site's mobile recipe size. |
| `showMembershipTab` | bool | `true` | `false`: hide the "মেম্বারশিপ" tab in the bottom menu (and the plan links that lead to it). |
| `showCategoryBar` | bool | `true` | `false`: hide the small category strip above the bottom menu (sorted by what the person reads most). |
| `adsEnabled` | bool | `true` | `false`: no Google ads at all in the app (banners, full-screen ads, watch-an-ad unlock). |
| `guestFreeLimit` | number (0–100) | `10` | Free recipes a guest (not logged in) can read on the phone. Opening one more asks them to log in. Logged-in members read every free recipe. |
| `adUnlocksPerDay` | number (0–20) | `3` | Premium recipes a free member can open by watching a rewarded ad, per day (Bangladesh time). `0` turns the watch-an-ad unlock off. The Firestore rules for `adUnlocks` must allow the same number (see `mobile/firebase/RULES_FOR_ADS_AND_BILLING.md`). |
| `homeSections` | list of map | see below | Home screen parts, **in display order**. |
| `homeSections[].key` | string | | One of `banners`, `featured`, `categories`, `latest`, `premium`, `tips`, `blog`. Ignore keys the app does not know. |
| `homeSections[].title` | string (≤60) | | Heading shown above the part. |
| `homeSections[].show` | bool | | Hide the part when `false`. |
| `homeSections[].count` | number (0–50) | | How many items to show. Not used for `banners`. |
| `banners` | list of map (≤5) | `[]` | Slides for the `banners` home part, in order. |
| `banners[].id` | string | | Stable id. |
| `banners[].show` | bool | | Skip the slide when `false`. |
| `banners[].imageUrl` | string | | Picture as a JPEG data URL (≤140 000 chars), 16:9. May be empty: then show `title`/`text` on `colors.primary`. |
| `banners[].title` | string (≤80) | | |
| `banners[].text` | string (≤160) | | |
| `banners[].linkType` | string | `none` | `none`, `recipe`, `category`, `pricing`, `tips`, `blog`, `url`. |
| `banners[].linkValue` | string (≤300) | | Recipe id (`recipes/{id}`) for `recipe`, category name for `category`, an `https://` address for `url`; empty otherwise. |
| `notices` | list of map (≤5) | `[]` | Short messages shown at the top of the home screen. |
| `notices[].id` | string | | Stable id (use it to remember "dismissed"). |
| `notices[].show` | bool | | |
| `notices[].title` | string (≤80) | | |
| `notices[].text` | string (≤300) | | |
| `notices[].tone` | string | `info` | `info` (news), `offer`, `warning` (urgent). |
| `maintenance.enabled` | bool | `false` | `true`: show only `maintenance.message`, block the rest of the app. |
| `maintenance.message` | string (≤300) | | |
| `appUpdate.minVersionCode` | number | `0` | If the app's `versionCode` is lower, block use until it is updated. `0`: off. |
| `appUpdate.latestVersionCode` | number | `0` | If the app's `versionCode` is lower, suggest an update (can be skipped). |
| `appUpdate.message` | string (≤300) | | Text for the update prompt. |
| `appUpdate.storeUrl` | string (≤300) | `""` | Where the update button goes (Play Store page). |
| `updatedBy` | string | | uid of the admin who saved. |
| `updatedAt` | timestamp | | Server time of the last save. |

Default `homeSections` order: `banners`, `featured` (5), `categories` (12),
`latest` (10), `premium` (10), `tips` (5), `blog` (5, hidden).

## Where the app gets the content

The sections only say what to show; the content comes from the same
collections the website uses: `recipes` (`isFeatured`, `isPremium`, `createdAt`),
`categories` (`orderIndex`), `tips` (`isPublished`), `blogPosts`. Site-wide
details such as contact info and payment numbers stay in `siteSettings/main`.

## Example

```json
{
  "schemaVersion": 1,
  "appName": "রান্না শিখুন",
  "tagline": "ঘরে বসে সহজে রান্না শিখুন",
  "logoUrl": "",
  "colors": { "primary": "#1B4D24", "primaryDark": "#143A1B", "accent": "#B92B27",
              "background": "#FAFAF8", "surface": "#FFFFFF", "text": "#1F2937" },
  "darkModeAllowed": true,
  "purchasesEnabled": false,
  "recipeFont": "noto-serif",
  "recipeFontSize": "100",
  "showMembershipTab": true,
  "showCategoryBar": true,
  "guestFreeLimit": 10,
  "adUnlocksPerDay": 3,
  "homeSections": [
    { "key": "banners", "title": "ব্যানার স্লাইড", "show": true, "count": 0 },
    { "key": "featured", "title": "বাছাই করা রেসিপি", "show": true, "count": 5 }
  ],
  "banners": [
    { "id": "bnr_1", "show": true, "imageUrl": "data:image/jpeg;base64,…",
      "title": "ঈদ অফার", "text": "প্রো প্ল্যানে ছাড়", "linkType": "pricing", "linkValue": "" }
  ],
  "notices": [
    { "id": "ntc_1", "show": true, "title": "নতুন রেসিপি", "text": "এই সপ্তাহে ১০টি নতুন রেসিপি", "tone": "info" }
  ],
  "maintenance": { "enabled": false, "message": "" },
  "appUpdate": { "minVersionCode": 0, "latestVersionCode": 0, "message": "", "storeUrl": "" }
}
```

# Admin expenses (Firestore `adminExpenses/{id}`)

Used only by the Windows admin app (**সদস্য ও পেমেন্ট → আয় ও খরচ**). Admins only.
Fields: `amount` (number, taka), `date` (`YYYY-MM-DD`), `note` (≤300),
`createdByUid`, `createdAt`, `updatedAt`. Income on that screen is not stored
anywhere new: it is the sum of `subscriptionOrders` with `status == "active"`
and `amount > 0`.
