# রান্না শিখুন: প্লে স্টোরে প্রকাশের সব কিছু

> ২৭ ডিসেম্বর ২০২৬: নতুন ও হালনাগাদ কিট `store/kit/` এ (চেকলিস্ট, স্টোর লেখা, ফর্মের উত্তর, AAB)। কোথাও এই ফাইলের সাথে না মিললে `store/kit/` ঠিক।

## ১. শুধু আপনি যা করবেন

1. **Google Play Console একাউন্ট:** https://play.google.com/console এ নিজের Google একাউন্ট দিয়ে ডেভেলপার একাউন্ট খুলুন। একবারের ফি ২৫ ডলার, আর জাতীয় পরিচয়পত্র দিয়ে পরিচয় যাচাই লাগে। ব্যক্তিগত (Personal) একাউন্ট হলে প্রথম অ্যাপ প্রকাশের আগে ১২ জন টেস্টার দিয়ে ১৪ দিন "Closed testing" চালানো বাধ্যতামূলক।
2. **বিজ্ঞাপন, কোনো বিক্রি নয়:** আপনার সিদ্ধান্ত (২০২৬-১২-২১): অ্যাপে শুধু Google AdMob বিজ্ঞাপন; অ্যাপে কিছু বিক্রি হয় না, মেম্বারশিপ বা পেমেন্টের কোনো কথা নেই। AdMob একাউন্ট খুলে আসল ad unit id অ্যাডমিন অ্যাপ থেকে `appConfig/main > ads` এ বসাবেন, আর app.json এ আসল AdMob app id।
3. **Google লগইন চালু করা:** Firebase Console → Project settings → Add app → Android, প্যাকেজ নাম `com.rannashikhun.app`, তারপর SHA-1 যোগ করা (নিচের ২ নম্বর অংশ দেখুন)। এটা না করলে Google দিয়ে লগইন অ্যাপে কাজ করবে না, ইমেইল/মোবাইল লগইন ঠিকই চলবে।
4. **Play Console এর ফর্মগুলো জমা দেওয়া:** App content অংশে Privacy policy, Data safety, Content rating (প্রশ্নপত্র), Target audience, Ads ("Yes, contains ads"), App access (রিভিউয়ারের জন্য একটা টেস্ট একাউন্টের ইমেইল ও পাসওয়ার্ড, যা আপনি নিজে বানিয়ে Play Console এ লিখবেন), Account deletion লিংক। কী উত্তর দেবেন তা নিচে লেখা আছে।
5. **রিলিজ জমা দেওয়া:** AAB আপলোড করে রিভিউতে পাঠানো।

যা তৈরি হয়ে গেছে:
- গোপনীয়তা নীতির পাতা: https://www.rannashikhun.com/p/privacy-policy.html (একাউন্ট মোছার অংশ `#delete-account`)
- অ্যাপ আইকন, ফিচার গ্রাফিক আর ৭টি স্ক্রিনশট (`store/screenshots/`, ১০৮০×১৯২০)
- Expo একাউন্ট `rannashikhun` আর প্রজেক্ট (app.json এ বসানো)

## ২. Google লগইন আর সাইনিং কী

অ্যাপের কোড তৈরি আছে (`@react-native-google-signin`, সাইটের একই Web client ID)। Google শুধু চেনা সাইনিং কী দিয়ে বানানো অ্যাপকেই লগইন করতে দেয়, তাই Firebase এর Android অ্যাপে এই SHA-1 গুলো লাগবে:

| কোন বিল্ড | SHA-1 | কখন যোগ হবে |
|---|---|---|
| GitHub এর টেস্ট APK (debug কী) | `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` | এখনই যোগ করা যায়, নতুন APK লাগবে না |
| প্লে স্টোরের অ্যাপ (Google এর app signing key) | Play Console → Test and release → App integrity এ দেখাবে | প্রথম AAB আপলোডের পর |
| Upload key (AAB সাইন করার কী) | কী বানানোর পর জানা যাবে | AAB বানানোর আগে |

Firebase এ Android অ্যাপ যোগ করলে Google নিজেই Android OAuth client বানিয়ে নেয়। `google-services.json` ফাইল এই অ্যাপে লাগে না।

## ৩. বিল্ড করার নিয়ম

- এখানকার কাজের কম্পিউটার থেকে Expo এর সার্ভারে সরাসরি যাওয়া যায় না, তাই টেস্ট APK বানানো হয় GitHub Actions দিয়ে (`.github/workflows/android-apk.yml`, `mobile-app` ব্রাঞ্চ)। APK এখন শুধু আপনি বললে বানানো হয়।
- প্লে স্টোরের AAB এর জন্য দুটো পথ, আপনি বললে যেকোনো একটা ঠিক করা হবে:
  1. **GitHub Actions:** একটা upload key বানিয়ে GitHub এর গোপন সেটিংসে (Secrets) রাখা, আর একটা আলাদা ওয়ার্কফ্লো যা হাতে চালালে সাইন করা AAB বানায়।
  2. **Expo (EAS):** expo.dev এ সাইনিং কী রাখা আর সেখান থেকে বিল্ড। এর জন্য keystore ফাইল expo.dev এ আপলোড করতে হয়।
- দুই পথেই Play Console এ "Play App Signing" চালু থাকবে (ডিফল্ট), Google আসল কী নিরাপদে রাখে।
- নতুন আপডেটের আগে `app.json` এ `version` (যেমন 1.0.1) আর `android.versionCode` (১ করে বাড়বে) বদলাতে হবে।
- পুরোনো অ্যাপ বন্ধ করতে চাইলে সফটওয়্যারের "অ্যাপ কাস্টমাইজ" এ মিনিমাম versionCode (`appUpdate.minVersionCode`) বাড়ান; অ্যাপ তখন "আপডেট করুন" দেখাবে।

## ৪. স্টোরের লেখা (বাংলা, bn-BD)

**অ্যাপের নাম (৩০ অক্ষর):**
রান্না শিখুন: বাংলা রেসিপি

**ছোট বিবরণ (৮০ অক্ষর):**
ধাপে ধাপে ছবি সহ সহজ বাংলা রেসিপি। ঘরোয়া রান্না শিখুন, রেসিপি জমিয়ে রাখুন।

**পূর্ণ বিবরণ:**
রান্না শিখুন হলো সহজ ও খাঁটি বাংলা রান্নার বিশ্বস্ত ঠিকানা। মাছ, মাংস, ভাত-পোলাও, ডাল, সবজি, নাস্তা, চাইনিজ, ডেজার্ট আর পানীয়: প্রতিটি রেসিপি পরিষ্কার বাংলায়, ধাপে ধাপে ছবি সহ।

যা পাবেন:
• ধাপে ধাপে ছবি সহ রেসিপি, প্রতিটি ধাপের শিরোনাম আর বড় করে দেখার সুবিধা
• উপকরণের টিক-চিহ্ন তালিকা
• ক্যাটাগরি অনুযায়ী রেসিপি আর দ্রুত খোঁজার সুবিধা
• ফ্রি ও প্রিমিয়াম রেসিপি; একবার খোলা প্রিমিয়াম রেসিপি সবসময় আপনার
• প্রিয় রেসিপি জমিয়ে রাখা, ইন্টারনেট না থাকলেও সেগুলো দেখা
• সম্প্রতি দেখা রেসিপির তালিকা
• রান্নার টিপস ও ব্লগ
• রেসিপিতে নিজের রান্নার ছবিসহ কমেন্ট
• এডমিনের সাথে সরাসরি মেসেজ
• ইমেইল, মোবাইল নম্বর বা Google দিয়ে লগইন

নতুন রাঁধুনি হোন বা অভিজ্ঞ, প্রতিদিনের রান্না হোক আরও সহজ আর মজার। আজই শুরু করুন!

**ক্যাটাগরি:** Food & Drink
**ট্যাগ:** Cooking, Recipes
**যোগাযোগের ইমেইল:** rannashikhun@gmail.com
**ওয়েবসাইট:** https://www.rannashikhun.com
(AdMob-এর app-ads.txt আছে https://rannashikhun.com/app-ads.txt -এ, তাই Play-তে ওয়েবসাইট এটাই রাখতে হবে।)

**গ্রাফিক্স (তৈরি আছে):**
- অ্যাপ আইকন ৫১২×৫১২: `store/play-icon-512.png`
- ফিচার গ্রাফিক ১০২৪×৫০০: `store/feature-graphic-1024x500.png`
- ফোনের স্ক্রিনশট ১০৮০×১৯২০, ৭টি (`store/screenshots/`): হোম, রেসিপির তালিকা, রেসিপি পাতা, ধাপগুলো, ধাপ বড় করে দেখা, সাইড মেনু, রান্নার টিপস। বিজ্ঞাপনের আগে তোলা; চাইলে নতুন করে তোলা যাবে।

## ৫. Data safety ফর্মের উত্তর

- Does your app collect or share user data? **Yes, collects and shares** (শুধু বিজ্ঞাপনের তথ্য Google AdMob এর সাথে)।
- Is all data encrypted in transit? **Yes**
- Can users request data deletion? **Yes** (অ্যাপের ভেতর থেকে ও লিংক দিয়ে)

| ডেটা | Collected | উদ্দেশ্য | ঐচ্ছিক? |
|---|---|---|---|
| Personal info → Name | Yes | Account management, App functionality | না |
| Personal info → Email address | Yes | Account management | না (ইমেইল বা মোবাইল যেকোনো একটা) |
| Personal info → Phone number | Yes | Account management | হ্যাঁ |
| Personal info → Address | Yes | App functionality | হ্যাঁ |
| Personal info → Other info (বয়স) | Yes | App functionality | হ্যাঁ |
| Device or other IDs (Advertising ID, Firebase app-instance ID) | Yes, **Shared** with Google AdMob | Advertising or marketing, Fraud prevention, Analytics | না (ফোনের সেটিংস থেকে বন্ধ করা যায়) |
| App info and performance → Crash logs / Diagnostics (AdMob SDK) | Yes, Shared with Google AdMob | Advertising or marketing, Analytics | না |
| Location → Approximate location (IP থেকে, AdMob SDK ও Google Analytics) | Yes, Shared with Google AdMob | Advertising or marketing, Analytics | না |
| Photos | Yes (প্রোফাইল ছবি, কমেন্টের ছবি) | App functionality | হ্যাঁ |
| Messages → Other in-app messages (কমেন্ট, এডমিনকে মেসেজ) | Yes | App functionality | হ্যাঁ |
| App activity → Other user-generated content / App interactions (দেখা রেসিপি, প্রিয়) | Yes | App functionality | না |
| App activity → App interactions (কোন পাতা খোলা হলো, Google Analytics for Firebase) | Yes (শুধু Collected; Firebase আমাদের হয়ে কাজ করে, তাই Shared নয়) | Analytics | না |
| App info and performance → Diagnostics (ফোনের মডেল, অ্যান্ড্রয়েড ও অ্যাপের সংস্করণ, Google Analytics) | Yes | Analytics | না |

অ্যাপে Google Analytics for Firebase আছে (২৪ ডিসেম্বর ২০২৬ থেকে): শুধু কোন পাতা খোলা হলো তা যায়, নাম, ইমেইল বা মোবাইল নম্বর যায় না।

Contacts, precise location: **Not collected**। "Does your app share data?" এর উত্তর এখন **Yes** (বিজ্ঞাপনের জন্য Google AdMob)।

**Account deletion URL:** https://www.rannashikhun.com/p/privacy-policy.html#delete-account

## ৬. Content rating ও অন্যান্য

- Content rating প্রশ্নপত্র: ক্যাটাগরি "Reference, News, or Educational" বা "All other app types"; সহিংসতা/যৌনতা/জুয়া নেই। ব্যবহারকারী কমেন্ট ও মেসেজ করতে পারে, তাই "Users can interact" = **Yes**। ফল সাধারণত সবার জন্য (Everyone / 3+) আসে।
- Target audience: **১৮+ বা ১৩+** বেছে নিন (শিশুদের জন্য বানানো নয়)।
- Ads: **Yes** (Google AdMob)। Advertising ID declaration: **Yes**।
- In-app purchases: **No**। অ্যাপে কিছু কেনা যায় না।
- App access: রিভিউয়ারের জন্য একটা সাধারণ টেস্ট একাউন্ট (ইমেইল ও পাসওয়ার্ড) দিন।
