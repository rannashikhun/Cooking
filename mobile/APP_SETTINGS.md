# অ্যাপের সেটিংস (সফটওয়্যার থেকে কাস্টমাইজ)

অ্যাপ এখন উইন্ডোজ সফটওয়্যারের **"অ্যাপ কাস্টমাইজ"** স্ক্রিনের সেটিংস পড়ে।

- **কোথায়:** Firestore ডকুমেন্ট `appConfig/main`। ফিল্ডের পূর্ণ তালিকা: `docs/ANDROID_APP_CONFIG.md`।
- **অ্যাপের কোড:** `src/lib/appConfig.ts` (সফটওয়্যারের `desktop/renderer/appConfig.ts` এর কপি, দুটো একসাথে মিলিয়ে রাখতে হবে) আর `src/lib/appTheme.ts`।
- **যা বদলানো যায়:** অ্যাপের নাম ও ট্যাগলাইন, লোগো, রং, হোমের সেকশন (কোনটা দেখাবে, কয়টা), ব্যানার, নোটিশ, মেইনটেন্যান্স মোড, আপডেট (`appUpdate.latestVersionCode` এ নরম অনুরোধ, `appUpdate.minVersionCode` এ জোর করে আপডেট)।
- **অ্যাপে কিছু বিক্রি হয় না (২০২৬-১২-২১):** মেম্বারশিপ, প্ল্যান আর পেমেন্টের সব অংশ অ্যাপের কোড থেকে সরানো হয়েছে। যাদের অ্যাকাউন্টে প্রিমিয়াম চালু আছে (`users/{uid}` এর subscriptionPlan/Status/ExpiresAt), তারা প্রিমিয়াম রেসিপি পায় আর বিজ্ঞাপন দেখে না। পেমেন্ট আলাদা সাইটে।
- **নতুন ফিল্ড (অ্যাডমিন অ্যাপে যোগ করতে হবে):**
  - `showPremiumTab` (true/false, ডিফল্ট true): ফুটার মেনুর "প্রিমিয়াম" ট্যাব, যেখানে সব প্রিমিয়াম রেসিপি।
  - `bloggerUrl` (https, ডিফল্ট https://ranna-shikhun.blogspot.com): ফ্রি রেসিপি এই Blogger সাইট থেকে আসে।
  - `catalogRefreshDays` (১-৩০, ডিফল্ট ৭): কত দিন পরপর অ্যাপ ডাটাবেস থেকে প্রিমিয়াম রেসিপির তালিকা, ক্যাটাগরি, টিপস আর ব্লগ নতুন করে পড়বে।
  - `ads` (map): `useTestAds` (ডিফল্ট true, Google-এর টেস্ট বিজ্ঞাপন), `bannerId`, `interstitialId`, `rewardedId`, `nativeId` (AdMob ad unit id, ca-app-pub-.../...), `nativeEvery` (কয়টা রেসিপি কার্ড পরপর একটা নেটিভ বিজ্ঞাপন, ডিফল্ট ৮, ০ = বন্ধ), `interstitialEvery` (কয়টা রেসিপি খোলার পর পুরো পর্দার বিজ্ঞাপন, ডিফল্ট ৩, ০ = বন্ধ)।
  - এই ফিল্ডগুলো রুলসের appConfig `hasOnly` তালিকায় যোগ করা আছে `firebase/firestore.rules` এ, কিন্তু পাবলিশ করা হয়নি। অ্যাডমিন অ্যাপ এগুলো সেভ করার আগে রুলস পাবলিশ লাগবে।
- **পুরোনো ফিল্ড:** `purchasesEnabled` আর `showMembershipTab` অ্যাপ আর পড়ে না।
- **ফন্ট:** সাইটের মোবাইল ফন্ট সেটিংস (`siteSettings/main` এর homeFontMobile, recipeFontMobile ইত্যাদি) থেকে আসে।
- **রং না থাকলে:** `appConfig/main` না পাওয়া গেলে সাইটের `siteSettings/siteTheme` এর রং আর ডিফল্ট সেটিংস চলে।
- **সোশ্যাল লিংক:** সাইটের `siteSettings/siteExtras` থেকে (হোয়াটসঅ্যাপ ইত্যাদি)।

**জরুরি:** `appConfig` পড়ার নিয়ম রিপোর একই `firestore.rules` এ আছে, কিন্তু Firebase এ পাবলিশ না করলে অ্যাপ এই ডকুমেন্ট পড়তে পারবে না (২০২৬-১২-১৮ এ পড়তে গিয়ে অনুমতি পাওয়া যায়নি)। Firebase Console > Firestore > Rules এ বর্তমান `firestore.rules` পাবলিশ করতে হবে।
