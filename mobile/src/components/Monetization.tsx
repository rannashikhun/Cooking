import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useShowAds } from '../hooks/useShowAds';
import { initAds } from '../lib/ads';
import { watchPlayPurchases } from '../lib/billing';
import { tierLabel } from '../lib/membership';

/**
 * Starts ads for people who see them (never for members, so they get no
 * consent form either) and listens for Google Play purchases while the app runs.
 */
export function MonetizationBridge() {
  const showAds = useShowAds();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const toast = useToast();
  const uid = user?.uid;

  useEffect(() => {
    if (showAds) initAds().catch(() => {});
  }, [showAds]);

  useEffect(() => {
    if (!uid || !theme.purchasesEnabled) return;
    return watchPlayPurchases(uid, {
      onActivated: (tier) => toast(tier ? `${tierLabel(tier)} মেম্বারশিপ চালু হয়েছে। এখন অ্যাপে বিজ্ঞাপন দেখাবে না।` : 'মেম্বারশিপ চালু হয়েছে।'),
      onPending: () => toast('Google Play পেমেন্টটি এখনো প্রক্রিয়াধীন। শেষ হলে মেম্বারশিপ নিজে থেকে চালু হবে।'),
      onFailed: () => toast('কেনাটা এখনই যাচাই করা যায়নি। একটু পরে মেম্বারশিপ পাতায় "কেনাকাটা ফিরিয়ে আনুন" চাপুন।'),
    });
  }, [uid, theme.purchasesEnabled, toast]);

  return null;
}
