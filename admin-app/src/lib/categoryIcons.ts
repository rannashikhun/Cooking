/**
 * The phone app's built-in category pictures (its CategoryIcon.tsx draws one for each key). A category with its own
 * icon picture shows that picture instead. Without a key the app guesses one from the name, the same way as here.
 */
export const CATEGORY_ICONS: { key: string; label: string; emoji: string }[] = [
  { key: 'rice', label: 'ভাত', emoji: '🍚' },
  { key: 'biryani', label: 'বিরিয়ানি', emoji: '🍛' },
  { key: 'meat', label: 'মাংস', emoji: '🍗' },
  { key: 'fish', label: 'মাছ', emoji: '🐟' },
  { key: 'veg', label: 'সবজি', emoji: '🥦' },
  { key: 'dal', label: 'ডাল', emoji: '🥣' },
  { key: 'egg', label: 'ডিম', emoji: '🍳' },
  { key: 'snacks', label: 'নাস্তা', emoji: '🥟' },
  { key: 'pitha', label: 'পিঠা', emoji: '🥮' },
  { key: 'cake', label: 'কেক', emoji: '🍰' },
  { key: 'bread', label: 'রুটি-পরোটা', emoji: '🫓' },
  { key: 'dessert', label: 'মিষ্টি', emoji: '🍮' },
  { key: 'drink', label: 'পানীয়', emoji: '🥤' },
  { key: 'chinese', label: 'চাইনিজ', emoji: '🍜' },
  { key: 'fastfood', label: 'ফাস্ট ফুড', emoji: '🍔' },
  { key: 'soup', label: 'স্যুপ', emoji: '🍲' },
  { key: 'salad', label: 'সালাদ', emoji: '🥗' },
  { key: 'bhorta', label: 'ভর্তা-ভাজি', emoji: '🧆' },
  { key: 'achar', label: 'আচার-চাটনি', emoji: '🫙' },
  { key: 'spice', label: 'মশলা', emoji: '🌶️' },
];

/** Same guess as the phone app's inferIconKeyFromName (branch mobile-app, components/CategoryIcon.tsx). */
export function inferIconKey(name?: string): string {
  const n = (name || '').toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  if (has('ডিম')) return 'egg';
  if (has('কেক', 'বেকিং', 'কুকিজ', 'বিস্কুট', 'পেস্ট্রি', 'ব্রাউনি')) return 'cake';
  if (has('পিঠা', 'পুলি')) return 'pitha';
  if (has('বিরিয়ানি', 'খিচুড়ি', 'তেহারি')) return 'biryani';
  if (has('ভর্তা')) return 'bhorta';
  if (has('আচার', 'চাটনি')) return 'achar';
  if (has('ফাস্ট', 'বার্গার', 'পিজ্জা', 'স্যান্ডউইচ', 'শর্মা')) return 'fastfood';
  if (has('স্যুপ')) return 'soup';
  if (has('সালাদ')) return 'salad';
  if (has('চাইনিজ', 'নুডলস', 'চাওমিন', 'পাস্তা')) return 'chinese';
  if (has('ভাত', 'পোলাও')) return 'rice';
  if (has('মাংস', 'চিকেন', 'মাটন', 'গরু', 'কাবাব')) return 'meat';
  if (has('মাছ', 'ইলিশ', 'চিংড়ি')) return 'fish';
  if (has('সবজি', 'শাক', 'আলু')) return 'veg';
  if (has('ডাল')) return 'dal';
  if (has('নাস্তা', 'স্ন্যাক্স')) return 'snacks';
  if (has('মিষ্টান্ন', 'মিষ্টি', 'দই', 'পায়েস', 'ডেজার্ট')) return 'dessert';
  if (has('পানীয়', 'শরবত', 'জুস', 'লাচ্ছি') || /(^|\s)চা($|\s)/.test(n)) return 'drink';
  if (has('রুটি', 'পরোটা', 'লুচি')) return 'bread';
  if (has('ভাজি')) return 'bhorta';
  if (has('মশলা', 'মসলা')) return 'spice';
  return 'rice';
}

export const iconEmoji = (key: string | undefined, name?: string) =>
  CATEGORY_ICONS.find((x) => x.key === (key || inferIconKey(name)))?.emoji || '🍽️';
