# ইমেইল কোড চালু করা (একবারই)

অ্যাপ এখন ইমেইলে লিংকের বদলে ৬ অঙ্কের কোড পাঠাতে পারে। কোড যায় রান্না শিখুনের Gmail (rannashikhun@gmail.com) থেকে, প্রেরকের নাম "রান্না শিখুন"। Gmail-এ প্রেরকের পাশে যে ছবি দেখায় সেটা ওই Google একাউন্টের নিজের প্রোফাইল ছবি, তাই সেখানে অ্যাপের লোগো বসানো থাকলে লোগোই দেখাবে।

পুরোটা ফ্রি: Google Apps Script (Gmail থেকে দিনে ১০০টা পর্যন্ত মেইল)।

1. rannashikhun@gmail.com দিয়ে লগইন করে https://script.google.com খুলুন > **New project**। নাম দিন "Ranna Shikhun Email Code"।
2. Code.gs-এর সব লেখা মুছে এই ফোল্ডারের `Code.gs` পুরোটা বসান, Save।
3. বাম পাশে ⚙ **Project Settings** > নিচে **Script Properties** > **Add script property**:
   - Property: `SERVICE_ACCOUNT`
   - Value: Firebase সার্ভিস একাউন্ট কী ফাইলের (ranna-shikhun-app-…json, নোটিফিকেশন পাঠাতে যেটা পিসি অ্যাপে দেওয়া আছে) পুরো লেখা।
   - Save। (এটা গোপন জিনিস, শুধু এখানেই থাকে।)
4. উপরে **Deploy** > **New deployment** > ধরন **Web app**।
   - Execute as: **Me**
   - Who has access: **Anyone**
   - **Deploy** চাপুন, Google অনুমতি চাইলে নিজের একাউন্ট বেছে Allow দিন (Gmail থেকে মেইল পাঠানো আর বাইরের সাইটে যোগাযোগের অনুমতি)।
5. যে **Web app URL** দেখায় (https://script.google.com/macros/s/…/exec) সেটা Claude-কে পাঠান। Claude সেটা `public/app-links/email-code.json`-এ বসালে নতুন APK ছাড়াই অ্যাপে কোড চালু হবে।

URL বসানোর আগ পর্যন্ত অ্যাপ আগের মতো Firebase-এর লিংক পাঠাবে।

কোড বদলালে: Deploy > Manage deployments > ✏ > Version: New version > Deploy (URL একই থাকে)।
