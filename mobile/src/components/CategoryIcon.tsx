/**
 * Category icons drawn exactly like the website's (src/components/CategoryIcon.tsx),
 * ported to react-native-svg.
 */
import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { Pic } from './ui';

export function inferIconKeyFromName(name?: string): string {
  const n = (name || '').toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  // The more specific names come first, so "ডিমের নাস্তা" is an egg and "কেক" is not a dessert bowl.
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

export function PresetFoodSvg({ iconKey, size = 44 }: { iconKey: string; size?: number }) {
  switch (iconKey) {
    case 'all':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="18" ry="4" fill="#000" fillOpacity="0.08" />
          <Circle cx="32" cy="31" r="19" fill="#FFFFFF" stroke="#D8D3CA" strokeWidth="2.2" />
          <Circle cx="32" cy="31" r="13.5" fill="#FDF5F3" stroke="#E8C6BD" strokeWidth="1.5" />
          <Path d="M24 27c0-3 3.5-5 8-5s8 2 8 5v3H24v-3z" fill="#1B4D24" />
          <Path d="M26 33h12c-.8 4.5-3.4 7-6 7s-5.2-2.5-6-7z" fill="#B92B27" />
        </Svg>
      );

    case 'chinese':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="53" rx="16" ry="3.8" fill="#000" fillOpacity="0.08" />
          {/* Chopsticks */}
          <Path d="M36 25L53 11" stroke="#8C481E" strokeWidth="2.6" strokeLinecap="round" />
          <Path d="M40 27L56 16" stroke="#A65A2A" strokeWidth="2.4" strokeLinecap="round" />
          {/* Red & Cream Chinese Bowl */}
          <Path d="M12 31c0 12 8.5 19.5 20 19.5S52 43 52 31H12z" fill="#B92B27" />
          <Path d="M15 33c1.5 8 7.5 13 17 13s15.5-5 17-13" stroke="#D94A45" strokeWidth="1.8" strokeLinecap="round" />
          <Ellipse cx="32" cy="30.5" rx="20" ry="6" fill="#7E1B18" />
          {/* Noodles */}
          <Path d="M16 30c3-6 9-9.5 16-9.5s13 3.5 16 9.5c-4 2.5-10 3.5-16 3.5S20 32.5 16 30z" fill="#F8C858" />
          <Path d="M19 28c3-3 7-3 10 0s7 3 10 0 5-2 7 0" stroke="#DE9D24" strokeWidth="2" strokeLinecap="round" />
          <Path d="M21 24.5c3-2 6-2 9 0s6 2 9 0" stroke="#DE9D24" strokeWidth="1.8" strokeLinecap="round" />
          {/* Garnish */}
          <Circle cx="26" cy="26" r="2.2" fill="#E33E2B" />
          <Circle cx="37" cy="27" r="2" fill="#4CA63B" />
          <Path d="M31 23l3-2" stroke="#4CA63B" strokeWidth="2.2" strokeLinecap="round" />
        </Svg>
      );

    case 'rice':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="16" ry="4" fill="#000" fillOpacity="0.08" />
          <Path d="M12 29c0 12.5 8.5 21 20 21s20-8.5 20-21H12z" fill="#A84A17" />
          <Path d="M14 29c0 9 7.5 16 18 16s18-7 18-16H14z" fill="#C45C22" />
          <Ellipse cx="32" cy="28.5" rx="20" ry="6.5" fill="#7D320C" />
          <Path d="M15 28c2-8 9-13 17-13s15 5 17 13c-4 3-11 4.5-17 4.5S19 31 15 28z" fill="#FAF7F0" />
          <Path d="M19 25c2-5 7-8 13-8s11 3 13 8" stroke="#E8DFCE" strokeWidth="1.5" strokeLinecap="round" />
          <Ellipse cx="26" cy="24" rx="2.2" ry="1.1" transform="rotate(-20 26 24)" fill="#EAE2D2" />
          <Ellipse cx="37" cy="25" rx="2.2" ry="1.1" transform="rotate(20 37 25)" fill="#EAE2D2" />
          <Ellipse cx="31" cy="28" rx="2.4" ry="1.1" fill="#EAE2D2" />
          <Ellipse cx="23" cy="28" rx="2" ry="1" transform="rotate(15 23 28)" fill="#EAE2D2" />
          <Ellipse cx="40" cy="28" rx="2" ry="1" transform="rotate(-15 40 28)" fill="#EAE2D2" />
          <Path d="M32 18c-3-4-7-2.5-6 1 1 2 4 2.5 6 2zm0 0c3-4 7-2.5 6 1-1 2-4 2.5-6 2zm0 1c0-3.5-1.5-6 0-7 1.5 1 0 3.5 0 7z" fill="#4CA63B" />
        </Svg>
      );

    case 'meat':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="53" rx="18" ry="4" fill="#000" fillOpacity="0.08" />
          <Path d="M11 30c-3.5 0-5 2-4 4.5.8 2 3 2.5 5 2.5M53 30c3.5 0 5 2 4 4.5-.8 2-3 2.5-5 2.5" stroke="#262220" strokeWidth="3.2" strokeLinecap="round" />
          <Path d="M13 29c0 12 7.5 21 19 21s19-9 19-21H13z" fill="#2A2624" />
          <Path d="M17 31c1 9 6.5 16 15 16" stroke="#3F3A37" strokeWidth="2.5" strokeLinecap="round" />
          <Ellipse cx="32" cy="28.5" rx="19.5" ry="6.5" fill="#1C1917" />
          <Ellipse cx="32" cy="28.5" rx="17" ry="5" fill="#D94518" />
          <Circle cx="25" cy="28" r="4" fill="#9E2708" />
          <Circle cx="38" cy="29" r="3.8" fill="#B5310C" />
          <Circle cx="32" cy="26" r="4.2" fill="#E96420" />
          <Circle cx="32" cy="25.5" r="2.2" fill="#FFFDF8" />
          <Path d="M30 22c-2-2.5-5-1.5-4 1s3 2 4 1.5zm4 0c2-2.5 5-1.5 4 1s-3 2-4 1.5z" fill="#4BA83B" />
          <Circle cx="32" cy="14" r="2.6" fill="#2A2624" />
          <Rect x="30.8" y="15.5" width="2.4" height="3" rx="1" fill="#3D3734" />
        </Svg>
      );

    case 'fish':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="33" cy="51" rx="20" ry="3.5" fill="#000" fillOpacity="0.08" />
          <Path d="M47 32l11-8.5c-2 4.5-2.5 12.5 0 17L47 32z" fill="#4D789E" />
          <Path d="M24 21l6-5.5 6 4.5-12 1z" fill="#5D8AB0" />
          <Path d="M28 41l4 4.5 5-4-9-.5z" fill="#6D97BA" />
          <Path d="M9 32c6-9.5 17-12.5 27-10.5 7 1.4 11.5 5.5 14 10.5-2.5 5-7 9.1-14 10.5-10 2-21-1-27-10.5z" fill="#93B7D6" />
          <Path d="M9 32c6-6 17-8 27-6.5 6.5 1 11 3.5 13.5 6.5-3-4-7.5-7.5-13.5-8.5-10-1.5-21 1.5-27 8.5z" fill="#4F7DA5" />
          <Path d="M12 33c7 5 18 6.5 28 3.5 4-1.2 7-3 9-4.5-2.5 3.5-6.5 7-13 8.5-9.5 2-18.5-.5-24-7.5z" fill="#DCE9F5" />
          <Path d="M20 26.5c1.8 3.5 1.8 7.5 0 11" stroke="#4D789E" strokeWidth="1.6" strokeLinecap="round" />
          <Path d="M24 34c2-1.5 4.5-1 5.5 1-2 .8-4 .4-5.5-1z" fill="#6F9CC2" />
          <Circle cx="15" cy="30.5" r="2.2" fill="#FFFFFF" />
          <Circle cx="15" cy="30.5" r="1.2" fill="#1C2833" />
        </Svg>
      );

    case 'veg':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="16" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 31c0 11.5 8 19 19 19s19-7.5 19-19H13z" fill="#9A531E" />
          <Path d="M16 32c1 8.5 7 14 16 14s15-5.5 16-14H16z" fill="#B66628" />
          <Ellipse cx="32" cy="30" rx="19" ry="5.5" fill="#703B14" />
          <Circle cx="22" cy="26" r="5" fill="#52A83B" />
          <Circle cx="32" cy="22" r="5.5" fill="#67BE48" />
          <Circle cx="42" cy="26" r="4.8" fill="#499835" />
          <Circle cx="27" cy="29" r="4.2" fill="#E85A26" />
          <Circle cx="37" cy="28" r="4.5" fill="#F27929" />
          <Circle cx="32" cy="27" r="3" fill="#E33E2B" />
          <Circle cx="25" cy="23" r="1.5" fill="#A6E26A" />
          <Circle cx="39" cy="23" r="1.5" fill="#A6E26A" />
        </Svg>
      );

    case 'dal':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="16" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 30c0 12 8 19.5 19 19.5S51 42 51 30H13z" fill="#C98A3A" />
          <Path d="M15 30c1 9 7.5 15 17 15s16-6 17-15H15z" fill="#DF9F4B" />
          <Ellipse cx="32" cy="29" rx="19" ry="6.5" fill="#B57528" />
          <Ellipse cx="32" cy="29" rx="16.5" ry="5" fill="#F7B32B" />
          <Ellipse cx="32" cy="28.5" rx="12" ry="3" fill="#FBC94A" fillOpacity="0.7" />
          <Path d="M32 25c-2.5-2.5-5-1.2-4 1.2s3 1.8 4 1.2zm0 0c2.5-2.5 5-1.2 4 1.2s-3 1.8-4 1.2zm0 .5v-3.5" stroke="#3F9A32" strokeWidth="1.4" fill="#4DB33D" strokeLinecap="round" />
        </Svg>
      );

    case 'snacks':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="48" rx="23" ry="6" fill="#000" fillOpacity="0.08" />
          <Ellipse cx="32" cy="41" rx="23" ry="9" fill="#EAEAEA" />
          <Ellipse cx="32" cy="40" rx="22" ry="8" fill="#FFFFFF" />
          <Ellipse cx="32" cy="40" rx="16" ry="5" fill="#F2F2F2" />
          <Circle cx="22" cy="36" r="4.8" fill="#E39724" />
          <Circle cx="42" cy="36" r="4.5" fill="#DA891A" />
          <Circle cx="27" cy="31" r="5" fill="#F0AA35" />
          <Circle cx="37" cy="31" r="4.8" fill="#E69B25" />
          <Circle cx="32" cy="25" r="5.2" fill="#F6B846" />
          <Circle cx="32" cy="36" r="5" fill="#ED9F2B" />
          <Ellipse cx="31" cy="23.5" rx="2" ry="1" fill="#FCD678" />
        </Svg>
      );

    case 'dessert':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#000" fillOpacity="0.08" />
          <Path d="M24 47h16l-2 5H26l-2-5z" fill="#8C481E" />
          <Path d="M15 31c0 10.5 7 17 17 17s17-6.5 17-17H15z" fill="#A65828" />
          <Ellipse cx="32" cy="30" rx="17" ry="5" fill="#7D3E17" />
          <Circle cx="23" cy="28" r="4.5" fill="#F7E4BA" />
          <Circle cx="41" cy="28" r="4.5" fill="#F3DCAC" />
          <Circle cx="32" cy="29" r="4.8" fill="#FBECC8" />
          <Circle cx="27" cy="23" r="4.4" fill="#FDF2D5" />
          <Circle cx="37" cy="23" r="4.4" fill="#F8E4B8" />
          <Circle cx="32" cy="18" r="3.8" fill="#D12622" />
          <Circle cx="30.8" cy="16.8" r="1.1" fill="#F57B78" />
        </Svg>
      );

    case 'drink':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="54" rx="12" ry="3.2" fill="#000" fillOpacity="0.08" />
          <Path d="M21 15h22l-3.2 36H24.2L21 15z" fill="#E6EEF2" stroke="#B6C8D4" strokeWidth="1.5" />
          <Path d="M22.8 24h18.4l-2.6 25H25.4L22.8 24z" fill="#F7941D" />
          <Ellipse cx="32" cy="24" rx="9.2" ry="2.2" fill="#FFB833" />
          <Ellipse cx="32" cy="15" rx="11" ry="2.6" fill="#F5FAFC" stroke="#B6C8D4" strokeWidth="1.2" />
          <Path d="M25.5 21l2 26" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.55" strokeLinecap="round" />
        </Svg>
      );

    case 'biryani':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="53" rx="17" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 30c0 12 8 20 19 20s19-8 19-20H13z" fill="#A63A14" />
          <Ellipse cx="32" cy="29" rx="19" ry="6" fill="#7D290C" />
          <Path d="M16 28.5c2-7 8-11.5 16-11.5s14 4.5 16 11.5c-4 2.8-10 4-16 4s-12-1.2-16-4z" fill="#F6D17A" />
          <Path d="M24 25l3-2m7 0l3 2m-8 3h5" stroke="#D1781A" strokeWidth="1.8" strokeLinecap="round" />
          <Circle cx="32" cy="20" r="2.2" fill="#4BA83B" />
        </Svg>
      );

    case 'egg':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="50" rx="18" ry="4" fill="#000" fillOpacity="0.08" />
          <Path d="M16 34c0-9 7-15 16-15s16 6 16 15c0 8-7 12-16 12s-16-4-16-12z" fill="#FFFDF8" stroke="#E5DFD2" strokeWidth="1.8" />
          <Circle cx="32" cy="33" r="8" fill="#F7A81B" />
          <Circle cx="29.5" cy="30.5" r="2.2" fill="#FFD15C" />
        </Svg>
      );

    case 'bread':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="49" rx="20" ry="4.5" fill="#000" fillOpacity="0.08" />
          <Circle cx="32" cy="34" r="17" fill="#E8C27A" />
          <Circle cx="32" cy="34" r="14" fill="#F2D294" />
          <Circle cx="26" cy="29" r="2.5" fill="#BD7B2A" fillOpacity="0.6" />
          <Circle cx="37" cy="32" r="3" fill="#BD7B2A" fillOpacity="0.55" />
          <Circle cx="30" cy="40" r="2.2" fill="#BD7B2A" fillOpacity="0.5" />
        </Svg>
      );

    case 'soup':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="16" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 30c0 12 8 19.5 19 19.5S51 42 51 30H13z" fill="#D94B2B" />
          <Ellipse cx="32" cy="29" rx="19" ry="6" fill="#A93218" />
          <Ellipse cx="32" cy="29" rx="16" ry="4.5" fill="#F2852E" />
          <Path d="M26 19c-1-3 2-5 1-8M33 18c-1-3 2-5 1-8M40 19c-1-3 2-5 1-8" stroke="#E0B499" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );

    case 'spice':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="15" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Rect x="20" y="21" width="24" height="29" rx="5" fill="#C93B28" />
          <Rect x="22" y="15" width="20" height="6" rx="2" fill="#8C4B20" />
          <Rect x="24" y="29" width="16" height="12" rx="2" fill="#FBE8C8" />
          <Circle cx="32" cy="35" r="3" fill="#4BA83B" />
        </Svg>
      );

    case 'pitha':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="50" rx="21" ry="4.5" fill="#000" fillOpacity="0.08" />
          <Ellipse cx="32" cy="43" rx="23" ry="7" fill="#E3D8C6" />
          <Ellipse cx="32" cy="42" rx="21" ry="5.8" fill="#FFFFFF" />
          <Path d="M13 38c2-9 9-13.5 15-13.5 1 4-1.5 9.5-6 12.5-3 2-6 2.3-9 1z" fill="#F4E2B8" stroke="#D9BC85" strokeWidth="1.2" />
          <Path d="M16 34.5l2 1.6m1-4.8l2 1.6m2-4.2l1.6 2" stroke="#C99A55" strokeWidth="1.2" strokeLinecap="round" />
          <Path d="M28 39c1-11 9-16.5 16-16.5 1.5 5-.5 11.5-6 15.5-3.5 2.5-7 2.6-10 1z" fill="#FBEBC6" stroke="#D9BC85" strokeWidth="1.2" />
          <Path d="M32 34.5l2.2 1.5m.6-5.5l2.2 1.6m2-5.2l1.8 2" stroke="#C99A55" strokeWidth="1.2" strokeLinecap="round" />
          <Circle cx="47" cy="38" r="3.2" fill="#8A4B1E" />
          <Circle cx="46.2" cy="37.2" r="1" fill="#C07A3C" />
        </Svg>
      );

    case 'cake':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="53" rx="20" ry="4" fill="#000" fillOpacity="0.08" />
          <Ellipse cx="32" cy="49" rx="22" ry="5" fill="#E6E6E6" />
          <Path d="M14 30v15c0 3 8 5.5 18 5.5s18-2.5 18-5.5V30H14z" fill="#8B4A26" />
          <Path d="M14 37c0 3 8 5.5 18 5.5S50 40 50 37v2.6c0 3-8 5.5-18 5.5s-18-2.5-18-5.5V37z" fill="#F7E1C3" />
          <Ellipse cx="32" cy="30" rx="18" ry="5.5" fill="#FBD7E3" />
          <Path d="M14 30c0 2.5 1.5 4.5 3 4.5s2.5-2 4-2 2.5 3 4.5 3 2.5-2.5 4.5-2.5 2.5 3 4.5 3 2.8-2.5 4.5-2.5 2.5 2.5 4 2.5S50 32.5 50 30" fill="#FBD7E3" />
          <Circle cx="32" cy="23" r="3.6" fill="#D12622" />
          <Circle cx="30.8" cy="21.8" r="1.1" fill="#F57B78" />
          <Path d="M32 19.5c.5-2.5 2-4 4-4.5" stroke="#3F7A2A" strokeWidth="1.3" strokeLinecap="round" />
        </Svg>
      );

    case 'bhorta':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="20" ry="4" fill="#000" fillOpacity="0.08" />
          <Ellipse cx="32" cy="44" rx="23" ry="7.5" fill="#D8D3C8" />
          <Ellipse cx="32" cy="43" rx="21" ry="6" fill="#F6F3EC" />
          <Circle cx="22" cy="37" r="6" fill="#E9B44C" />
          <Circle cx="21" cy="35.5" r="1.6" fill="#F6D58A" />
          <Circle cx="35" cy="36" r="6.4" fill="#C9572C" />
          <Circle cx="34" cy="34.4" r="1.6" fill="#E88A5E" />
          <Circle cx="45" cy="39" r="4.6" fill="#6A8F3A" />
          <Circle cx="44.2" cy="37.8" r="1.2" fill="#9CBF63" />
          <Path d="M24 26c4-3 9-2.5 12 1.5" stroke="#3E9B30" strokeWidth="2.6" strokeLinecap="round" />
          <Path d="M36 27.5c1.4-.4 2.4-1.5 2.6-3" stroke="#2E7A22" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );

    case 'achar':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="54" rx="15" ry="3.5" fill="#000" fillOpacity="0.08" />
          <Rect x="19" y="14" width="26" height="7" rx="2.5" fill="#C93B28" />
          <Rect x="21" y="19" width="22" height="4" rx="1.5" fill="#9E2C1D" />
          <Path d="M18 26c0-2.5 2-4 4-4h20c2 0 4 1.5 4 4v22c0 3-2 5-5 5H23c-3 0-5-2-5-5V26z" fill="#EAF2F5" stroke="#B6C8D4" strokeWidth="1.4" />
          <Path d="M20 31h24v16c0 2.4-1.6 4-4 4H24c-2.4 0-4-1.6-4-4V31z" fill="#E8742A" />
          <Circle cx="26" cy="37" r="3" fill="#F3A33C" />
          <Circle cx="36" cy="40" r="3.4" fill="#C9572C" />
          <Circle cx="29" cy="45" r="2.6" fill="#F3B24C" />
          <Circle cx="39" cy="34" r="2.2" fill="#6FA83E" />
          <Path d="M23 27v18" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.6" strokeLinecap="round" />
        </Svg>
      );

    case 'fastfood':
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="53" rx="19" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 30c0-9 8.5-15 19-15s19 6 19 15H13z" fill="#E59A3A" />
          <Circle cx="25" cy="21" r="1" fill="#FBE3B0" />
          <Circle cx="32" cy="19" r="1" fill="#FBE3B0" />
          <Circle cx="39" cy="22" r="1" fill="#FBE3B0" />
          <Path d="M11 33c3-2.5 6 1.5 9-1s6 1.5 9-1 6 1.5 9-1 6 1.5 9-1 4 .5 6 1.5v1.5H11V33z" fill="#5DB342" />
          <Rect x="12" y="34" width="40" height="4" rx="1.5" fill="#F7C531" />
          <Rect x="12" y="37.5" width="40" height="6" rx="3" fill="#7A3B1A" />
          <Path d="M13 45h38c0 4-3 7-7 7H20c-4 0-7-3-7-7z" fill="#D98A30" />
        </Svg>
      );

    case 'salad':
    default:
      return (
        <Svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <Ellipse cx="32" cy="52" rx="16" ry="3.8" fill="#000" fillOpacity="0.08" />
          <Path d="M13 31c0 11.5 8 19 19 19s19-7.5 19-19H13z" fill="#E6EAE4" />
          <Ellipse cx="32" cy="30" rx="19" ry="5.5" fill="#CBD4C8" />
          <Circle cx="24" cy="26" r="5" fill="#68BD45" />
          <Circle cx="34" cy="23" r="5.5" fill="#4DA336" />
          <Circle cx="41" cy="27" r="4.5" fill="#7AD054" />
          <Circle cx="29" cy="29" r="3.5" fill="#E83C2E" />
          <Circle cx="37" cy="28" r="3" fill="#F7B32B" />
        </Svg>
      );
  }
}

export function CategoryIcon({ iconKey, iconImageUrl, name, size = 44 }: { iconKey?: string; iconImageUrl?: string; name?: string; size?: number }) {
  if (iconImageUrl) return <Pic uri={iconImageUrl} style={{ width: size, height: size, backgroundColor: 'transparent' }} contentFit="contain" />;
  return <PresetFoodSvg iconKey={iconKey || inferIconKeyFromName(name)} size={size} />;
}
