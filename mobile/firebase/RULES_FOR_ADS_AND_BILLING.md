# Firestore rules: ads and Google Play membership

These additions go into the main `firestore.rules` (repo root). **Not published yet, except the adUnlocks part (see below).**
Publish them only when the owner says so; until then the app still runs:
after a rewarded ad the app tries to save the unlock and says it couldn't open
the recipe, and the membership screen shows "no Google Play membership" for everyone.

Ad unlocks (2026-12-19): the app now writes `adUnlocks/{uid}` itself after the
ad ends, so sections 1 (adUnlocks) and 2 are all that ad unlocking needs, with no
server function and no Blaze plan. The rules cap it at `appConfig/main.adUnlocksPerDay`
new recipes a day (3 when the field is missing); the admin can change it without a new app.

Published in the Firebase console on 2026-12-20 (only the adUnlocks part, as one-line
versions `rsAdDayNum`, `rsAdLimit`, `rsValidAdUnlock` right under `match /databases/{database}/documents {`).
Weak point: someone who edits the app could save an unlock without watching
the ad, still within the daily limit. The server reward check in `mobile/functions`
closes that later, if it is deployed.

The server functions use the Admin SDK, so rules don't limit them.

## 1. New collections (inside `match /databases/{database}/documents`)

```
    // Premium recipes a member opened by watching a rewarded ad. The app writes
    // this itself after the ad ends: one new recipe per write, at most
    // appConfig/main.adUnlocksPerDay a day (default 3, Bangladesh day), and old recipes are never removed. No Blaze needed.
    function adDayNum() {
      return math.floor((request.time.toMillis() + 21600000) / 86400000);
    }
    function adLimit() {
      return exists(/databases/$(database)/documents/appConfig/main)
        ? get(/databases/$(database)/documents/appConfig/main).data.get('adUnlocksPerDay', 3)
        : 3;
    }
    function validAdUnlockShape(d) {
      return d.keys().hasOnly(['recipeIds', 'day', 'dayNum', 'dayCount', 'updatedAt']) &&
        d.recipeIds is list && d.day is string && d.day.size() <= 12 &&
        d.dayNum == adDayNum() && d.dayCount is int &&
        d.dayCount >= 1 && d.dayCount <= adLimit() &&
        d.updatedAt == request.time;
    }
    match /adUnlocks/{userId} {
      allow get: if isSignedIn() && request.auth.uid == userId;
      allow create: if isSignedIn() && request.auth.uid == userId &&
        validAdUnlockShape(request.resource.data) &&
        request.resource.data.recipeIds.size() == 1 &&
        request.resource.data.dayCount == 1;
      allow update: if isSignedIn() && request.auth.uid == userId &&
        validAdUnlockShape(request.resource.data) &&
        request.resource.data.recipeIds.size() == resource.data.recipeIds.size() + 1 &&
        request.resource.data.recipeIds.hasAll(resource.data.recipeIds) &&
        request.resource.data.dayCount ==
          (resource.data.get('dayNum', 0) == adDayNum() ? resource.data.get('dayCount', 0) + 1 : 1);
      allow list, delete: if false;
    }
    // Google Play membership state for the app (server writes).
    match /appMemberships/{userId} {
      allow get: if isSignedIn() && request.auth.uid == userId;
      allow list, create, update, delete: if false;
    }
    // Server-only bookkeeping.
    match /playPurchases/{key} {
      allow read, write: if false;
    }
    match /adRewards/{txId} {
      allow read, write: if false;
    }
```

## 2. Recipe content: also allow ad-unlocked recipes

In `match /recipes/{recipeId}` → `match /content/detail` → `allow get`, inside
the premium branch next to `isPermanentlyUnlockedPremium(...)`, add:

```
              (
                exists(/databases/$(database)/documents/adUnlocks/$(request.auth.uid)) &&
                recipeId in get(/databases/$(database)/documents/adUnlocks/$(request.auth.uid)).data.recipeIds
              ) ||
```

(Rules allow at most 10 `get/exists` calls per request; this adds 2.)

## 3. App settings: new switch

In `match /appConfig/{configId}` → `rsValidAppConfig`, add `'adsEnabled'` to the
`hasOnly([...])` list (next to `'purchasesEnabled'`) and the check
`(!('adsEnabled' in data) || data.adsEnabled is bool) &&`.

## What the server writes to `users/{uid}`

Same fields the website's admin approval writes, so the site, app and rules agree:
`subscriptionPlan` (`standard`/`pro`), `subscriptionStatus` (`active`),
`subscriptionExpiresAt`, `premiumRecipeQuota`, `updatedAt`.
It never touches `lastOrderId` or sends notifications.
