/** "খসড়া রেসিপি": new drafts from GitHub and recipes made drafts earlier. Open, check, save, then send. */
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { listDrafts, loadHidden, loadRepoDraft, type DraftItem } from '../lib/data/draftData';
import { listCategories, type Category, type RecipeBody, type RecipeCard } from '../lib/data/recipeData';
import { bnDate, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Grid, IconBtn, Loading, Muted, Note, Page, Row, T, Thumb, useUi, useWide } from '../ui/kit';
import { RecipeEditor, type DraftOrigin } from './RecipesScreen';
import { deleteHiddenFlow, dismissFlow } from './recipeActions';
import type { SectionProps } from './Shell';

type Seed = { card: RecipeCard; body: RecipeBody; origin: DraftOrigin };

export function DraftsScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [items, setItems] = useState<DraftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [repoError, setRepoError] = useState('');
  const [hiddenError, setHiddenError] = useState('');
  const [cats, setCats] = useState<Category[]>([]);
  const [opening, setOpening] = useState('');
  const [progress, setProgress] = useState('');
  const [seed, setSeed] = useState<Seed | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await listDrafts(isAdmin);
      setItems(r.items);
      setRepoError(r.repoError);
      setHiddenError(r.hiddenError);
    } catch (e) {
      setRepoError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
    listCategories().then(setCats).catch(() => undefined);
  }, [load]);

  const keyOf = (d: DraftItem) => (d.kind === 'repo' ? `r:${d.slug}` : `h:${d.id}`);

  const open = async (d: DraftItem) => {
    setOpening(keyOf(d));
    setProgress('');
    try {
      if (d.kind === 'repo') {
        const r = await loadRepoDraft(d.slug, setProgress);
        setSeed({ card: r.card, body: r.body, origin: { kind: 'repo', slug: d.slug, warnings: r.warnings } });
      } else {
        const r = await loadHidden(d.id);
        setSeed({ card: r.card, body: r.body, origin: { kind: 'hidden', id: d.id } });
      }
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setOpening('');
      setProgress('');
    }
  };

  const remove = async (d: DraftItem) => {
    const done =
      d.kind === 'repo'
        ? await dismissFlow(ui, d)
        : await deleteHiddenFlow(ui, { id: d.id, title: d.title, isPremium: d.isPremium });
    if (done) setItems((x) => x.filter((y) => keyOf(y) !== keyOf(d)));
  };

  const repo = items.filter((d) => d.kind === 'repo');
  const hidden = items.filter((d) => d.kind === 'hidden');

  const row = (d: DraftItem) => (
    <Card key={keyOf(d)} pad={12}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Thumb uri={d.kind === 'repo' ? d.coverUrl : ''} size={72} />
        <View style={{ flex: 1 }}>
          <T size={15} weight="semibold" numberOfLines={2}>
            {d.title || '(নাম নেই)'}
          </T>
          <Muted size={12}>
            {d.kind === 'repo'
              ? `নতুন খসড়া${d.addedAt ? ` · ${bnDate(Date.parse(d.addedAt))}` : ''}`
              : `সাইট ও অ্যাপ থেকে সরানো · ${bnDate(d.hiddenAt)}${d.category ? ` · ${d.category}` : ''}`}
          </Muted>
          <Row wrap gap={6} style={{ marginTop: 6 }}>
            <Badge label={d.isPremium ? 'প্রিমিয়াম' : 'ফ্রি'} tone={d.isPremium ? 'gold' : 'green'} />
            <Badge label="খসড়া" tone="gray" />
          </Row>
        </View>
      </Row>
      {opening === keyOf(d) && progress ? <Muted size={12} style={{ marginTop: 6 }}>{progress}</Muted> : null}
      <Row style={{ marginTop: 10, justifyContent: 'flex-end' }}>
        {isAdmin ? <IconBtn icon="trash-2" color={C.accent} label="মুছুন" disabled={!!opening} onPress={() => void remove(d)} /> : null}
        <Btn label="খুলুন" icon="edit-2" small busy={opening === keyOf(d)} disabled={!!opening && opening !== keyOf(d)} onPress={() => void open(d)} />
      </Row>
    </Card>
  );

  return (
    <Page
      title="খসড়া রেসিপি"
      subtitle="ভিডিও থেকে লেখা নতুন রেসিপি আর সাইট ও অ্যাপ থেকে সরিয়ে রাখা রেসিপি। খুলে দেখে নিন, তারপর এক চাপে সেভ করে সাইট ও অ্যাপে পাঠান।"
      right={<Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" onPress={() => void load()} />}
    >
      {loading ? (
        <Loading />
      ) : (
        <>
          <Card>
            <T size={15} weight="semibold">নতুন খসড়া ({toBn(repo.length)})</T>
            <Muted size={12}>ভিডিও থেকে লেখা রেসিপি। একবার রেসিপি হিসেবে সেভ করলে বা মুছে ফেললে এখানে আর দেখাবে না।</Muted>
          </Card>
          {repoError ? <Note tone="error" text={`নতুন খসড়ার তালিকা আনা যায়নি: ${repoError}`} /> : null}
          {repo.length ? <Grid min={wide ? 320 : 280}>{repo.map(row)}</Grid> : !repoError ? <Muted style={{ margin: 8 }}>এখন কোনো নতুন খসড়া নেই।</Muted> : null}

          {isAdmin ? (
            <>
              <Card style={{ marginTop: 16 }}>
                <T size={15} weight="semibold">সরিয়ে রাখা রেসিপি ({toBn(hidden.length)})</T>
                <Muted size={12}>রেসিপি পাতায় "খসড়া করুন" চাপলে রেসিপি এখানে আসে। খুলে সেভ করলে আগের জায়গায় ফিরে যায়।</Muted>
              </Card>
              {hiddenError ? <Note tone="error" text={hiddenError} /> : null}
              {hidden.length ? <Grid min={wide ? 320 : 280}>{hidden.map(row)}</Grid> : !hiddenError ? <Muted style={{ margin: 8 }}>কোনো রেসিপি সরিয়ে রাখা নেই।</Muted> : null}
            </>
          ) : null}
        </>
      )}

      {seed ? (
        <RecipeEditor
          key={seed.origin.kind === 'repo' ? seed.origin.slug : seed.origin.id}
          id=""
          cats={cats}
          seed={seed}
          onClose={() => {
            setSeed(null);
            void load();
          }}
          onSaved={() => {
            // Saved once: it is a recipe now, so it leaves this list. The editor stays open for "সাইট ও অ্যাপে পাঠান".
            setItems((x) => x.filter((y) => keyOf(y) !== (seed.origin.kind === 'repo' ? `r:${seed.origin.slug}` : `h:${seed.origin.id}`)));
          }}
          onDeleted={() => {
            setSeed(null);
            void load();
          }}
        />
      ) : null}
    </Page>
  );
}
