# App content: Play Console এর ফর্মগুলোর উত্তর

Play Console → Policy and programs → App content। প্রতিটি ফর্ম জমা দিতে হবে। নিচের উত্তরগুলো অ্যাপের বর্তমান কোড (`mobile-app` ব্রাঞ্চ, ২৭ ডিসেম্বর ২০২৬) দেখে লেখা। জমা দেওয়ার কাজ আপনার।

## ১. Privacy policy
`https://www.rannashikhun.com/p/privacy-policy.html`

⚠️ জমা দেওয়ার আগে এই পাতায় তিনটি কথা যোগ করা দরকার (এখন নেই): অ্যাপে Firebase Analytics, পুশ নোটিফিকেশনের টোকেন, আর ইমেইল কোড। যোগ করার লেখা তৈরি আছে: `05-privacy-additions.md`।

## ২. App access
"All or some functionality is restricted" বেছে নিন, কারণ মন্তব্য, মেসেজ, প্রোফাইল আর প্রিমিয়াম রেসিপি খুলতে লগইন লাগে।

Instructions (রিভিউয়ারের জন্য, ইংরেজিতে):
```
Most recipes, tips and the blog can be used without signing in.
Sign in is needed for comments, messages to the admin, the profile, favourites sync and unlocking premium recipes (by watching a short rewarded ad).
Test account (email sign-in): open the Profile tab > "লগইন" (Login) > enter the email and password below.
Email: <<আপনার বানানো টেস্ট একাউন্টের ইমেইল>>
Password: <<পাসওয়ার্ড>>
No one-time code is needed for this account.
```
টেস্ট একাউন্ট আপনি নিজে অ্যাপে ইমেইল দিয়ে খুলবেন আর এখানে ইমেইল ও পাসওয়ার্ড বসাবেন। আমি কোনো পাসওয়ার্ড বানাইনি বা রাখিনি।

## ৩. Ads
**Yes, my app contains ads** (Google AdMob: ব্যানার, ইন্টারস্টিশিয়াল, রিওয়ার্ডেড, নেটিভ)।

## ৪. Content rating (IARC প্রশ্নপত্র)
- Email: rannashikhun@gmail.com
- Category: **All other app types** (রেসিপি অ্যাপ "Reference, News, or Educational" এও পড়ে; যেকোনোটা চলবে, আমার পরামর্শ All other app types)
- Violence, fear, sexuality, language, controlled substances (মাদক/মদ/তামাক), gambling, crude humor: সব **No**
- Does the app allow users to interact or exchange content? **Yes** (মন্তব্য, ছবি সহ মন্তব্য, এডমিনকে মেসেজ)
- Does the app share the user's current physical location with other users? **No**
- Does the app allow users to purchase digital goods? **No**
- Unrestricted internet / web browser? **No**
- Is it a news app / web browser / search engine? **No**

ফলাফল সাধারণত **Everyone / 3+** এর কাছাকাছি আসে, সাথে "Users Interact" লেবেল।

## ৫. Target audience and content
- Target age groups: **18 and over** (চাইলে 13–17 ও যোগ করতে পারেন)। ১৩ এর নিচের কোনো বয়স বেছে নেবেন না, তাহলে Families নীতিমালা লাগবে আর বিজ্ঞাপন সীমিত হবে।
- Could your store listing unintentionally appeal to children? **No**

## ৬. Data safety
**Data collection and security**
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Which of the following methods of account creation does your app support? **Username and password**, **OAuth (Google)**, আর **Other** (মোবাইল নম্বর)
- Delete account URL: `https://www.rannashikhun.com/p/privacy-policy.html#delete-account`
- Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account? **No** (শুধু পুরো একাউন্ট মোছা যায়)

**Data types** (Collected = আমাদের ডেটাবেসে আসে; Shared = অন্য কোম্পানির কাছে যায়। Firebase আমাদের হয়ে কাজ করে, তাই Firebase-এ রাখা তথ্য "Shared" নয়; AdMob নিজের কাজে তথ্য নেয়, তাই সেটা Shared):

| Data type | Collected | Shared | Optional? | Purpose |
|---|---|---|---|---|
| Personal info → Name | Yes | No | Required | App functionality, Account management |
| Personal info → Email address | Yes | No | Required* | Account management, App functionality |
| Personal info → Phone number | Yes | No | Optional | Account management |
| Personal info → Address | Yes | No | Optional | App functionality (প্রোফাইলের ঘর) |
| Personal info → Other info (বয়স) | Yes | No | Optional | App functionality |
| Photos and videos → Photos | Yes | No | Optional | App functionality (প্রোফাইল ও মন্তব্যের ছবি) |
| Messages → Other in-app messages | Yes | No | Optional | App functionality (মন্তব্য, এডমিনকে মেসেজ) |
| App activity → App interactions | Yes | No | Required | App functionality, Analytics (দেখা রেসিপি, প্রিয়, কোন পাতা খোলা হলো) |
| App activity → Other user-generated content | Yes | No | Optional | App functionality (মন্তব্যের লেখা) |
| App info and performance → Diagnostics | Yes | Yes (AdMob) | Required | Analytics, Advertising or marketing |
| Location → Approximate location | Yes | Yes (AdMob) | Required | Advertising or marketing, Analytics (IP থেকে আন্দাজ, GPS নয়) |
| Device or other IDs | Yes | Yes (AdMob) | Required | Advertising or marketing, Analytics, App functionality (Advertising ID, Firebase app-instance ID, নোটিফিকেশনের টোকেন) |

\* ইমেইল বা মোবাইল নম্বর, যেকোনো একটা লাগে। যেটা "Required" দেবেন তা নিয়ে দ্বিধা হলে Email কে Optional দিতে পারেন, কারণ মোবাইল দিয়েও একাউন্ট খোলা যায়।

যা নেওয়া হয় **না**: সঠিক লোকেশন (GPS), কন্টাক্ট, ফাইল, ক্যালেন্ডার, অডিও, স্বাস্থ্য, আর্থিক তথ্য, ওয়েব ব্রাউজিং হিস্টরি।

ইমেইল কোড: কোড পাঠানোর জন্য ইমেইল ঠিকানা আপনার নিজের Google Apps Script এ যায় (আপনার রান্না শিখুন Gmail থেকে মেইল যায়), তাই এটা "Collected" এর ভেতরেই পড়ে, Shared নয়।

## ৭. Advertising ID
**Yes**, অ্যাপ Advertising ID ব্যবহার করে। Purpose: **Advertising or marketing**, **Analytics**।

## ৮. বাকি ঘোষণাগুলো
| ফর্ম | উত্তর |
|---|---|
| Government apps | No |
| Financial features | My app doesn't provide any financial features |
| Health apps | My app does not have any health features |
| News apps | No |
| COVID-19 contact tracing | My app is not a publicly available COVID-19 contact tracing or status app |
| Photo and video permissions | লাগবে না (অ্যাপ ছবি বাছার জন্য Android এর ফটো পিকার ব্যবহার করে; READ_MEDIA_IMAGES অনুমতি নেই) |
| Foreground service / Exact alarm | লাগবে না |

## ৯. ব্যবহারকারীর লেখা (UGC) নিয়ে Play এর নিয়ম
অ্যাপে মন্তব্য আর ছবি আছে, তাই Play দেখে: রিপোর্ট করার সুবিধা (আছে), ব্লক করার সুবিধা (আছে), আর এডমিন যে খারাপ লেখা সরিয়ে দেন (আছে, অ্যাডমিন অ্যাপ থেকে)। কোনো কিছু বাকি নেই।
