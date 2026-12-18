# রান্না শিখুন: প্লে স্টোরে প্রকাশের সব কিছু

## ১. শুধু আপনি যা করবেন

1. **Google Play Console একাউন্ট:** https://play.google.com/console এ নিজের Google একাউন্ট দিয়ে ডেভেলপার একাউন্ট খুলুন। একবারের ফি ২৫ ডলার, আর জাতীয় পরিচয়পত্র দিয়ে পরিচয় যাচাই লাগে। ব্যক্তিগত (Personal) একাউন্ট হলে প্রথম অ্যাপ প্রকাশের আগে ১২ জন টেস্টার দিয়ে ১৪ দিন "Closed testing" চালানো বাধ্যতামূলক।
2. **Expo একাউন্ট (ফ্রি):** https://expo.dev এ একাউন্ট খুলুন। এটা দিয়ে ক্লাউডে AAB ফাইল বিল্ড হবে, নিজের কম্পিউটারে Android Studio লাগবে না।
3. **Firebase এ অ্যান্ড্রয়েড অ্যাপ যোগ (Google লগইনের জন্য):** Firebase Console → Project settings → Add app → Android, প্যাকেজ নাম `com.rannashikhun.app`। তারপর দুইটা SHA-1 যোগ করবেন: EAS বিল্ডের সাইনিং কী এর SHA-1 (`eas credentials` এ দেখায়) আর Play Console → App integrity → App signing key এর SHA-1। এটা না করলে Google দিয়ে লগইন অ্যাপে কাজ করবে না, ইমেইল/মোবাইল লগইন ঠিকই চলবে।
4. **গোপনীয়তা নীতির পাতা অনলাইনে রাখা:** `store/privacy.html` সাইটে `privacy.html` হিসেবে তুলতে হবে (আপনার অনুমতি পেলে আমি তুলে দেব)। লিংক হবে https://rannashikhun.github.io/Cooking/privacy.html। পাতার প্রতিশ্রুতিগুলো (৭ দিনে মুছে ফেলা, পেমেন্টের হিসাব ১ বছর) আপনার জন্য ঠিক কি না দেখে নিন।
5. **Play Console এর ফর্মগুলো জমা দেওয়া:** App content অংশে Privacy policy, Data safety, Content rating (প্রশ্নপত্র), Target audience, Ads ("No ads"), App access (রিভিউয়ারের জন্য একটা টেস্ট একাউন্টের ইমেইল ও পাসওয়ার্ড), Account deletion লিংক। কী উত্তর দেবেন তা নিচে লেখা আছে।
6. **স্ক্রিনশট তোলা:** টেস্ট APK ফোনে ইনস্টল করে কমপক্ষে ২টা (ভালো হয় ৪–৬টা) স্ক্রিনশট: হোম, রেসিপির তালিকা, রেসিপির ধাপ, প্ল্যান।
7. **রিলিজ জমা দেওয়া:** AAB আপলোড করে রিভিউতে পাঠানো।

## ২. বিল্ড করার নিয়ম (আমি করে দিতে পারি, Expo একাউন্টে লগইন লাগবে)

```bash
cd mobile
npm install
npx eas-cli login              # আপনার Expo একাউন্ট
npx eas-cli init               # প্রথমবার, প্রজেক্ট আইডি app.json এ বসবে
npx eas-cli build -p android --profile preview      # টেস্টের জন্য APK (ফোনে সরাসরি ইনস্টল)
npx eas-cli build -p android --profile production   # প্লে স্টোরের জন্য AAB
```

- প্রথম বিল্ডে EAS নিজেই সাইনিং কী (keystore) বানিয়ে নিরাপদে রাখে। Play Console এ "Play App Signing" চালু রাখুন (ডিফল্ট)।
- নতুন আপডেটের আগে `app.json` এ `version` (যেমন 1.0.1) আর `android.versionCode` (১ করে বাড়বে) বদলাতে হবে।
- পুরোনো অ্যাপ বন্ধ করতে চাইলে সফটওয়্যারের "অ্যাপ কাস্টমাইজ" এ মিনিমাম versionCode (`appUpdate.minVersionCode`) বাড়ান; অ্যাপ তখন "আপডেট করুন" দেখাবে।

## ৩. স্টোরের লেখা (বাংলা, bn-BD)

**অ্যাপের নাম (৩০ অক্ষর):**
রান্না শিখুন: বাংলা রেসিপি

**ছোট বিবরণ (৮০ অক্ষর):**
ধাপে ধাপে ছবি সহ সহজ বাংলা রেসিপি। ঘরোয়া রান্না শিখুন, প্রিয় রেসিপি জমিয়ে রাখুন।

**পূর্ণ বিবরণ:**
রান্না শিখুন হলো সহজ ও খাঁটি বাংলা রান্নার বিশ্বস্ত ঠিকানা। মাছ, মাংস, ভাত-পোলাও, ডাল, সবজি, নাস্তা, চাইনিজ, ডেজার্ট আর পানীয়: প্রতিটি রেসিপি পরিষ্কার বাংলায়, ধাপে ধাপে ছবি সহ।

যা পাবেন:
• ধাপে ধাপে ছবি সহ রেসিপি, উপকরণের টিক-চিহ্ন তালিকা
• ক্যাটাগরি অনুযায়ী রেসিপি আর দ্রুত খোঁজার সুবিধা
• ফ্রি ও প্রিমিয়াম রেসিপি; একবার খোলা প্রিমিয়াম রেসিপি সবসময় আপনার
• প্রিয় রেসিপি জমিয়ে রাখা আর সম্প্রতি দেখা রেসিপির তালিকা
• রান্নার টিপস ও ব্লগ
• রেসিপিতে কমেন্ট আর এডমিনের সাথে সরাসরি মেসেজ
• প্রিমিয়াম সদস্যদের জন্য বিশেষ রেসিপি
• ইমেইল, মোবাইল নম্বর বা Google দিয়ে লগইন
• একই একাউন্টে ওয়েবসাইট আর অ্যাপ দুই জায়গাতেই

নতুন রাঁধুনি হোন বা অভিজ্ঞ, প্রতিদিনের রান্না হোক আরও সহজ আর মজার। আজই শুরু করুন!

**ক্যাটাগরি:** Food & Drink
**ট্যাগ:** Cooking, Recipes
**যোগাযোগের ইমেইল:** rannashikhun@gmail.com
**ওয়েবসাইট:** https://rannashikhun.github.io/Cooking/

**গ্রাফিক্স (তৈরি আছে):**
- অ্যাপ আইকন ৫১২×৫১২: `store/play-icon-512.png`
- ফিচার গ্রাফিক ১০২৪×৫০০: `store/feature-graphic-1024x500.png`

## ৪. Data safety ফর্মের উত্তর

- Does your app collect or share user data? **Yes, collects. Does not share.**
- Is all data encrypted in transit? **Yes**
- Can users request data deletion? **Yes** (অ্যাপের ভেতর থেকে ও লিংক দিয়ে)

| ডেটা | Collected | উদ্দেশ্য | ঐচ্ছিক? |
|---|---|---|---|
| Personal info → Name | Yes | Account management, App functionality | না |
| Personal info → Email address | Yes | Account management | না (ইমেইল বা মোবাইল যেকোনো একটা) |
| Personal info → Phone number | Yes | Account management | হ্যাঁ |
| Personal info → Address | Yes | App functionality | হ্যাঁ |
| Personal info → Other info (বয়স) | Yes | App functionality | হ্যাঁ |
| Financial info → Purchase history (প্ল্যানের অর্ডার, প্রেরক নম্বর, TxID) | Yes | App functionality | হ্যাঁ |
| Photos | Yes (প্রোফাইল ছবি) | App functionality | হ্যাঁ |
| Messages → Other in-app messages (কমেন্ট, এডমিনকে মেসেজ) | Yes | App functionality | হ্যাঁ |
| App activity → Other user-generated content / App interactions (দেখা রেসিপি, প্রিয়) | Yes | App functionality | না |

Location, contacts, device ID, ads ID: **Not collected** (অ্যাপে)।

**Account deletion URL:** https://rannashikhun.github.io/Cooking/privacy.html#delete-account

## ৫. Content rating ও অন্যান্য

- Content rating প্রশ্নপত্র: ক্যাটাগরি "Reference, News, or Educational" বা "All other app types"; সহিংসতা/যৌনতা/জুয়া নেই। ব্যবহারকারী কমেন্ট ও মেসেজ করতে পারে, তাই "Users can interact" = **Yes**। ফল সাধারণত সবার জন্য (Everyone / 3+) আসে।
- Target audience: **১৮+ বা ১৩+** বেছে নিন (শিশুদের জন্য বানানো নয়)।
- Ads: **No**
- In-app purchases: নেই। প্রথম সংস্করণে অ্যাপে প্ল্যান কেনার অংশ বন্ধ (আপনার সিদ্ধান্ত, ২০২৬-১২-১৮)। আগে যারা কিনেছেন তারা অ্যাপেও প্রিমিয়াম পাবেন। সফটওয়্যারের "অ্যাপ কাস্টমাইজ" থেকে `purchasesEnabled` চালু করলে অ্যাপে প্ল্যান ও বিকাশ/নগদ পেমেন্ট আবার দেখাবে; তবে প্লে স্টোরের নিয়মে অ্যাপের ভেতরে ডিজিটাল কনটেন্ট বিক্রিতে সাধারণত Google Play Billing লাগে, তাই চালু করার আগে এই ঝুঁকি মাথায় রাখবেন।
- App access: রিভিউয়ারের জন্য একটা সাধারণ টেস্ট একাউন্ট (ইমেইল ও পাসওয়ার্ড) দিন।
