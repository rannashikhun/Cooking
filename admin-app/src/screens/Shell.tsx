import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { isDefaultConnection } from '../lib/connection';
import { C, IconBtn, Muted, PHONE, T, useWide, type IconName } from '../ui/kit';
import { toBn } from '../lib/format';
import { DashboardScreen } from './DashboardScreen';
import { VisitorsScreen } from './VisitorsScreen';
import { CustomizeScreen } from './CustomizeScreen';
import { RecipesScreen } from './RecipesScreen';
import { DraftsScreen } from './DraftsScreen';
import { PostDraftsScreen } from './PostDraftsScreen';
import { PostsScreen } from './PostsScreen';
import { CategoriesScreen } from './CategoriesScreen';
import { ReportsScreen } from './ReportsScreen';
import { CommentsScreen } from './CommentsScreen';
import { ContactMessagesScreen } from './ContactMessagesScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { countUnreadContactMessages } from '../lib/data/contactData';
import { startQueueWorker } from '../lib/push';
import { desktopBridge } from '../lib/desktop';
import { PeopleScreen } from './PeopleScreen';
import { PlansScreen } from './PlansScreen';
import { OrdersScreen } from './OrdersScreen';
import { FinanceScreen } from './FinanceScreen';
import { SettingsScreen } from './SettingsScreen';
import { PhoneShell } from './PhoneShell';

export type SectionKey = 'dashboard' | 'visitors' | 'customize' | 'recipes' | 'drafts' | 'posts' | 'postDrafts' | 'categories' | 'reports' | 'comments' | 'contact' | 'notify' | 'people' | 'orders' | 'plans' | 'finance' | 'settings';

export interface SectionProps {
  go: (k: SectionKey) => void;
}

export const SECTIONS: { key: SectionKey; label: string; icon: IconName; adminOnly: boolean; Comp: ComponentType<SectionProps> }[] = [
  { key: 'dashboard', label: 'ড্যাশবোর্ড', icon: 'grid', adminOnly: true, Comp: DashboardScreen },
  { key: 'visitors', label: 'ভিজিটর', icon: 'activity', adminOnly: true, Comp: VisitorsScreen },
  { key: 'customize', label: 'অ্যাপ কাস্টমাইজ', icon: 'sliders', adminOnly: true, Comp: CustomizeScreen },
  { key: 'recipes', label: 'রেসিপি', icon: 'book-open', adminOnly: false, Comp: RecipesScreen },
  { key: 'drafts', label: 'খসড়া রেসিপি', icon: 'file-text', adminOnly: false, Comp: DraftsScreen },
  { key: 'posts', label: 'টিপস ও ব্লগ', icon: 'feather', adminOnly: false, Comp: PostsScreen },
  { key: 'postDrafts', label: 'খসড়া টিপস ও ব্লগ', icon: 'edit-3', adminOnly: false, Comp: PostDraftsScreen },
  { key: 'categories', label: 'ক্যাটাগরি', icon: 'tag', adminOnly: false, Comp: CategoriesScreen },
  { key: 'reports', label: 'রিপোর্ট ইনবক্স', icon: 'flag', adminOnly: true, Comp: ReportsScreen },
  { key: 'comments', label: 'মন্তব্য', icon: 'message-circle', adminOnly: true, Comp: CommentsScreen },
  { key: 'contact', label: 'যোগাযোগ বার্তা', icon: 'mail', adminOnly: true, Comp: ContactMessagesScreen },
  { key: 'notify', label: 'নোটিফিকেশন পাঠান', icon: 'bell', adminOnly: true, Comp: NotificationsScreen },
  { key: 'people', label: 'ইউজার ও মেম্বার', icon: 'users', adminOnly: true, Comp: PeopleScreen },
  { key: 'orders', label: 'পেমেন্ট ও মেম্বারশিপ', icon: 'credit-card', adminOnly: true, Comp: OrdersScreen },
  { key: 'plans', label: 'মেম্বারশিপ প্ল্যান', icon: 'award', adminOnly: true, Comp: PlansScreen },
  { key: 'finance', label: 'আয় ও খরচ', icon: 'dollar-sign', adminOnly: true, Comp: FinanceScreen },
  { key: 'settings', label: 'সেটিংস', icon: 'settings', adminOnly: false, Comp: SettingsScreen },
];

export function Shell() {
  // The Android admin app has its own design (bottom tabs); the Windows software keeps the side menu.
  if (PHONE) return <PhoneShell />;
  return <DesktopShell />;
}

function DesktopShell() {
  const { role, user } = useAuth();
  const { conn } = useConnection();
  const wide = useWide();
  const allowed = SECTIONS.filter((x) => role === 'admin' || !x.adminOnly);
  const [current, setCurrent] = useState<SectionKey>(allowed[0].key);
  const [menuOpen, setMenuOpen] = useState(false);
  // Unread contact-form messages, shown beside "যোগাযোগ বার্তা" (one read each time a page is opened).
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (role !== 'admin') return;
    let gone = false;
    countUnreadContactMessages()
      .then((n) => !gone && setUnread(n))
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [role, current]);
  // Windows app with the notification key: sends the requests the Android admin app leaves (while this app is open).
  useEffect(() => {
    if (role !== 'admin' || !desktopBridge()?.fcmKeyStatus) return;
    return startQueueWorker();
  }, [role]);
  const sec = allowed.find((x) => x.key === current) ?? allowed[0];
  const go = (k: SectionKey) => {
    setCurrent(k);
    setMenuOpen(false);
  };

  const nav = (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 18, paddingBottom: 14 }}>
        <Image source={require('../../assets/icon-tile.png')} style={{ width: 42, height: 42, borderRadius: 11 }} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <T size={16} weight="bold" color="#fff">
            রান্না শিখুন
          </T>
          <T size={12} color="#E3C77E">
            অ্যাপ অ্যাডমিন
          </T>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 10, gap: 2 }}>
        {allowed.map((x) => {
          const on = x.key === sec.key;
          return (
            <Pressable
              key={x.key}
              onPress={() => go(x.key)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 12,
                paddingVertical: 11,
                borderRadius: 12,
                borderLeftWidth: 3,
                borderLeftColor: on ? '#D9B25C' : 'transparent',
                backgroundColor: on ? 'rgba(255,255,255,0.12)' : pressed ? 'rgba(255,255,255,0.06)' : 'transparent',
              })}
            >
              <Feather name={x.icon} size={18} color={on ? '#E3C77E' : '#B9CFBE'} />
              <T size={14.5} weight={on ? 'semibold' : 'medium'} color={on ? '#fff' : '#DDEADF'} style={{ flex: 1 }}>
                {x.label}
              </T>
              {x.key === 'contact' && unread > 0 ? (
                <View style={{ minWidth: 22, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: '#D9B25C', alignItems: 'center' }}>
                  <T size={12} weight="bold" color="#2B2B2B">
                    {toBn(unread)}
                  </T>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' }}>
        <T size={12} color="#C8DCCB" numberOfLines={1}>
          {user?.email}
        </T>
        <T size={11} color="#9FBFA4" numberOfLines={1}>
          {role === 'admin' ? 'অ্যাডমিন' : 'মডারেটর'} · {isDefaultConnection(conn) ? 'অ্যাপের প্রজেক্ট' : conn.label}
        </T>
      </View>
    </View>
  );

  const Comp = sec.Comp;
  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg }}>
        <View style={{ width: 248, backgroundColor: C.sidebar }}>{nav}</View>
        <View style={{ flex: 1 }}>
          <Comp key={sec.key} go={go} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: C.sidebar }}>
        <IconBtn icon="menu" color="#fff" onPress={() => setMenuOpen(true)} label="মেনু" />
        <Feather name={sec.icon} size={17} color="#C8DCCB" />
        <T size={16} weight="bold" color="#fff" style={{ flex: 1 }}>
          {sec.label}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <Comp key={sec.key} go={go} />
      </View>
      <SideDrawer visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {nav}
      </SideDrawer>
    </View>
  );
}

/** The phone's side menu. It draws over the whole screen, so its items stay clear of the status bar and the navigation buttons. */
export function SideDrawer({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ width: 270 + insets.left, backgroundColor: C.sidebar, paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left }}>{children}</View>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose}>
          <Muted> </Muted>
        </Pressable>
      </View>
    </Modal>
  );
}
