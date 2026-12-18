# রান্না শিখুন অ্যাপ: সফটওয়্যার থেকে কাস্টমাইজ করার সেটিংস

অ্যাপ তার চেহারা ও হোম স্ক্রিনের সাজ পড়ে Firestore-এর এই ডকুমেন্ট থেকে:

- **Database:** `ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3` (সাইটের একই ডাটাবেস)
- **Document:** `siteSettings/appTheme`

অ্যাপ ডকুমেন্টটা লাইভ শোনে, তাই সফটওয়্যার থেকে সেভ করলে খোলা অ্যাপেও কয়েক সেকেন্ডে বদল দেখা যায়।
ডকুমেন্ট না থাকলে অ্যাপ নিজের ডিফল্ট আর সাইটের রং (`siteSettings/siteTheme`) দিয়ে চলে।

## Firestore rules

নতুন rules লাগবে না। `siteSettings/{id}` এর জন্য যে rules এখন আছে (পড়া সবার জন্য খোলা, লেখা শুধু এডমিন),
সেগুলো যেসব ফিল্ডের নাম অনুমতি দেয়, অ্যাপ শুধু সেগুলোই ব্যবহার করে। সাইটের `siteSettings/siteTheme`-ও এভাবেই রাখা।
তাই সফটওয়্যারকে **এডমিন একাউন্টে লগইন করে** লিখতে হবে, এবং নিচের তালিকার বাইরের কোনো ফিল্ড রাখা যাবে না
(বাড়তি ফিল্ড থাকলে rules পুরো লেখাটাই বাতিল করে)।

প্রতিবার সেভ করতে হবে পুরো ডকুমেন্ট (`setDoc`, merge ছাড়া), কারণ rules এই ৭টা ফিল্ড সবসময় চায়:
`siteName, tagline, showAnnouncement, contactEmail, contactPhone, contactAddress, updatedAt`।

## ফিল্ডের তালিকা

| Firestore ফিল্ড | টাইপ / সীমা | অ্যাপে কী বদলায় | ডিফল্ট |
|---|---|---|---|
| `siteName` | string, ১–৮০ অক্ষর (**আবশ্যক**) | অ্যাপের নাম (হোমের উপরে, "যোগাযোগ" পাতায়) | `রান্না শিখুন` |
| `tagline` | string, ≤২৪০ (**আবশ্যক**, খালি চলবে) | নামের নিচের লাইন | `সহজ ও খাঁটি বাংলা রান্নার বিশ্বস্ত ঠিকানা` |
| `showAnnouncement` | boolean (**আবশ্যক**) | হোমে নোটিশ বার দেখাবে কি না | `false` |
| `announcementText` | string, ≤২৪০ | নোটিশ বারের লেখা | খালি |
| `adminPhotoUrl` | string, ≤১,৬০,০০০ | লোগো ছবি: https লিংক, `/Cooking/assets/...` বা `data:image/...` | খালি (লোগো ছাড়া) |
| `socialShareImageUrl` | string, ≤৭,৫০,০০০ | হোম ব্যানারের ছবি (https বা data URL) | খালি |
| `socialShareTitle` | string, ≤১৬০ | ব্যানারের শিরোনাম | খালি |
| `socialShareDescription` | string, ≤৪০০ | ব্যানারের লেখা | খালি |
| `socialShareImageAlt` | string, ≤২০০ | ব্যানারের বাটনের লেখা | `রেসিপি দেখুন` |
| `seoTitle` | string, ≤১৬০ | হোমের "নতুন রেসিপি" অংশের শিরোনাম | `নতুন ও বাছাইকৃত রেসিপি` |
| `homeFontMobile` | ফন্ট কী (নিচে) | পুরো অ্যাপের ফন্ট | `hind-siliguri` |
| `homeFontSizeMobile` | `'100'` `'105'` `'110'` `'115'` `'120'` | পুরো অ্যাপের লেখার সাইজ (%) | `'100'` |
| `recipeFontMobile` | ফন্ট কী | রেসিপির উপকরণ, ধাপ, টিপস ও ব্লগের লেখার ফন্ট | `hind-siliguri` |
| `recipeFontSizeMobile` | সাইজ কী | রেসিপির লেখার সাইজ | `'100'` |
| `contactEmail` | string, ≤১৪০ (**আবশ্যক**, খালি চলবে) | "যোগাযোগ" পাতার ইমেইল | খালি হলে `siteSettings/main` এরটা |
| `contactPhone` | string, ≤৬০ (**আবশ্যক**, খালি চলবে) | "যোগাযোগ" পাতার ফোন | খালি হলে `siteSettings/main` এরটা |
| `contactAddress` | string, ≤২৪০ (**আবশ্যক**, খালি চলবে) | "যোগাযোগ" পাতার ঠিকানা | খালি হলে `siteSettings/main` এরটা |
| `footerNote` | string, ≤৩২০ | "যোগাযোগ ও আমাদের কথা" পাতার ছোট পরিচিতি | খালি |
| `robotsTxtExtra` | string, ≤১০০০, **JSON** (নিচে) | রং, কোণের গোলভাব, হোমের অংশের ক্রম, ব্যানার চালু/লিংক, জোর করে আপডেট | নিচে |
| `updatedAt` | `serverTimestamp()` (**আবশ্যক**) | – | – |

**ফন্ট কী (১২টা):** `hind-siliguri`, `anek-bangla`, `noto-sans`, `noto-serif`, `baloo-da-2`, `tiro`, `tiro-italic`, `galada`, `atma`, `alkatra`, `mina`, `bensen`
(`bensen` এর আলাদা ফাইল নেই, অ্যাপে Hind Siliguri দেখায়)। সব ফন্ট অ্যাপের ভেতরেই আছে, ইন্টারনেট লাগে না।

### `robotsTxtExtra` এর JSON

```json
{
  "v": 1,
  "c": ["#1B4D24", "#143A1B", "#B92B27", "#D4A017", "#FAFAF8", "#FFFFFF", "#1F2937", "#6B7280"],
  "r": 16,
  "s": ["notice", "banner", "categories", "featured", "new", "premium", "tips", "plans"],
  "n": 10,
  "cs": "grid",
  "b": { "on": 0, "l": "recipes" },
  "mv": 0
}
```

| কী | মানে | নিয়ম |
|---|---|---|
| `v` | ফরম্যাট ভার্সন | সবসময় `1` |
| `c` | ৮টা রং, এই ক্রমে: ১ মূল রং (হেডার, বাটন), ২ গাঢ় মূল রং, ৩ অ্যাকসেন্ট (প্রিমিয়াম, ব্যাজ, লাল লেখা), ৪ সোনালি (প্ল্যান, তারকা), ৫ পেছনের রং, ৬ কার্ডের রং, ৭ লেখার রং, ৮ হালকা লেখার রং | `#RRGGBB`; ভুল হলে সেই রং ডিফল্ট থাকে |
| `r` | কার্ড ও বাটনের কোণ কতটা গোল | ০–২৮ |
| `s` | হোম স্ক্রিনে কোন অংশ কোন ক্রমে দেখাবে; তালিকায় না থাকলে লুকানো | `notice` নোটিশ, `banner` ব্যানার, `categories` ক্যাটাগরি, `featured` বাছাইকৃত, `new` নতুন রেসিপি, `premium` প্রিমিয়াম, `popular` জনপ্রিয়, `tips` টিপস, `plans` প্ল্যান |
| `n` | "নতুন রেসিপি" অংশে কয়টা রেসিপি | ৩–৩০ |
| `cs` | রেসিপি কার্ডের ধরন | `grid` (দুই কলাম) বা `list` (লম্বা তালিকা) |
| `b.on` | ব্যানার চালু | `1` বা `0` |
| `b.l` | ব্যানারের বাটনে চাপলে কোথায় যাবে | `recipes`, `pricing`, `tips`, `blog`, `favorites`, `category:<ক্যাটাগরির নাম>`, `recipe:<রেসিপি id>`, `url:https://...` |
| `mv` | এর চেয়ে ছোট versionCode এর অ্যাপে "আপডেট করুন" পর্দা দেখাবে, অ্যাপ চলবে না | `0` মানে বন্ধ; নতুন ভার্সন প্লে স্টোরে আসার পরেই বাড়াবেন |

পুরো JSON টা ১০০০ অক্ষরের মধ্যে থাকতে হবে (উপরের উদাহরণ ~২৩০ অক্ষর)।

## সফটওয়্যারে যা কপি করা যায়

অ্যাপের `mobile/src/lib/appTheme.ts` ফাইলে `AppThemeConfig` টাইপ, `DEFAULT_APP_THEME`,
`appThemeFromDoc()` (ডকুমেন্ট পড়া) আর `appThemeToDoc()` (ডকুমেন্ট বানানো) আছে। সফটওয়্যার এই ফাইলটা হুবহু ব্যবহার করতে পারে:

```ts
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { appThemeFromDoc, appThemeToDoc, type AppThemeConfig } from './appTheme';

const ref = doc(db, 'siteSettings', 'appTheme');
const current: AppThemeConfig = appThemeFromDoc((await getDoc(ref)).data());
// ...ফর্মে দেখানো ও বদলানো...
await setDoc(ref, { ...appThemeToDoc(edited), updatedAt: serverTimestamp() });
```

`appThemeToDoc()` সব সীমা নিজেই মেনে চলে (লম্বা লেখা কেটে দেয়, ভুল রং বাদ দেয়)।

## ছবির পরামর্শ

- লোগো: বর্গাকার, ৩০০×৩০০ এর কাছাকাছি, WebP/JPEG data URL হলে ১,৬০,০০০ অক্ষরের মধ্যে রাখুন।
- ব্যানার: ২:১ অনুপাত (যেমন ১২০০×৬০০)। বড় ছবির জন্য data URL এর চেয়ে https লিংক ভালো।

## যা এই ডকুমেন্টে নেই (সাইটের ডেটা থেকেই আসে)

রেসিপি, ক্যাটাগরি, প্ল্যান, টিপস, ব্লগ, পেমেন্ট নম্বর (`siteSettings/main` এর `paymentBkashNumber`, `paymentNagadNumber`, `paymentInstructions`)
সাইটের সাথে একই। সাইটের এডমিন প্যানেল বা সফটওয়্যারে এগুলো বদলালে অ্যাপেও বদলাবে।
