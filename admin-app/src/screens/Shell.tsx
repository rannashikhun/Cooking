import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { isDefaultConnection } from '../lib/connection';
import { Avatar, C, IconBtn, Muted, PHONE, T, useWide, type IconName } from '../ui/kit';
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
import { ChatScreen, useUnreadChats } from './ChatScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import { startQueueWorker } from '../lib/push';
import { desktopBridge } from '../lib/desktop';
import { PeopleScreen } from './PeopleScreen';
import { PlansScreen } from './PlansScreen';
import { OrdersScreen } from './OrdersScreen';
import { FinanceScreen } from './FinanceScreen';
import { SettingsScreen } from './SettingsScreen';
import { PhoneShell } from './PhoneShell';

export type SectionKey = 'dashboard' | 'visitors' | 'customize' | 'recipes' | 'drafts' | 'posts' | 'postDrafts' | 'categories' | 'reports' | 'comments' | 'chat' | 'notify' | 'people' | 'orders' | 'plans' | 'finance' | 'settings';

export interface SectionProps {
  go: (k: SectionKey) => void;
}

/** The groups of the Windows software's side menu, in order. */
export type NavGroup = 'main' | 'content' | 'talk' | 'app' | 'money' | 'account';
export const NAV_GROUPS: { key: NavGroup; label: string }[] = [
  { key: 'main', label: 'এক নজরে' },
  { key: 'content', label: 'রেসিপি ও লেখা' },
  { key: 'talk', label: 'ইউজারের সাথে' },
  { key: 'app', label: 'অ্যাপ' },
  { key: 'money', label: 'মেম্বার ও টাকা' },
  { key: 'account', label: 'অ্যাকাউন্ট' },
];

export const SECTIONS: { key: SectionKey; label: string; icon: IconName; adminOnly: boolean; group: NavGroup; Comp: ComponentType<SectionProps> }[] = [
  { key: 'dashboard', label: 'ড্যাশবোর্ড', icon: 'grid', adminOnly: true, group: 'main', Comp: DashboardScreen },
  { key: 'visitors', label: 'ভিজিটর', icon: 'activity', adminOnly: true, group: 'main', Comp: VisitorsScreen },
  { key: 'recipes', label: 'রেসিপি', icon: 'book-open', adminOnly: false, group: 'content', Comp: RecipesScreen },
  { key: 'drafts', label: 'খসড়া রেসিপি', icon: 'file-text', adminOnly: false, group: 'content', Comp: DraftsScreen },
  { key: 'posts', label: 'টিপস ও ব্লগ', icon: 'feather', adminOnly: false, group: 'content', Comp: PostsScreen },
  { key: 'postDrafts', label: 'খসড়া টিপস ও ব্লগ', icon: 'edit-3', adminOnly: false, group: 'content', Comp: PostDraftsScreen },
  { key: 'categories', label: 'ক্যাটাগরি', icon: 'tag', adminOnly: false, group: 'content', Comp: CategoriesScreen },
  { key: 'chat', label: 'ইউজারের বার্তা', icon: 'message-square', adminOnly: true, group: 'talk', Comp: ChatScreen },
  { key: 'comments', label: 'মন্তব্য', icon: 'message-circle', adminOnly: true, group: 'talk', Comp: CommentsScreen },
  { key: 'reports', label: 'রিপোর্ট ইনবক্স', icon: 'flag', adminOnly: true, group: 'talk', Comp: ReportsScreen },
  { key: 'notify', label: 'নোটিফিকেশন পাঠান', icon: 'send', adminOnly: true, group: 'talk', Comp: NotificationsScreen },
  { key: 'customize', label: 'হোমের নোটিস', icon: 'layout', adminOnly: true, group: 'app', Comp: CustomizeScreen },
  { key: 'people', label: 'ইউজার ও মেম্বার', icon: 'users', adminOnly: true, group: 'money', Comp: PeopleScreen },
  { key: 'orders', label: 'পেমেন্ট ও মেম্বারশিপ', icon: 'credit-card', adminOnly: true, group: 'money', Comp: OrdersScreen },
  { key: 'plans', label: 'মেম্বারশিপ প্ল্যান', icon: 'award', adminOnly: true, group: 'money', Comp: PlansScreen },
  { key: 'finance', label: 'আয় ও খরচ', icon: 'dollar-sign', adminOnly: true, group: 'money', Comp: FinanceScreen },
  { key: 'settings', label: 'সেটিংস', icon: 'settings', adminOnly: false, group: 'account', Comp: SettingsScreen },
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
  // People waiting for an answer, shown beside "ইউজারের বার্তা" (one small count each time a page is opened).
  const unread = useUnreadChats(role === 'admin', current);
  const [me, setMe] = useState<AdminProfile | null>(null);
  useEffect(() => (role === 'admin' ? onAdminProfile(setMe) : undefined), [role]);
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
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 10 }}>
        {NAV_GROUPS.map((g) => {
          const items = allowed.filter((x) => x.group === g.key);
          if (!items.length) return null;
          return (
            <View key={g.key} style={{ marginTop: 8 }}>
              <T size={11} weight="semibold" color="#8FB297" style={{ paddingHorizontal: 12, marginBottom: 2, letterSpacing: 0.6 }}>
                {g.label}
              </T>
              {items.map((x) => {
                const on = x.key === sec.key;
                const badge = x.key === 'chat' ? unread : 0;
                return (
                  <Pressable
                    key={x.key}
                    onPress={() => go(x.key)}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 11,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      marginVertical: 1,
                      borderRadius: 11,
                      backgroundColor: on ? 'rgba(255,255,255,0.14)' : pressed ? 'rgba(255,255,255,0.06)' : 'transparent',
                    })}
                  >
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 9,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? '#D9B25C' : 'rgba(255,255,255,0.07)',
                      }}
                    >
                      <Feather name={x.icon} size={15} color={on ? '#22362A' : '#B9CFBE'} />
                    </View>
                    <T size={14} weight={on ? 'semibold' : 'medium'} color={on ? '#fff' : '#DDEADF'} style={{ flex: 1 }} numberOfLines={1}>
                      {x.label}
                    </T>
                    {badge > 0 ? (
                      <View style={{ minWidth: 22, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: '#E46B5F', alignItems: 'center' }}>
                        <T size={12} weight="bold" color="#fff">
                          {toBn(badge)}
                        </T>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
      <Pressable
        onPress={() => go('settings')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          padding: 14,
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.12)',
          backgroundColor: pressed ? 'rgba(255,255,255,0.06)' : 'transparent',
        })}
      >
        <Avatar uri={me?.shownPhoto} name={me?.name || user?.email || ''} size={36} bg="#D9B25C" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} weight="semibold" color="#fff" numberOfLines={1}>
            {role === 'admin' ? me?.name || 'অ্যাডমিন' : user?.email || 'মডারেটর'}
          </T>
          <T size={11} color="#9FBFA4" numberOfLines={1}>
            {role === 'admin' ? 'অ্যাডমিন' : 'মডারেটর'} · {isDefaultConnection(conn) ? user?.email || 'অ্যাপের প্রজেক্ট' : conn.label}
          </T>
        </View>
      </Pressable>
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
