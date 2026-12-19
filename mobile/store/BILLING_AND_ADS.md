# বিজ্ঞাপন আর Google Play মেম্বারশিপ: চালু করার ধাপ

অ্যাপের কোড তৈরি আছে। এখন অ্যাপে **Google এর টেস্ট বিজ্ঞাপন** দেখায় আর মেম্বারশিপের দাম **উদাহরণ** হিসেবে দেখায়। আসল চালু করতে নিচের ধাপগুলো লাগবে। যেগুলোতে টাকা লাগে বা আপনার একাউন্ট লাগে, সেগুলো আপনি করবেন (বা বললে আপনার অনুমতি নিয়ে সাহায্য করা হবে)।

## নিয়মগুলো (অ্যাপে যেভাবে কাজ করে)

| | বেসিক (ফ্রি) | স্ট্যান্ডার্ড | প্রো |
|---|---|---|---|
| দাম (মাসিক / বাৎসরিক) | ফ্রি | ৳১০০ / ৳১,০০০ | ৳২০০ / ৳২,০০০ |
| বিজ্ঞাপন | আছে | নেই | নেই |
| প্রিমিয়াম রেসিপি | বিজ্ঞাপন দেখে দিনে ৩টি | প্রতি মাসে ১০টি (বাৎসরিকে ১২০টি একবারে) | সব |
| অফলাইনে রাখা | ১০টি (লগইন ছাড়া ৫টি) | ৩০টি | ১০০টি |
| ফ্রি ট্রায়াল | — | — | নতুনদের ৭ দিন (মাসিক ও বাৎসরিক) |

- দাম সাইটের প্ল্যান থেকে নেওয়া: মাসিক = সাইটের দাম, বাৎসরিক = ১০ মাসের দাম (২ মাস ফ্রি)। সাইটে বেসিক ফ্রি, তাই অ্যাপেও বেসিক ফ্রি রাখা হয়েছে (বিজ্ঞাপনসহ)।
- স্ট্যান্ডার্ডের মাসিক সংখ্যা সাইটের `subscriptionPlans/standard` এর `recipeLimit` থেকে নেয় (এখন ১০)।
- সাইট থেকে যারা প্ল্যান কিনেছেন, অ্যাপেও তারা বিজ্ঞাপন ছাড়া আর প্রিমিয়াম পান। অ্যাপে সাইটে কেনার কোনো কথা বা লিংক নেই।
- বিজ্ঞাপন: তালিকার নিচে ব্যানার, প্রতি ৩টি রেসিপি খোলার পর একটা পূর্ণ পর্দার বিজ্ঞাপন। রান্নার ধাপ বড় করে দেখার সময় কখনো বিজ্ঞাপন নয়।
- সফটওয়্যারের "অ্যাপ কাস্টমাইজ": `adsEnabled` বন্ধ করলে সবার জন্য বিজ্ঞাপন বন্ধ; `purchasesEnabled` বন্ধ করলে মেম্বারশিপের পাতা লুকায়।

## ১. Google Play Console: মেম্বারশিপ প্রোডাক্ট

Play Console → অ্যাপ → **Monetize with Play → Products → Subscriptions**। (প্রথমে Payments profile/merchant একাউন্ট খুলতে হবে, বাংলাদেশি ব্যাংক একাউন্ট দিয়ে। Google প্রতি বিক্রিতে ১৫% রাখে।)

দুটো subscription বানান, নাম/ID হুবহু এমন:

| Product ID | Base plan ID | মেয়াদ | দাম (BDT) |
|---|---|---|---|
| `standard_membership` | `monthly` | 1 month, auto-renewing | ১০০ |
| `standard_membership` | `yearly` | 1 year, auto-renewing | ১,০০০ |
| `pro_membership` | `monthly` | 1 month, auto-renewing | ২০০ |
| `pro_membership` | `yearly` | 1 year, auto-renewing | ২,০০০ |

- `pro_membership` এর দুই base plan এ একটা করে **Offer** যোগ করুন: Offer ID `pro-free-week`, Eligibility "New customer acquisition" (কখনো এই প্রোডাক্ট নেননি), Phase: Free trial 7 days।
- সাইটে দাম বদলালে এখানেও বদলাতে হবে (অ্যাপ দাম Google Play থেকেই দেখায়)।
- ID গুলো বদলাতে চাইলে `src/lib/membership.ts` আর `functions/src/config.ts` দুটোতেই বদলাতে হবে।
- টেস্ট করতে: Play Console → Settings → License testing এ নিজের Gmail যোগ করলে টাকা কাটে না।

## ২. Google AdMob

1. https://admob.google.com এ একাউন্ট খুলুন (Play Console এর একই Google একাউন্ট ভালো), পেমেন্ট তথ্য দিন।
2. Apps → Add app → Android → অ্যাপ প্রকাশের আগে হলে "No" দিয়ে নাম লিখুন। App ID (`ca-app-pub-…~…`) পাবেন।
3. Ad units বানান: **Banner** (Anchored adaptive), **Interstitial**, **Rewarded**।
4. Rewarded ad unit এ **Server-side verification** চালু করে Callback URL দিন:
   `https://asia-south1-gen-lang-client-0377471276.cloudfunctions.net/admobRewardCheck`
   (নিচের ৩ নম্বর ধাপে ফাংশন বসানোর পর)।
5. Privacy & messaging → GDPR/US message বানিয়ে প্রকাশ করুন (অ্যাপ নিজে থেকে এই সম্মতির বার্তা দেখায়)।
6. ID গুলো অ্যাপে বসাতে: `app.json` এর `react-native-google-mobile-ads` প্লাগইনে `androidAppId`, আর `src/lib/adConfig.ts` এ তিনটি unit ID ও `useTestAds: false`। আপনি ID দিলে এটা করে দেওয়া হবে। নিজের ফোনে আসল বিজ্ঞাপনে ক্লিক করবেন না (একাউন্ট বন্ধ হতে পারে)।

## ৩. Firebase: সার্ভার ফাংশন (কেনা যাচাই ও নবায়ন)

কেনা ঠিক কিনা Google এর কাছে যাচাই, মেয়াদ নবায়ন/বাতিল/রিফান্ড হলে প্ল্যান ঠিক রাখা, আর বিজ্ঞাপন দেখে রেসিপি খোলা: এগুলো সার্ভারে চলে (`mobile/functions`)।

1. Firebase প্রজেক্টকে **Blaze (pay as you go)** প্ল্যানে নিন। এই পরিমাণ ব্যবহারে সাধারণত ফ্রি সীমার মধ্যেই থাকে, তবে কার্ড লাগে।
2. Google Cloud Console এ **Google Play Android Developer API** চালু করুন।
3. Play Console → **Users and permissions → Invite new users**: ফাংশনের সার্ভিস একাউন্ট (`gen-lang-client-0377471276@appspot.gserviceaccount.com`, অথবা Cloud Console → IAM এ "Default compute service account") যোগ করে "View financial data" আর "Manage orders and subscriptions" অনুমতি দিন।
4. Pub/Sub এ `play-billing` নামে topic বানান, তাতে `google-play-developer-notifications@system.gserviceaccount.com` কে "Pub/Sub Publisher" দিন। Play Console → Monetization setup → Real-time developer notifications এ topic দিন: `projects/gen-lang-client-0377471276/topics/play-billing`।
5. ফাংশন বসানো (একবার): `cd mobile && npx firebase-tools deploy --only functions`।
6. Firestore rules এ নতুন অংশ যোগ করে প্রকাশ: `mobile/firebase/RULES_FOR_ADS_AND_BILLING.md`।

## ৪. Play Console এর ফর্মে যা বদলাবে

- **Ads:** Yes, contains ads।
- **In-app purchases:** Yes (স্টোরের পাতায় দেখাবে)।
- **Data safety:** নিচের লাইনগুলো যোগ হবে (`PLAY_STORE.md` এ হালনাগাদ করা আছে)।
- **Advertising ID:** App content → Advertising ID → Yes, Advertising or marketing।
- **Content rating:** প্রশ্নপত্রে "Does the app contain ads?" = Yes।
