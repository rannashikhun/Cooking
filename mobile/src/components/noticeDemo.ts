import { Platform } from 'react-native';
import type { AppNotice } from '../lib/appConfig';

/**
 * Browser preview only: with "?notice-demo" in the address the home page shows one
 * sample notice of each design, so the designs can be looked at before the admin
 * apps save a real one. The phone app never shows these.
 */
export function demoNotices(picture: string): AppNotice[] {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !/[?&]notice-demo\b/.test(window.location.search)) return [];
  const pic = /^https:\/\//i.test(picture) ? picture : '';
  const base = { show: true, tone: 'info' as const, text: '' };
  return [
    { ...base, id: 'demo_banner', design: 'banner', color: 'green', imageUrl: pic, title: 'ঈদের বিশেষ রেসিপি এসেছে', rich: 'এবারের ঈদে **নতুন ১০টি** রেসিপি। বিস্তারিত [আমাদের ওয়েবসাইটে](https://www.rannashikhun.com)।', buttonLabel: 'রেসিপি দেখুন', linkType: 'premium' },
    { ...base, id: 'demo_imageTop', design: 'imageTop', color: 'blue', imageUrl: pic, title: 'ওপরে ছবি, নিচে লেখা', rich: 'ছবির নিচে লেখা আর বাটন। লিংক: [ওয়েবসাইট](https://www.rannashikhun.com)', buttonLabel: 'টিপস পড়ুন', linkType: 'tips' },
    { ...base, id: 'demo_imageSide', design: 'imageSide', color: 'purple', imageUrl: pic, title: 'পাশে ছোট ছবি', rich: 'বাঁ পাশে ছবি, ডানে **লেখা** আর বাটন।', buttonLabel: 'ব্লগ', linkType: 'blog' },
    { ...base, id: 'demo_bold', design: 'bold', color: 'red', tone: 'warning', title: 'গাঢ় রঙের কার্ড', rich: 'সাদা লেখা, গাঢ় রঙ। লিংক: https://www.rannashikhun.com', buttonLabel: 'প্রিমিয়াম রেসিপি', linkType: 'premium' },
    { ...base, id: 'demo_soft', design: 'soft', color: 'gold', tone: 'offer', title: 'হালকা রঙের কার্ড', rich: 'হালকা রঙ, বড় আইকন আর **মোটা লেখা**।' },
    { ...base, id: 'demo_classic', title: 'সাধারণ নোটিস (আগের মতো)', text: 'পুরোনো নোটিস ঠিক এভাবেই দেখাবে।' },
  ];
}
