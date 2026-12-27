/**
 * Only for the automatic phone test: opened with rannashikhunadmin://layout-check?show=menu|sheet|dialog,
 * it shows the side menu, an edit sheet and a question box with made-up text, so the test can take
 * screenshots and check that nothing sits under the status bar or the navigation buttons.
 * It reads and writes nothing in the database (show=draft downloads one public recipe folder from GitHub).
 */
import { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { loadRepoDraft } from '../lib/data/draftData';
import { blogRecipes, countComments, parseReportMessage } from '../lib/data/commentData';
import { DEFAULT_CONNECTION, loadConnection } from '../lib/connection';
import { ConnCtx } from '../context/ConnectionContext';
import { connectFirebase } from '../lib/firebase';
import { RecipeCommentsSheet } from './CommentsScreen';
import { ChatScreen } from './ChatScreen';
import { CustomizeScreen } from './CustomizeScreen';
import { normalizeAppConfig, type AppNotice } from '../lib/appConfig';
import { APP_LOGO_DATA_URL } from '../lib/logoData';
import { SAMPLE_NOTICE, isExpired, noticeProblems, parseRich, plainFromRich } from '../lib/notices';
import { NotificationsScreen } from './NotificationsScreen';
import { fcmData, limitProblem, newRecipeMessage, pushProblems, tapPayload, type PushLogItem } from '../lib/push';
import type { ChatMessage, ChatThread } from '../lib/data/chatData';
import { Feather } from '@expo/vector-icons';
import { Btn, C, Card, Field, H2, IconBtn, Muted, Note, Row, Sheet, T, useUi } from '../ui/kit';
import { DesktopShell, SideDrawer, type SectionKey } from './Shell';
import { DashSample, type DashData } from './DashboardScreen';
import type { DayStats } from '../lib/data/statsData';
import { PhoneShell, type TabKey } from './PhoneShell';
import { AuthTestProvider } from '../context/AuthContext';
import { listPostDrafts, loadPostDraft, type PostDraft } from '../lib/data/postDraftData';
import { PostEditor } from './PostDraftsScreen';
import { emptyPost, listPosts, postRowProblem, type PostRow } from '../lib/data/postData';
import { PostRowEditor } from './PostsScreen';

const ITEMS = ['ড্যাশবোর্ড', 'ভিজিটর', 'অ্যাপ কাস্টমাইজ', 'রেসিপি', 'ক্যাটাগরি', 'ইউজার', 'প্ল্যান', 'অর্ডার', 'আয় ও খরচ', 'সেটিংস'];

/** show=draft: opens a known recipe folder (same layout as a draft) the way "খুলুন" does, to check pictures load on the phone. */
const TEST_BASE = 'https://raw.githubusercontent.com/rannashikhun/cooking/main/public/imports';

function DraftCheck() {
  const [text, setText] = useState('খসড়া পরীক্ষা চলছে…');
  const [imgs, setImgs] = useState<string[]>([]);
  useEffect(() => {
    loadRepoDraft('egg-chilli', (m) => setText(m), TEST_BASE)
      .then((r) => {
        const line = `DRAFTCHECK OK cover=${r.card.imageUrl.length} steps=${r.body.steps.length} stepImgs=${r.body.steps.map((x) => x.image.length).join(',')} warnings=${r.warnings.join('|') || 'none'}`;
        console.log(line);
        setText(line);
        setImgs([r.card.imageUrl, r.body.steps[0]?.image || ''].filter(Boolean));
      })
      .catch((e) => {
        const line = `DRAFTCHECK ERR ${e instanceof Error ? e.message : String(e)}`;
        console.log(line);
        setText(line);
      });
  }, []);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
      {imgs.map((u, i) => (
        <Image key={i} source={{ uri: u }} style={{ width: 240, height: 180, marginTop: 10, borderRadius: 8 }} />
      ))}
    </ScrollView>
  );
}

/**
 * show=comments: reads the blog's recipe list and counts comments on the first recipes (both public reads,
 * nothing is changed), checks the report-message reader, then opens the comments sheet for the recipe
 * with the most comments, so the test can take a screenshot.
 */
const SAMPLE_REPORT =
  '[মন্তব্য রিপোর্ট] রেসিপি: পরীক্ষা (ঝাল) রেসিপি (test-recipe) · মন্তব্য: cmt_1_abcde · লিখেছেন: রহিম (uid_1) · লেখা: "নমুনা "লেখা"" (ছবিসহ)\nকারণ: স্প্যাম বা বিজ্ঞাপন · লিংক দিয়েছে';

function CommentsCheck() {
  const [text, setText] = useState('মন্তব্য পরীক্ষা চলছে…');
  const [pick, setPick] = useState<{ id: string; title: string } | null>(null);
  useEffect(() => {
    (async () => {
      connectFirebase(await loadConnection());
      const p = parseReportMessage(SAMPLE_REPORT);
      if (!p || p.recipeId !== 'test-recipe' || p.reason !== 'spam' || p.note !== 'লিংক দিয়েছে' || !p.hasImage) throw new Error('report parse');
      const list = await blogRecipes('https://ranna-shikhun.blogspot.com');
      const counts = await Promise.all(list.slice(0, 8).map((r) => countComments(r.id)));
      let best = 0;
      counts.forEach((n, i) => {
        if (n > counts[best]) best = i;
      });
      const line = `COMMENTSCHECK OK recipes=${list.length} counts=${counts.join(',')}`;
      console.log(line);
      setText(line);
      if (list[best]) setPick({ id: list[best].id, title: list[best].title });
    })().catch((e) => {
      const line = `COMMENTSCHECK ERR ${e instanceof Error ? e.message : String(e)}`;
      console.log(line);
      setText(line);
    });
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
      {pick ? <RecipeCommentsSheet recipeId={pick.id} title={pick.title} onClose={() => undefined} testReply /> : null}
    </View>
  );
}

/**
 * show=postdraft: opens the made-up tip and blog drafts in admin-app/test-fixtures (same layout as the real ones)
 * the way "খসড়া টিপস ও ব্লগ" does, lists them (a public read of tips/), and shows the editor. Publishes nothing.
 */
const POST_TEST_BASE = `https://raw.githubusercontent.com/rannashikhun/cooking/${process.env.EXPO_PUBLIC_BUILD_REF || 'main'}/admin-app/test-fixtures/drafts`;

function PostDraftCheck() {
  const [text, setText] = useState('টিপস ও ব্লগের খসড়া পরীক্ষা চলছে…');
  const [blog, setBlog] = useState<PostDraft | null>(null);
  useEffect(() => {
    (async () => {
      connectFirebase(await loadConnection());
      const tip = await loadPostDraft('tip', 'tip-test-sample', undefined, POST_TEST_BASE);
      const b = await loadPostDraft('blog', 'blog-test-sample', undefined, POST_TEST_BASE);
      const list = await listPostDrafts('tip', false, POST_TEST_BASE);
      if (!tip.draft.title || !tip.draft.content || !tip.draft.summary) throw new Error('tip text');
      if (!b.draft.title || !b.draft.summary || !b.draft.authorName) throw new Error('blog text');
      if (!tip.draft.imageUrl.startsWith('data:image/') || !b.draft.imageUrl.startsWith('data:image/')) throw new Error('images');
      if (list.error || list.items.length !== 1) throw new Error(`list ${list.items.length} ${list.error}`);
      const line = `POSTDRAFTCHECK OK tipImg=${tip.draft.imageUrl.length} blogImg=${b.draft.imageUrl.length} list=${list.items.length} warnings=${[...tip.warnings, ...b.warnings].join('|') || 'none'}`;
      console.log(line);
      setText(line);
      setBlog(b.draft);
    })().catch((e) => {
      const line = `POSTDRAFTCHECK ERR ${e instanceof Error ? e.message : String(e)}`;
      console.log(line);
      setText(line);
    });
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
      {blog ? <PostEditor initial={blog} warnings={[]} onClose={() => undefined} onPublish={async () => undefined} /> : null}
    </View>
  );
}

/**
 * show=posts: lists the tips and blog posts the way "টিপস ও ব্লগ" does (public reads) and opens the editor on the
 * first blog post, so the test can take a screenshot. Saves nothing.
 */
function PostsCheck() {
  const [text, setText] = useState('টিপস ও ব্লগ পরীক্ষা চলছে…');
  const [open, setOpen] = useState<PostRow | null>(null);
  useEffect(() => {
    (async () => {
      const t0 = Date.now();
      const late = setTimeout(() => console.log('POSTSCHECK ERR no answer from the database after 100 s'), 100_000);
      connectFirebase(await loadConnection());
      if (!postRowProblem(emptyPost('tip'))) throw new Error('empty tip passed the checks');
      const tips = await listPosts('tip');
      console.log(`POSTSSTEP tips=${tips.length} in ${Date.now() - t0} ms`);
      const blogs = await listPosts('blog');
      clearTimeout(late);
      const line = `POSTSCHECK OK tips=${tips.length} blogs=${blogs.length} ms=${Date.now() - t0}`;
      console.log(line);
      setText(line);
      setOpen(blogs[0] || tips[0] || emptyPost('blog'));
    })().catch((e) => {
      const line = `POSTSCHECK ERR ${e instanceof Error ? e.message : String(e)}`;
      console.log(line);
      setText(line);
    });
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
      {open ? <PostRowEditor initial={open} onClose={() => undefined} onSaved={() => undefined} /> : null}
    </View>
  );
}

/** show=chat: the "ইউজারের বার্তা" page with made-up conversations and one open (reads and writes nothing). */
const T0 = Date.now();
const SAMPLE_THREADS: ChatThread[] = [
  { uid: 'u1', name: 'পরীক্ষা ইউজার', contact: 'test@example.com', photo: '', lastMessage: 'ডিম বিরিয়ানির রেসিপিটা কি প্রিমিয়াম ছাড়া দেখা যাবে?', lastFromAdmin: false, unreadByAdmin: 2, unreadByUser: 0, updatedAt: T0 - 5 * 60_000 },
  { uid: 'u2', name: 'রহিম', contact: '', photo: '', lastMessage: 'ধন্যবাদ, পেয়েছি।', lastFromAdmin: true, unreadByAdmin: 0, unreadByUser: 1, updatedAt: T0 - 86_400_000 },
];
const SAMPLE_MSGS: ChatMessage[] = [
  { id: 'a', fromAdmin: false, senderName: 'পরীক্ষা ইউজার', text: 'আসসালামু আলাইকুম। অ্যাপটা খুব ভালো লাগছে।', createdAt: T0 - 26 * 3600_000 },
  { id: 'b', fromAdmin: true, senderName: 'রান্না শিখুন', text: 'ওয়ালাইকুম আসসালাম, ধন্যবাদ!', createdAt: T0 - 25 * 3600_000 },
  { id: 'c', fromAdmin: false, senderName: 'পরীক্ষা ইউজার', text: 'ডিম বিরিয়ানির রেসিপিটা কি প্রিমিয়াম ছাড়া দেখা যাবে?', createdAt: T0 - 5 * 60_000 },
];

/** show=notice (list) or show=notice-edit (the composer open): "হোমের নোটিস" with made-up notices (reads nothing). */
const SAMPLE_NOTICES: AppNotice[] = [
  { ...SAMPLE_NOTICE, id: 'n1', design: 'banner', imageUrl: APP_LOGO_DATA_URL },
  { ...SAMPLE_NOTICE, id: 'n2', design: 'bold', color: 'blue', title: 'নতুন ভিডিও রেসিপি', rich: 'প্রতিদিন সন্ধ্যায় নতুন ভিডিও। [ইউটিউবে দেখুন](https://www.youtube.com)', linkType: 'tips', buttonLabel: 'টিপস দেখুন' },
  { ...SAMPLE_NOTICE, id: 'n3', design: 'soft', color: 'red', tone: 'warning', title: 'রাতে কিছুক্ষণ সার্ভিস বন্ধ', rich: 'আজ রাত ২টা থেকে ৩টা পর্যন্ত অ্যাপ আপডেট হবে।', linkType: 'none', buttonLabel: '' },
];

function NoticeCheck({ edit }: { edit: boolean }) {
  useEffect(() => {
    const bad: string[] = [];
    const parts = parseRich('দেখুন [এখানে](https://www.rannashikhun.com) আর **মোটা** https://example.com/a');
    if (parts.filter((p) => p.url).length !== 2 || !parts.some((p) => p.bold)) bad.push('parse');
    if (!plainFromRich('[এখানে](https://a.com/x)').includes('এখানে (https://a.com/x)')) bad.push('plain');
    const back = normalizeAppConfig({ notices: SAMPLE_NOTICES }).notices;
    if (back.length !== 3 || back[0].design !== 'banner' || !back[0].imageUrl || back[1].linkType !== 'tips' || back[0].rich !== SAMPLE_NOTICES[0].rich) bad.push('normalize');
    if (noticeProblems(SAMPLE_NOTICES[0]).length) bad.push(`problems:${noticeProblems(SAMPLE_NOTICES[0]).join('|')}`);
    if (!isExpired({ endsAt: '2020-01-01' }) || isExpired({ endsAt: '' })) bad.push('expiry');
    console.log(bad.length ? `NOTICECHECK ERR ${bad.join(',')}` : `NOTICECHECK OK ${edit ? 'edit' : 'list'}`);
  }, [edit]);
  return <CustomizeScreen go={() => undefined} sample={SAMPLE_NOTICES} startEdit={edit} />;
}

function ChatCheck() {
  useEffect(() => {
    console.log(`CHATCHECK OK threads=${SAMPLE_THREADS.length} messages=${SAMPLE_MSGS.length}`);
  }, []);
  return <ChatScreen go={() => undefined} sample={{ threads: SAMPLE_THREADS, messages: SAMPLE_MSGS }} />;
}

/**
 * show=shell or show=tab-<name>: the phone design (top bar, switches, bottom tabs) as a made-up admin, so the test
 * can take screenshots. tab-home, tab-content, tab-drafts, tab-inbox and tab-more open a tab; tab-<page> opens a page.
 */
function ShellCheck({ show }: { show: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      connectFirebase(await loadConnection());
      setReady(true);
      console.log(`SHELLCHECK OK ${show}`);
    })().catch((e) => console.log(`SHELLCHECK ERR ${e instanceof Error ? e.message : String(e)}`));
  }, [show]);
  if (!ready) return null;
  const name = show.startsWith('tab-') ? show.slice(4) : 'home';
  const tabs: TabKey[] = ['home', 'content', 'drafts', 'inbox', 'more'];
  return (
    <AuthTestProvider>
      <DashSample.Provider value={sampleDash()}>
        {show === 'desk' ? (
          <ConnCtx.Provider value={{ conn: DEFAULT_CONNECTION, setConn: async () => undefined }}>
            <DesktopShell />
          </ConnCtx.Provider>
        ) : tabs.includes(name as TabKey) ? <PhoneShell startTab={name as TabKey} /> : <PhoneShell startSection={name as SectionKey} />}
      </DashSample.Provider>
    </AuthTestProvider>
  );
}

/** Made-up numbers for the dashboard in the layout test (nothing is read). */
function sampleDash(): DashData {
  const now = Date.now();
  const day = 86400_000;
  const days: DayStats[] = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now - (29 - i) * day + 6 * 3600_000).toISOString().slice(0, 10);
    const w = Math.sin(i / 3) * 0.3 + 1 + i / 40;
    return { day: d, opens: Math.round(60 * w), users: Math.round(32 * w), newUsers: Math.round(4 + 3 * Math.cos(i / 2)), signedIn: 5, minutes: 90, views: Math.round(85 * w + (i % 4) * 9), hours: [], hourMinutes: [], live: [] };
  });
  return {
    users: { value: 1248 },
    new7: { value: 36 },
    newToday: { value: 5 },
    recipes: { value: 128 },
    premium: { value: 34 },
    categories: { value: 18 },
    members: { standard: 21, pro: 9, expiringSoon: [{ uid: 'a', name: 'নাসরিন আক্তার', tier: 'standard', expiresAt: now + 3 * day }] },
    pending: { value: 2 },
    income: { value: 45600 },
    expenses: { value: 12000 },
    recent: [
      { uid: 'u1', name: 'সাবরিনা ইসলাম', contact: '', createdAt: now - 40 * 60_000, tier: 'basic' },
      { uid: 'u2', name: 'রাকিব হাসান', contact: '', createdAt: now - 5 * 3600_000, tier: 'pro' },
      { uid: 'u3', name: 'Tanvir Ahmed', contact: '', createdAt: now - day, tier: 'basic' },
    ],
    days,
    recipeList: [
      { id: 'r1', title: 'চিকেন বিরিয়ানি', category: 'ভাত ও পোলাও', imageUrl: '', isPremium: true, createdAt: now - 2 * 3600_000 },
      { id: 'r2', title: 'বেগুন ভর্তা', category: 'ভর্তা', imageUrl: '', isPremium: false, createdAt: now - day },
      { id: 'r3', title: 'পাটিসাপটা পিঠা খেজুর গুড়ের পায়েশ দিয়ে', category: 'পিঠা', imageUrl: '', isPremium: false, createdAt: now - 2 * day },
      { id: 'r4', title: 'গরুর মাংসের কালা ভুনা', category: 'মাংস', imageUrl: '', isPremium: true, createdAt: now - 4 * day },
    ],
    orders: [
      { id: 'o1', name: 'মারিয়া সুলতানা', plan: 'প্রো (৩ মাস)', tier: 'pro', amount: 299, method: 'bkash', createdAt: now - 25 * 60_000 },
      { id: 'o2', name: 'Arif Hossain', plan: 'স্ট্যান্ডার্ড (১ মাস)', tier: 'standard', amount: 99, method: 'nagad', createdAt: now - 3 * 3600_000 },
    ],
    threads: [
      { uid: 't1', name: 'ফারহানা ইয়াসমিন', photo: '', lastMessage: 'আপু, কেকটা ফুলছে না কেন? ডিম ঠিকমতো ফেটিয়েছিলাম।', lastFromAdmin: false, unread: 2, updatedAt: now - 12 * 60_000 },
      { uid: 't2', name: 'মোঃ সোহেল', photo: '', lastMessage: 'ধন্যবাদ, পেমেন্ট হয়ে গেছে।', lastFromAdmin: false, unread: 1, updatedAt: now - 2 * 3600_000 },
      { uid: 't3', name: 'Nusrat Jahan', photo: '', lastMessage: 'ঠিক আছে, দেখে জানাচ্ছি।', lastFromAdmin: true, unread: 0, updatedAt: now - day },
    ],
    unread: 3,
  };
}

/**
 * show=notify: the "নোটিফিকেশন পাঠান" page with made-up history (reads and sends nothing), after checking the message
 * the admin app hands to Firebase (FCM data message) and the sending limits. The sending itself runs in the Windows
 * app shell and is checked there (handoff/fcm-main-test.cjs).
 */
const NOW = Date.now();
const SAMPLE_PUSH: PushLogItem[] = [
  { id: 'p1', kind: 'recipe', source: 'auto', title: 'নতুন রেসিপি: ডিম বিরিয়ানি', body: 'রেসিপিটি এখন অ্যাপে।', recipeId: 'abc', sentAtMs: NOW - 3 * 60_000, by: 'rannashikhun@gmail.com', sent: 1180, failed: 4, removed: 3 },
  { id: 'p2', kind: 'notice', source: 'manual', title: 'ঈদ মোবারক', body: 'সবাইকে ঈদের শুভেচ্ছা।', recipeId: '', sentAtMs: NOW - 4 * 60_000, by: 'rannashikhun@gmail.com', sent: 1201, failed: 0, removed: 0 },
];

function NotifyCheck() {
  useEffect(() => {
    const bad: string[] = [];
    const m = newRecipeMessage([{ id: 'AbC123', title: 'ডিম বিরিয়ানি' }]);
    if (!m) bad.push('message');
    else {
      const d = fcmData(m);
      if (d.channelId !== 'recipes' || !d.title.startsWith('নতুন রেসিপি') || !d.message) bad.push('fields');
      if (d.body !== JSON.stringify({ type: 'recipe', recipeId: 'abc123' })) bad.push(`body=${d.body}`);
      if (Object.values(d).some((v) => typeof v !== 'string')) bad.push('types');
      if (JSON.stringify(d).length > 3500) bad.push('size');
    }
    const prem = newRecipeMessage([{ id: 'AbC123', title: 'ডিম', isPremium: true }]);
    if (!prem || tapPayload(prem).recipeId !== 'AbC123') bad.push('premium id');
    if (tapPayload({ kind: 'recipe', title: 'a', body: 'b', recipeId: 'r-1x', appId: true }).recipeId !== 'r-1x') bad.push('queued id');
    const up = fcmData({ kind: 'update', title: 'নতুন', body: 'x', url: 'https://evil.example' });
    if (up.channelId !== 'updates' || up.body !== '{"type":"update"}') bad.push('update');
    const no = fcmData({ kind: 'notice', title: 'a', body: 'b', url: 'https://example.com/x' });
    if (no.channelId !== 'notices' || JSON.parse(no.body).url !== 'https://example.com/x') bad.push('notice');
    if (!pushProblems({ kind: 'notice', title: 'a', body: 'b', url: 'http://x' }).length) bad.push('http allowed');
    if (fcmData({ kind: 'tip', title: 'a', body: 'b' }).body !== '{"type":"tip"}') bad.push('tip');
    const many = newRecipeMessage([{ id: 'a', title: 'এক' }, { id: 'b', title: 'দুই' }]);
    if (!many || !many.title.startsWith('২টি')) bad.push('many');
    if (!pushProblems({ kind: 'notice', title: '', body: 'x' }).length) bad.push('empty title allowed');
    if (!limitProblem(SAMPLE_PUSH, 'manual', NOW)) bad.push('gap limit');
    if (limitProblem(SAMPLE_PUSH, 'auto', NOW)) bad.push('auto limit');
    // The 10-minute wait must end 10 minutes after the last send, even when that time came from a clock running fast.
    const one = (at: number): PushLogItem[] => [{ id: 'x', kind: 'notice', source: 'manual', title: 't', body: 'b', recipeId: '', sentAtMs: at, by: '', sent: 1, failed: 0, removed: 0 }];
    const t0 = Date.UTC(2026, 0, 5, 4, 0);
    if (!limitProblem(one(t0), 'manual', t0 + 9 * 60_000)) bad.push('gap 9min');
    if (limitProblem(one(t0), 'manual', t0 + 10 * 60_000 + 1000)) bad.push('gap 10min');
    if (limitProblem(one(t0 + 60 * 60_000), 'manual', t0 + 10 * 60_000 + 1000)) bad.push('future clock');
    console.log(bad.length ? `NOTIFYCHECK ERR ${bad.join(',')}` : 'NOTIFYCHECK OK');
  }, []);
  return <NotificationsScreen go={() => undefined} sample={{ history: SAMPLE_PUSH, recipients: 1234 }} />;
}

export function LayoutCheck({ show }: { show: string }) {
  if (show === 'shell' || show === 'desk' || show.startsWith('tab-')) return <ShellCheck show={show} />;
  if (show === 'notify') return <NotifyCheck />;
  if (show === 'chat') return <ChatCheck />;
  if (show === 'notice' || show === 'notice-edit') return <NoticeCheck edit={show === 'notice-edit'} />;
  if (show === 'draft') return <DraftCheck />;
  if (show === 'posts') return <PostsCheck />;
  if (show === 'postdraft') return <PostDraftCheck />;
  if (show === 'comments') return <CommentsCheck />;
  return <LayoutScreens show={show} />;
}

function LayoutScreens({ show }: { show: string }) {
  const ui = useUi();
  const [menu, setMenu] = useState(show === 'menu');
  const [sheet, setSheet] = useState(show === 'sheet');
  useEffect(() => {
    if (show === 'dialog') void ui.confirm({ title: 'পরীক্ষার প্রশ্ন', message: 'বাটনগুলো ফোনের নিচের বারের উপরে থাকা উচিত।', ok: 'হ্যাঁ' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: C.sidebar }}>
        <IconBtn icon="menu" color="#fff" onPress={() => setMenu(true)} label="মেনু" />
        <T size={16} weight="bold" color="#fff" style={{ flex: 1 }}>
          পরীক্ষা
        </T>
      </View>
      <View style={{ flex: 1, padding: 14 }}>
        <Note text="লেআউট পরীক্ষা: কিছু পড়া বা সেভ হয় না।" />
      </View>
      <View style={{ padding: 12, backgroundColor: C.surface }}>
        <Btn label="নিচের বাটন" icon="check" onPress={() => setSheet(true)} />
      </View>
      <SideDrawer visible={menu} onClose={() => setMenu(false)}>
        <View style={{ padding: 16 }}>
          <T size={17} weight="bold" color="#fff">
            রান্না শিখুন
          </T>
        </View>
        <View style={{ flex: 1, paddingHorizontal: 10 }}>
          {ITEMS.map((x) => (
            <Row key={x} style={{ paddingHorizontal: 12, paddingVertical: 11 }}>
              <Feather name="circle" size={18} color="#B9CFBE" />
              <T size={14.5} color="#DDEADF">
                {x}
              </T>
            </Row>
          ))}
        </View>
        <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' }}>
          <T size={12} color="#C8DCCB">
            শেষ লাইন (নিচের বারের উপরে থাকা উচিত)
          </T>
        </View>
      </SideDrawer>
      <Sheet
        visible={sheet}
        title="পরীক্ষার শিট"
        onClose={() => setSheet(false)}
        footer={
          <Row>
            <Btn label="বাতিল" kind="secondary" onPress={() => setSheet(false)} />
            <Btn label="সেভ করুন" icon="check" onPress={() => setSheet(false)} />
          </Row>
        }
      >
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} style={{ marginBottom: 12 }}>
            <H2>অংশ {i + 1}</H2>
            <Field label="লেখা" value="" onChange={() => undefined} />
            <Muted>নিচের বাটন সারি ফোনের নিচের বারের উপরে থাকা উচিত।</Muted>
          </Card>
        ))}
      </Sheet>
    </View>
  );
}
