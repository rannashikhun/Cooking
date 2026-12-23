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
      {pick ? <RecipeCommentsSheet recipeId={pick.id} title={pick.title} onClose={() => undefined} /> : null}
    </View>
  );
}

export function LayoutCheck({ show }: { show: string }) {
  if (show === 'draft') return <DraftCheck />;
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
