/**
 * The Android admin app's own layout: a green top bar, short switches under it for related pages, and
 * a bottom tab bar for one-hand use. Every page is the same screen the Windows software shows; only the
 * frame around it is different. Pages that are not on a tab are listed under "আরও".
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import { useUnreadChats } from './ChatScreen';
import { toBn } from '../lib/format';
import { Avatar, Badge, C, Card, Muted, T, TILE, type IconName } from '../ui/kit';
import { SECTIONS, type SectionKey } from './Shell';

export type TabKey = 'home' | 'content' | 'drafts' | 'inbox' | 'more';

/** Which pages sit on which bottom tab, as switches under the top bar. Anything else goes under "আরও". */
const TAB_DEFS: { key: TabKey; label: string; icon: IconName; sections: SectionKey[] }[] = [
  { key: 'home', label: 'হোম', icon: 'home', sections: ['dashboard', 'visitors'] },
  { key: 'content', label: 'রেসিপি', icon: 'book-open', sections: ['recipes', 'posts', 'categories'] },
  { key: 'drafts', label: 'খসড়া', icon: 'file-text', sections: ['drafts', 'postDrafts'] },
  { key: 'inbox', label: 'বার্তা', icon: 'message-circle', sections: ['chat', 'comments', 'reports'] },
  { key: 'more', label: 'আরও', icon: 'grid', sections: [] },
];

/** Shorter names for the switches under the top bar. */
const SHORT: Partial<Record<SectionKey, string>> = {
  dashboard: 'সারসংক্ষেপ',
  visitors: 'ভিজিটর',
  recipes: 'রেসিপি',
  posts: 'টিপস ও ব্লগ',
  categories: 'ক্যাটাগরি',
  drafts: 'রেসিপির খসড়া',
  postDrafts: 'টিপস-ব্লগের খসড়া',
  comments: 'মন্তব্য',
  reports: 'রিপোর্ট',
  chat: 'ইউজারের বার্তা',
  customize: 'হোমের নোটিস',
};

/** One line under each page's name in "আরও". */
const ABOUT: Partial<Record<SectionKey, string>> = {
  people: 'ইউজার খোঁজা, মেম্বারশিপ দেওয়া, অ্যাপে বার্তা',
  orders: 'পেমেন্ট যাচাই আর মেম্বারশিপ চালু',
  plans: 'মেম্বারশিপের প্ল্যান আর দাম',
  finance: 'আয় আর খরচের হিসাব',
  customize: 'অ্যাপের হোমে ছবি-ব্যানারসহ নোটিস',
  settings: 'অ্যাডমিন প্রোফাইল, অ্যাকাউন্ট আর ব্লগের Google অ্যাকাউন্ট',
  notify: 'অ্যাপের সবার ফোনে নোটিফিকেশন',
  visitors: 'অ্যাপে কারা কখন এসেছে',
};

const MORE_GROUPS: { title: string; keys: SectionKey[] }[] = [
  { title: 'অ্যাপে জানান', keys: ['customize', 'notify'] },
  { title: 'ইউজার ও টাকা', keys: ['people', 'orders', 'plans', 'finance'] },
  { title: 'অ্যাপ', keys: [] },
  { title: 'অ্যাকাউন্ট', keys: ['settings'] },
];

/** Soft colour tiles for the icons in "আরও" (light background, coloured icon), one colour after another. */
const TONES: [string, string][] = (['green', 'gold', 'blue', 'purple', 'teal', 'red', 'pink', 'orange'] as const).map((k): [string, string] => [TILE[k].soft, TILE[k].bg]);

/**
 * Letter size that keeps the greeting line on one line: the room left beside the logo, bell and photo,
 * divided by the text's width at 1px (Bangla letters, with their marks, are about half as wide as high).
 */
function fitSize(text: string, screen: number): number {
  const room = screen - 32 - 40 - 40 - 42 - 36;
  const perPx = [...text].reduce((a, ch) => a + (/[\u0981-\u0983\u09BC\u09C1-\u09C4\u09CD\u09E2\u09E3]/.test(ch) ? 0.05 : ch === ' ' ? 0.28 : ch === ',' ? 0.25 : 0.5), 0);
  return Math.max(12, Math.min(19, Math.floor((room / perPx) * 2) / 2));
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'শুভ রাত্রি';
  if (h < 12) return 'শুভ সকাল';
  if (h < 16) return 'শুভ দুপুর';
  if (h < 19) return 'শুভ বিকেল';
  return 'শুভ সন্ধ্যা';
}

export function PhoneShell({ startTab, startSection }: { startTab?: TabKey; startSection?: SectionKey } = {}) {
  const { role, user } = useAuth();
  const insets = useSafeAreaInsets();
  const allowed = useMemo(() => SECTIONS.filter((x) => role === 'admin' || !x.adminOnly), [role]);
  const byKey = (k: SectionKey) => allowed.find((x) => x.key === k);

  // Tabs with at least one page this account may open; "আরও" always stays (it holds সেটিংস).
  const tabs = useMemo(
    () =>
      TAB_DEFS.map((t) => ({ ...t, sections: t.sections.filter((k) => allowed.some((a) => a.key === k)) })).filter(
        (t) => t.key === 'more' || t.sections.length > 0
      ),
    [allowed]
  );
  const onTabs = new Set(tabs.flatMap((t) => t.sections));
  const moreKeys = allowed.map((x) => x.key).filter((k) => !onTabs.has(k));

  const startOn = startSection ? tabs.find((t) => t.sections.includes(startSection)) : undefined;
  const [tab, setTab] = useState<TabKey>(startOn?.key ?? (startSection ? 'more' : startTab && tabs.some((t) => t.key === startTab) ? startTab : tabs[0].key));
  // The switch picked on each tab, so coming back to a tab shows the same page.
  const [picked, setPicked] = useState<Partial<Record<TabKey, SectionKey>>>(startOn && startSection ? { [startOn.key]: startSection } : {});
  // A page opened from "আরও".
  const [morePage, setMorePage] = useState<SectionKey | null>(startSection && !startOn ? startSection : null);

  const unread = useUnreadChats(role === 'admin', `${tab}:${picked.inbox || ''}`);
  const [me, setMe] = useState<AdminProfile | null>(null);
  useEffect(() => (role === 'admin' ? onAdminProfile(setMe) : undefined), [role]);

  const go = (k: SectionKey) => {
    const t = tabs.find((x) => x.sections.includes(k));
    if (t) {
      setTab(t.key);
      setPicked((p) => ({ ...p, [t.key]: k }));
      setMorePage(null);
    } else if (byKey(k)) {
      setTab('more');
      setMorePage(k);
    }
  };

  // Android back button: a page from "আরও" goes back to the list, another tab goes back to the first tab.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'more' && morePage) {
        setMorePage(null);
        return true;
      }
      if (tab !== tabs[0].key) {
        setTab(tabs[0].key);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [tab, morePage, tabs]);

  const cur = tabs.find((t) => t.key === tab) ?? tabs[0];
  const sectionKey: SectionKey | null = cur.key === 'more' ? morePage : picked[cur.key] && cur.sections.includes(picked[cur.key]!) ? picked[cur.key]! : cur.sections[0];
  const sec = sectionKey ? byKey(sectionKey) : undefined;
  // Greeting and the whole name (for example "শুভ সকাল, রান্না শিখুন") on one line; the letters get smaller to fit.
  const name = (role === 'admin' && me?.name ? me.name : user?.displayName || '').trim() || 'অ্যাডমিন';

  const title = cur.key === 'home' ? `${greeting()}, ${name}` : cur.key === 'more' ? (sec ? (sec.key === 'customize' ? SHORT.customize! : sec.label) : 'আরও') : cur.label;
  const subtitle =
    cur.key === 'home'
      ? 'আজ অ্যাপে কী হচ্ছে, এক নজরে'
      : cur.key === 'more'
        ? sec
          ? ABOUT[sec.key] || ''
          : 'বাকি সব পাতা আর সেটিংস'
        : cur.key === 'inbox'
          ? 'ইউজারের বার্তা, মন্তব্য আর রিপোর্ট'
          : cur.key === 'drafts'
            ? 'প্রকাশের অপেক্ষায় থাকা লেখা'
            : 'রেসিপি, টিপস, ব্লগ আর ক্যাটাগরি';

  const Comp = sec?.Comp;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <Header
        top={insets.top}
        fit={cur.key === 'home'}
        title={title}
        subtitle={subtitle}
        back={cur.key === 'more' && !!sec ? () => setMorePage(null) : undefined}
        unread={role === 'admin' ? unread : 0}
        onBell={role === 'admin' ? () => go('chat') : undefined}
        initial={(user?.displayName || user?.email || 'অ').trim().charAt(0).toUpperCase()}
        photo={role === 'admin' ? me?.shownPhoto : undefined}
        onAvatar={() => go('settings')}
        quick={
          cur.key === 'home'
            ? [
                byKey('recipes') && { icon: 'book-open' as IconName, label: 'রেসিপি', onPress: () => go('recipes') },
                byKey('drafts') && { icon: 'file-text' as IconName, label: 'খসড়া', onPress: () => go('drafts') },
                byKey('comments') && { icon: 'message-circle' as IconName, label: 'মন্তব্য', onPress: () => go('comments') },
                byKey('customize') && { icon: 'bell' as IconName, label: 'নোটিশ', onPress: () => go('customize') },
              ].filter(Boolean) as QuickItem[]
            : undefined
        }
      />

      {cur.key !== 'more' && cur.sections.length > 1 ? (
        <Segments
          items={cur.sections.map((k) => ({ key: k, label: SHORT[k] || byKey(k)?.label || k, badge: k === 'chat' ? unread : 0 }))}
          value={sectionKey!}
          onChange={(k) => setPicked((p) => ({ ...p, [cur.key]: k }))}
        />
      ) : null}

      <View style={{ flex: 1 }}>
        {cur.key === 'more' && !sec ? (
          <MoreList keys={moreKeys} byKey={byKey} onOpen={(k) => setMorePage(k)} user={user?.displayName || ''} email={user?.email || user?.phoneNumber || ''} role={role} me={role === 'admin' ? me : null} />
        ) : Comp && sec ? (
          <Comp key={sec.key} go={go} />
        ) : null}
      </View>

      <BottomBar
        bottom={insets.bottom}
        tabs={tabs.map((t) => ({ key: t.key, label: t.label, icon: t.icon, badge: t.key === 'inbox' ? unread : 0 }))}
        value={cur.key}
        onChange={(k) => {
          if (k === tab && k === 'more') setMorePage(null);
          setTab(k);
        }}
      />
    </View>
  );
}

interface QuickItem {
  icon: IconName;
  label: string;
  onPress: () => void;
}

function Header({
  top,
  fit,
  title,
  subtitle,
  back,
  unread,
  onBell,
  initial,
  photo,
  onAvatar,
  quick,
}: {
  top: number;
  fit?: boolean;
  title: string;
  subtitle: string;
  back?: () => void;
  unread: number;
  onBell?: () => void;
  initial: string;
  photo?: string;
  onAvatar: () => void;
  quick?: QuickItem[];
}) {
  const { width } = useWindowDimensions();
  return (
    <View style={{ backgroundColor: C.primary, paddingTop: top + 8, paddingBottom: quick ? 18 : 16, paddingHorizontal: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' }}>
      {/* Two soft circles give the bar some depth without a picture. */}
      <View pointerEvents="none" style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.06)', top: -90, right: -60 }} />
      <View pointerEvents="none" style={{ position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(217,178,92,0.12)', bottom: -70, left: -30 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {back ? (
          <Pressable onPress={back} hitSlop={8} accessibilityLabel="ফিরে যান" style={({ pressed }) => [hb, { opacity: pressed ? 0.7 : 1 }]}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
        ) : (
          <Image source={require('../../assets/icon-tile.png')} style={{ width: 40, height: 40, borderRadius: 12 }} resizeMode="contain" />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={fit ? fitSize(title, width) : 19} weight="bold" color="#fff" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T size={12.5} color="#CFE3D3" numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {onBell ? (
          <Pressable onPress={onBell} hitSlop={6} accessibilityLabel="ইউজারের বার্তা" style={({ pressed }) => [hb, { opacity: pressed ? 0.7 : 1 }]}>
            <Feather name="bell" size={19} color="#fff" />
            {unread > 0 ? (
              <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#E3B44F', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.primary }}>
                <T size={10} weight="bold" color="#2B2B2B" style={{ lineHeight: 13 }}>
                  {unread > 9 ? '৯+' : toBn(unread)}
                </T>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        <Pressable onPress={onAvatar} hitSlop={6} accessibilityLabel="সেটিংস" style={({ pressed }) => [{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#E3C77E', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', opacity: pressed ? 0.8 : 1 }]}>
          {photo ? (
            <Avatar uri={photo} size={38} />
          ) : (
            <T size={16} weight="bold" color={C.primaryDark}>
              {initial}
            </T>
          )}
        </Pressable>
      </View>
      {quick && quick.length ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          {quick.map((q) => (
            <Pressable key={q.label} onPress={q.onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 18, backgroundColor: pressed ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)' })}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Feather name={q.icon} size={18} color={C.primary} />
              </View>
              <T size={12} weight="semibold" color="#fff" numberOfLines={1}>
                {q.label}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const hb = { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center' as const, justifyContent: 'center' as const };

function Segments<K extends string>({ items, value, onChange }: { items: { key: K; label: string; badge: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 }}>
        {items.map((it) => {
          const on = it.key === value;
          return (
            <Pressable
              key={it.key}
              onPress={() => onChange(it.key)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                height: 38,
                paddingHorizontal: 16,
                borderRadius: 19,
                backgroundColor: on ? C.primaryDark : C.surface,
                borderWidth: 1,
                borderColor: on ? C.primaryDark : C.border,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <T size={13.5} weight="semibold" color={on ? '#fff' : C.text}>
                {it.label}
              </T>
              {it.badge > 0 ? (
                <View style={{ minWidth: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: on ? '#E3C77E' : C.accent, alignItems: 'center' }}>
                  <T size={11} weight="bold" color={on ? C.primaryDark : '#fff'}>
                    {toBn(it.badge)}
                  </T>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function BottomBar<K extends string>({ bottom, tabs, value, onChange }: { bottom: number; tabs: { key: K; label: string; icon: IconName; badge: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: C.surface,
        paddingTop: 8,
        paddingBottom: Math.max(bottom, 8) + 4,
        paddingHorizontal: 6,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderTopWidth: 1,
        borderColor: C.border,
        elevation: 12,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: -3 },
      }}
    >
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <Pressable key={t.key} onPress={() => onChange(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <View style={{ width: 58, height: 32, borderRadius: 16, backgroundColor: on ? C.primarySoft : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={t.icon} size={20} color={on ? C.primary : C.muted} />
              {t.badge > 0 ? <View style={{ position: 'absolute', top: 3, right: 13, width: 9, height: 9, borderRadius: 5, backgroundColor: C.accent, borderWidth: 1.5, borderColor: on ? C.primarySoft : C.surface }} /> : null}
            </View>
            <T size={11.5} weight={on ? 'bold' : 'medium'} color={on ? C.primary : C.muted} numberOfLines={1}>
              {t.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function MoreList({
  keys,
  byKey,
  onOpen,
  user,
  email,
  role,
  me,
}: {
  keys: SectionKey[];
  byKey: (k: SectionKey) => (typeof SECTIONS)[number] | undefined;
  onOpen: (k: SectionKey) => void;
  user: string;
  email: string;
  role: string;
  me: AdminProfile | null;
}) {
  // Pages not named in a group (for example one added later) go under "অ্যাপ".
  const named = new Set(MORE_GROUPS.flatMap((g) => g.keys));
  const extra = keys.filter((k) => !named.has(k));
  const groups = MORE_GROUPS.map((g) => ({ title: g.title, keys: [...g.keys.filter((k) => keys.includes(k)), ...(g.title === 'অ্যাপ' ? extra : [])] })).filter((g) => g.keys.length);
  let n = 0;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <View style={{ borderRadius: 24, backgroundColor: C.primaryDark, padding: 16, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(217,178,92,0.18)', top: -70, right: -40 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.06)', bottom: -50, left: 60 }} />
        <Pressable onPress={() => onOpen('settings')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ borderWidth: 2, borderColor: '#E3C77E', borderRadius: 32, padding: 2 }}>
            <Avatar uri={me?.shownPhoto} name={me?.name || user || email} size={56} bg="#D9B25C" />
          </View>
          <View style={{ flex: 1 }}>
            <T size={16.5} weight="bold" color="#fff" numberOfLines={1}>
              {me?.name || user || email || '—'}
            </T>
            <T size={12} color="#CFE3D3" numberOfLines={1}>
              {me ? 'অ্যাপে আপনার উত্তরে এই নাম আর ছবি দেখায়' : email}
            </T>
            <View style={{ marginTop: 6, flexDirection: 'row' }}>
              <Badge label={role === 'admin' ? 'অ্যাডমিন' : 'মডারেটর'} tone="gold" />
            </View>
          </View>
          {me ? <Feather name="edit-2" size={17} color="#E3C77E" /> : null}
        </Pressable>
      </View>
      {groups.map((g) => (
        <View key={g.title}>
          <T size={13} weight="semibold" color={C.muted} style={{ marginBottom: 8, marginLeft: 4 }}>
            {g.title}
          </T>
          <Card pad={6}>
            {g.keys.map((k, i) => {
              const sec = byKey(k);
              if (!sec) return null;
              const [bg, fg] = TONES[n++ % TONES.length];
              return (
                <Row key={k} first={i === 0} onPress={() => onOpen(k)}>
                  <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name={sec.icon} size={19} color={fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="semibold">
                      {k === 'customize' ? SHORT.customize : sec.label}
                    </T>
                    {ABOUT[k] ? (
                      <Muted size={12} style={{ lineHeight: 17 }}>
                        {ABOUT[k]}
                      </Muted>
                    ) : null}
                  </View>
                  <Feather name="chevron-right" size={18} color={C.faint} />
                </Row>
              );
            })}
          </Card>
        </View>
      ))}
    </ScrollView>
  );
}

function Row({ children, first, onPress }: { children: ReactNode; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 10,
        paddingVertical: 11,
        borderRadius: 16,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: '#F2EFE8',
        backgroundColor: pressed ? '#F6F4EE' : 'transparent',
      })}
    >
      {children}
    </Pressable>
  );
}
