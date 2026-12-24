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
  { key: 'bread', label: 'রুটি-পরোটা', emoji: '🫓' },
  { key: 'dessert', label: 'মিষ্টি', emoji: '🍮' },
  { key: 'drink', label: 'পানীয়', emoji: '🥤' },
  { key: 'chinese', label: 'চাইনিজ', emoji: '🍜' },
  { key: 'soup', label: 'স্যুপ-ভর্তা', emoji: '🍲' },
  { key: 'spice', label: 'আচার-মশলা', emoji: '🌶️' },
  { key: 'salad', label: 'সালাদ', emoji: '🥗' },
];

/** Same guess as the phone app's inferIconKeyFromName. */
export function inferIconKey(name?: string): string {
  const n = (name || '').toLowerCase();
  if (n.includes('চাইনিজ') || n.includes('নুডলস') || n.includes('চাওমিন') || n.includes('স্যুপ')) return 'chinese';
  if (n.includes('ভাত') || n.includes('পোলাও')) return 'rice';
  if (n.includes('বিরিয়ানি') || n.includes('খিচুড়ি')) return 'biryani';
  if (n.includes('মাংস') || n.includes('চিকেন') || n.includes('মাটন') || n.includes('গরু')) return 'meat';
  if (n.includes('মাছ') || n.includes('ইলিশ') || n.includes('চিংড়ি')) return 'fish';
  if (n.includes('সবজি') || n.includes('শাক') || n.includes('আলু')) return 'veg';
  if (n.includes('ডাল')) return 'dal';
  if (n.includes('নাস্তা') || n.includes('স্ন্যাক্স') || n.includes('পিঠা')) return 'snacks';
  if (n.includes('মিষ্টান্ন') || n.includes('মিষ্টি') || n.includes('দই') || n.includes('পায়েস')) return 'dessert';
  if (n.includes('পানীয়') || n.includes('শরবত') || n.includes('চা') || n.includes('জুস')) return 'drink';
  if (n.includes('ডিম')) return 'egg';
  if (n.includes('রুটি') || n.includes('পরোটা') || n.includes('লুচি')) return 'bread';
  if (n.includes('ভর্তা')) return 'soup';
  if (n.includes('আচার') || n.includes('মশলা') || n.includes('চাটনি')) return 'spice';
  if (n.includes('সালাদ')) return 'salad';
  return 'rice';
}

export const iconEmoji = (key: string | undefined, name?: string) =>
  CATEGORY_ICONS.find((x) => x.key === (key || inferIconKey(name)))?.emoji || '🍽️';
