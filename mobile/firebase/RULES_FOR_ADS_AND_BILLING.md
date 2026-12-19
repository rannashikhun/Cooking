# Firestore rules: ads and Google Play membership

These additions go into the main `firestore.rules` (repo root). **Not published yet.**
Publish them only when the owner says so; until then the app still runs:
a premium recipe opened by watching an ad will not load (the server writes the
unlock, but the rules don't let the app read it), and the membership screen
shows "no Google Play membership" for everyone.

The server functions (`mobile/functions`) use the Admin SDK, so rules don't
limit them. The app only reads these documents.

## 1. New collections (inside `match /databases/{database}/documents`)

```
    // Premium recipes a free user opened by watching a rewarded ad (server writes).
    match /adUnlocks/{userId} {
      allow get: if isSignedIn() && request.auth.uid == userId;
      allow list, create, update, delete: if false;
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
