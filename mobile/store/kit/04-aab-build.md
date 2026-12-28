# প্লে স্টোরের AAB বানানো

প্লে স্টোরে APK নয়, **AAB (Android App Bundle)** আপলোড করতে হয়, আর সেটা আপনার নিজের **upload key** দিয়ে সাইন করা থাকতে হয়। টেস্ট APK গুলো debug কী দিয়ে সাইন করা, তাই ওগুলো প্লে স্টোরে চলবে না। Upload key ছাড়া AAB বানানো যায় না, তাই এখনো AAB বানাইনি।

## যা তৈরি আছে
- অ্যাপ: `com.rannashikhun.app`, version 1.0.0, versionCode 1, targetSdk 36 (Android 16)। প্লে স্টোরের এখনকার নিয়ম targetSdk 36 বা তার বেশি, তাই ঠিক আছে।
- GitHub এ নতুন একটা ওয়ার্কফ্লো: **Android Play Store AAB** (`.github/workflows/android-aab.yml`, `mobile-app` ব্রাঞ্চ)। এটা নিজে থেকে চলে না, শুধু হাতে চালালে চলে, আর নিচের চারটি গোপন তথ্য (Secrets) না থাকলে থেমে যায়। AAB টা ওয়ার্কফ্লোর নিজস্ব ফাইল হিসেবে থাকে (৩০ দিন), পাবলিক রিলিজে যায় না।

## যা লাগবে (একবারই)
১. **Upload key বানানো।** একটা কী ফাইল (.jks) আর তার পাসওয়ার্ড। এটা আপনার কাছে নিরাপদে রাখতে হবে, হারালে Play Console থেকে নতুন upload key এর অনুরোধ করা যায় (Play App Signing চালু থাকলে)।
২. **GitHub এ চারটি Secret রাখা** (রিপো → Settings → Secrets and variables → Actions):
   - `UPLOAD_KEYSTORE_BASE64`: কী ফাইলটা base64 করে
   - `UPLOAD_KEYSTORE_PASSWORD`
   - `UPLOAD_KEY_ALIAS`
   - `UPLOAD_KEY_PASSWORD`
৩. ওয়ার্কফ্লো চালালে সাইন করা `ranna-shikhun-play.aab` তৈরি হবে, যেটা Play Console এ আপলোড করবেন।
৪. প্রথম আপলোডের সময় **Play App Signing** চালু রাখুন (ডিফল্ট)। Google আসল app signing key রাখে।

আপনি বললে আমি ১ আর ২ নম্বর করে দিতে পারি: একটা upload key বানিয়ে GitHub Secrets এ রাখব, আর কী ফাইল ও পাসওয়ার্ড আপনাকে নিরাপদে রাখার জন্য দেব। এটা আপনার একাউন্টের নিরাপত্তার ব্যাপার, তাই আপনার হ্যাঁ ছাড়া করিনি।

বিকল্প পথ: Expo (EAS) এর সার্ভারে বিল্ড (`eas build -p android --profile production`), যেখানে Expo নিজে কী বানিয়ে রাখতে পারে। এর জন্য আপনার কম্পিউটারে Expo CLI চালাতে হবে, কারণ এখান থেকে Expo সার্ভারে যাওয়া যায় না।

## AAB আপলোডের পর
- Play Console → Test and release → Setup → **App integrity** থেকে **App signing key certificate** এর SHA-1 আর **Upload key certificate** এর SHA-1 কপি করে Firebase প্রজেক্ট `ranna-shikhun-app` → Project settings → Android অ্যাপ `com.rannashikhun.app` → Add fingerprint এ বসাতে হবে। না হলে প্লে স্টোর থেকে নামানো অ্যাপে Google দিয়ে লগইন কাজ করবে না।
- পরের প্রতিটি আপডেটের আগে `mobile/app.json` এ `android.versionCode` এক বাড়াতে হবে (২, ৩, ...) আর `version` (1.0.1 ...)।

---

## হালনাগাদ ২০২৬-১২-২৯: AAB তৈরি হয়ে গেছে

- প্রথম AAB: `ranna-shikhun-1.0.0-vc1.aab` (version 1.0.0, versionCode 1, targetSdk 36), upload key দিয়ে সই করা ও যাচাই করা।
- GitHub Secrets লাগেনি। নিয়ম এখন এমন:
  1. GitHub এ `android-aab-unsigned.yml` সই ছাড়া AAB বানায় (play-aab-unsigned pre-release)।
  2. Claude সেটা নামিয়ে upload key (`upload-key-PRIVATE` ফোল্ডারে) দিয়ে `jarsigner` এ সই করে দেয়।
- পরের আপডেটে: `mobile/app.json` এ versionCode ১ বাড়িয়ে একই কাজ। upload key ফোল্ডারটা মুছবেন না।
- Upload key SHA-1 (Firebase এ যোগ করতে): D7:17:BF:E8:61:49:DA:38:D8:07:E0:E5:6C:0D:CE:B3:89:D3:FA:08
