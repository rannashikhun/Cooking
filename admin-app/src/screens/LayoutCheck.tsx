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
import { loadConnection } from '../lib/connection';
import { connectFirebase } from '../lib/firebase';
import { RecipeCommentsSheet } from './CommentsScreen';
import { Feather } from '@expo/vector-icons';
import { Btn, C, Card, Field, H2, IconBtn, Muted, Note, Row, Sheet, T, useUi } from '../ui/kit';
import { SideDrawer } from './Shell';
import { listPostDrafts, loadPostDraft, type PostDraft } from '../lib/data/postDraftData';
import { PostEditor } from './PostDraftsScreen';
import { emptyPost, listPosts, postRowProblem, type PostRow } from '../lib/data/postData';
import { PostRowEditor } from './PostsScreen';
import { BLOGSPOT_URL, SITE_URL, canonicalBlogUrl } from '../lib/appConfig';
import { PlanEditor } from './PlansScreen';
import { CategoryEditor } from './CategoriesScreen';
import { newPlanId } from '../lib/data/peopleData';
import { CATEGORY_ICONS, inferIconKey } from '../lib/categoryIcons';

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
      const list = await blogRecipes(SITE_URL);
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
      {pick ? <RecipeCommentsSheet recipeId={pick.id} title={pick.title} onClose={() => undefined} /> : null}
    </View>
  );
}

/**
 * show=feed: reads the site's recipe feed on the phone the way the phone app does, from the site address
 * (https://www.rannashikhun.com) and from the old blogspot address, which forwards through plain http. Shows why the
 * admin app now saves the site address for phones. Changes nothing.
 */
function FeedCheck() {
  const [text, setText] = useState('সাইটের রেসিপি তালিকা পরীক্ষা চলছে…');
  useEffect(() => {
    const read = async (base: string) => {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 25_000);
      try {
        const res = await fetch(`${base}/feeds/posts/default?max-results=150&alt=json`, { signal: stop.signal });
        if (!res.ok) return `HTTP${res.status}`;
        const j = (await res.json()) as { feed?: { entry?: unknown[] } };
        return `ok:${j.feed?.entry?.length ?? 0}`;
      } catch (e) {
        return `fail:${(e instanceof Error ? e.message : String(e)).replace(/\s+/g, '_').slice(0, 80)}`;
      } finally {
        clearTimeout(timer);
      }
    };
    (async () => {
      if (canonicalBlogUrl(BLOGSPOT_URL) !== SITE_URL || canonicalBlogUrl('https://www.rannashikhun.com/') !== SITE_URL) throw new Error('canonical');
      console.log('FEEDSTEP start');
      const [site, old] = await Promise.all([read(SITE_URL), read(BLOGSPOT_URL)]);
      const line = `FEEDCHECK ${site.startsWith('ok:') ? 'OK' : 'ERR'} site=${site} blogspot=${old}`;
      console.log(line);
      setText(line);
    })().catch((e) => {
      const line = `FEEDCHECK ERR ${e instanceof Error ? e.message : String(e)}`;
      console.log(line);
      setText(line);
    });
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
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

/**
 * show=plan / show=category: the new yearly plan editor and the category editor with its icon picker, with made-up
 * values, so the test can take screenshots. Checks the plan id and icon guesses. Saves nothing.
 */
function EditorCheck({ which }: { which: 'plan' | 'category' }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const bad: string[] = [];
    if (newPlanId('standard', 365, ['basic', 'standard', 'pro']) !== 'standard-yearly') bad.push('yearly id');
    if (newPlanId('pro', 365, ['pro-yearly']) !== 'pro-yearly-2') bad.push('second id');
    if (inferIconKey('মাছের রেসিপি') !== 'fish' || inferIconKey('বিরিয়ানি') !== 'biryani') bad.push('icon guess');
    if (CATEGORY_ICONS.length < 20 || inferIconKey('পিঠা পুলি') !== 'pitha' || inferIconKey('ডিমের রেসিপি') !== 'egg') bad.push('icon list');
    const line = `EDITORCHECK ${bad.length ? 'ERR ' + bad.join(',') : 'OK'} ${which}`;
    console.log(line);
    setText(line);
  }, [which]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: 48 }}>
      <T size={13}>{text}</T>
      {which === 'plan' ? (
        <PlanEditor
          plan={{ id: 'standard-yearly', name: 'স্ট্যান্ডার্ড', tier: 'standard', priceLabel: '৳৯৯৯', priceAmount: 999, durationLabel: 'বার্ষিক', durationDays: 365, recipeLimit: 10, subtitle: 'পরীক্ষা', features: ['পরীক্ষা'], accentColor: 'gold', isActive: true, orderIndex: 4 }}
          isNew
          taken={['basic', 'standard', 'pro']}
          onClose={() => undefined}
          onSaved={() => undefined}
        />
      ) : (
        <CategoryEditor cat={{ id: 'fish', name: 'মাছ', iconKey: 'fish', iconImageUrl: '', orderIndex: 1, isActive: true }} names={['মাংস']} onClose={() => undefined} onDone={() => undefined} />
      )}
    </View>
  );
}

export function LayoutCheck({ show }: { show: string }) {
  if (show === 'draft') return <DraftCheck />;
  if (show === 'feed') return <FeedCheck />;
  if (show === 'plan' || show === 'category') return <EditorCheck which={show} />;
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
