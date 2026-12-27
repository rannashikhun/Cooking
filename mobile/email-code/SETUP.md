# ইমেইল কোড (চালু আছে)

অ্যাপ ইমেইলে লিংকের বদলে ৬ অঙ্কের কোড পাঠায়। কোড যায় রান্না শিখুনের Gmail (rannashikhun@gmail.com) থেকে, প্রেরকের নাম "রান্না শিখুন"। Gmail-এ প্রেরকের পাশে যে গোল ছবি দেখায় সেটা ওই Google একাউন্টের নিজের প্রোফাইল ছবি।

পুরোটা ফ্রি: Google Apps Script (Gmail থেকে দিনে ১০০টা পর্যন্ত মেইল)। কোনো কী ফাইল লাগে না: স্ক্রিপ্ট rannashikhun@gmail.com-এর নিজের অনুমতিতে Firebase একাউন্ট বদলায়।

- প্রজেক্ট: script.google.com-এ "Ranna Shikhun Email Code" (rannashikhun@gmail.com)।
- Web app URL: `public/app-links/email-code.json` (main) আর `mobile/src/lib/emailCode.ts`-এ বসানো।
- এখানকার `Code.gs` আর `appsscript.json` ওই প্রজেক্টের কপি। এডিটরে `selfTest` চালালে দেখায় Firebase অনুমতি ঠিক আছে কিনা আর আজ কতগুলো মেইল বাকি।

কোড বদলালে: এডিটরে বসিয়ে Save > Deploy > Manage deployments > ✏ > Version: New version > Deploy (URL একই থাকে)।

নতুন করে বানাতে হলে: New project > Code.gs আর appsscript.json বসান (Project Settings-এ "Show appsscript.json" চালু করে) > selfTest চালিয়ে Allow > Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone) > নতুন URL দুই জায়গায় বসান।
