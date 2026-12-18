# অ্যাপের সেটিংস (সফটওয়্যার থেকে কাস্টমাইজ)

অ্যাপ এখন উইন্ডোজ সফটওয়্যারের **"অ্যাপ কাস্টমাইজ"** স্ক্রিনের সেটিংস পড়ে।

- **কোথায়:** Firestore ডকুমেন্ট `appConfig/main`। ফিল্ডের পূর্ণ তালিকা: `docs/ANDROID_APP_CONFIG.md`।
- **অ্যাপের কোড:** `src/lib/appConfig.ts` (সফটওয়্যারের `desktop/renderer/appConfig.ts` এর কপি, দুটো একসাথে মিলিয়ে রাখতে হবে) আর `src/lib/appTheme.ts`।
- **যা বদলানো যায়:** অ্যাপের নাম ও ট্যাগলাইন, লোগো, রং, হোমের সেকশন (কোনটা দেখাবে, কয়টা), ব্যানার, নোটিশ, মেইনটেন্যান্স মোড, আপডেট (`appUpdate.latestVersionCode` এ নরম অনুরোধ, `appUpdate.minVersionCode` এ জোর করে আপডেট)।
- **ফন্ট:** সাইটের মোবাইল ফন্ট সেটিংস (`siteSettings/main` এর homeFontMobile, recipeFontMobile ইত্যাদি) থেকে আসে।
- **রং না থাকলে:** `appConfig/main` না পাওয়া গেলে সাইটের `siteSettings/siteTheme` এর রং আর ডিফল্ট সেটিংস চলে।
- **পেমেন্ট মেথড ও সোশ্যাল লিংক:** সাইটের `siteSettings/siteExtras` থেকে (বিকাশ/নগদ/রকেট/ব্যাংক চালু-বন্ধ, রকেট নম্বর, ব্যাংকের তথ্য, হোয়াটসঅ্যাপ)।

**জরুরি:** `appConfig` পড়ার নিয়ম রিপোর একই `firestore.rules` এ আছে, কিন্তু Firebase এ পাবলিশ না করলে অ্যাপ এই ডকুমেন্ট পড়তে পারবে না (২০২৬-১২-১৮ এ পড়তে গিয়ে অনুমতি পাওয়া যায়নি)। Firebase Console > Firestore > Rules এ বর্তমান `firestore.rules` পাবলিশ করতে হবে।
