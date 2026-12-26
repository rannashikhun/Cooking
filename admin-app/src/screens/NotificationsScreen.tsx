/**
 * "নোটিফিকেশন পাঠান": write a notice and send it to every app user as a push notification, see what went out, and
 * turn the automatic new-recipe notice on or off for this device. How sending works: src/lib/push.ts.
 */
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { PLAY_URL } from '../lib/blogger';
import { listRecipes, type RecipeCard } from '../lib/data/recipeData';
import { bnDate, errText, toBn } from '../lib/format';
import {
  autoRecipePushOn,
  canSendHere,
  countRecipients,
  KIND_LABEL,
  limitProblem,
  newRecipeMessage,
  PUSH,
  pushErrorText,
  pushProblems,
  readTargets,
  recentSends,
  recipientsText,
  resultText,
  sendPush,
  setAutoRecipePush,
  type PushKind,
  type PushLogItem,
  type PushMessage,
} from '../lib/push';
import { Badge, Btn, C, Card, Chips, Field, H2, Muted, Note, Page, Row, T, Thumb, Toggle, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const DEFAULTS: Record<PushKind, { title: string; body: string; url: string }> = {
  notice: { title: '', body: '', url: '' },
  update: { title: 'অ্যাপের নতুন ভার্সন এসেছে', body: 'Play Store থেকে রান্না শিখুন আপডেট করে নিন, নতুন সুবিধাগুলো পেয়ে যাবেন।', url: PLAY_URL },
  recipe: { title: '', body: '', url: '' },
  tip: { title: 'নতুন রান্নার টিপস', body: 'রান্না আরও সহজ করার নতুন টিপস এসেছে। অ্যাপে দেখে নিন।', url: '' },
  blog: { title: 'নতুন ব্লগ পোস্ট', body: 'রান্না শিখুন-এ নতুন লেখা এসেছে। অ্যাপে পড়ে নিন।', url: '' },
};

const WHAT_TAP_DOES: Record<PushKind, string> = {
  notice: 'চাপলে লিংকটা খুলবে, লিংক না থাকলে অ্যাপে পুরো লেখাটা দেখাবে।',
  update: 'চাপলে অ্যাপের Play Store পাতা খুলবে।',
  recipe: 'চাপলে অ্যাপে রেসিপিটি খুলবে।',
  tip: 'চাপলে অ্যাপে টিপসের তালিকা খুলবে।',
  blog: 'চাপলে অ্যাপে ব্লগের তালিকা খুলবে।',
};

/** How it will look on a phone (close to Android's own notification). */
export function NotificationPreview({ m }: { m: PushMessage }) {
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.border, gap: 6 }}>
      <Row gap={6} style={{ alignItems: 'center' }}>
        <Image source={require('../../assets/icon-tile.png')} style={{ width: 18, height: 18, borderRadius: 5 }} />
        <T size={12} color={C.muted}>
          রান্না শিখুন · এখন
        </T>
      </Row>
      <T size={14.5} weight="bold" numberOfLines={2}>
        {m.title.trim() || 'শিরোনাম'}
      </T>
      <T size={13.5} color="#444" numberOfLines={4}>
        {m.body.trim() || 'বার্তা'}
      </T>
    </View>
  );
}

/** sample: only for the phone test (layout-check?show=notify). Shows made-up data; reads and sends nothing. */
export function NotificationsScreen({ sample }: SectionProps & { sample?: { history: PushLogItem[]; recipients: number } }) {
  const ui = useUi();
  const [kind, setKind] = useState<PushKind>('notice');
  const [title, setTitle] = useState(sample ? 'ঈদের বিশেষ রেসিপি আসছে' : '');
  const [body, setBody] = useState(sample ? 'এই সপ্তাহে প্রতিদিন একটি করে নতুন ঈদের রেসিপি। অ্যাপে চোখ রাখুন!' : '');
  const [url, setUrl] = useState('');
  const [recipe, setRecipe] = useState<RecipeCard | null>(null);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipes, setRecipes] = useState<RecipeCard[] | null>(null);
  const [recipients, setRecipients] = useState<number | null | undefined>(sample ? sample.recipients : undefined);
  const [history, setHistory] = useState<PushLogItem[]>(sample?.history || []);
  const [shared, setShared] = useState(true);
  const [auto, setAuto] = useState(true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const sendable = sample ? true : canSendHere();

  const loadHistory = useCallback(async () => {
    if (sample) return;
    const r = await recentSends();
    setHistory(r.items);
    setShared(r.shared);
  }, [sample]);

  useEffect(() => {
    if (sample) return;
    void loadHistory();
    void countRecipients().then(setRecipients);
    void autoRecipePushOn().then(setAuto);
  }, [loadHistory, sample]);

  // The recipe list for "নতুন রেসিপি": the newest ones, or those whose name starts with the search.
  useEffect(() => {
    if (sample || kind !== 'recipe') return;
    let gone = false;
    const t = setTimeout(() => {
      listRecipes({ filter: 'all', search: recipeSearch, pageSize: 12 })
        .then((p) => !gone && setRecipes(p.items))
        .catch((e) => !gone && (setRecipes([]), setErr(errText(e))));
    }, 350);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [kind, recipeSearch, sample]);

  const pickKind = (k: PushKind) => {
    setKind(k);
    setErr('');
    setRecipe(null);
    const d = DEFAULTS[k];
    setTitle(d.title);
    setBody(d.body);
    setUrl(d.url);
  };

  const pickRecipe = (r: RecipeCard) => {
    setRecipe(r);
    const m = newRecipeMessage([{ id: r.id, title: r.title, isPremium: r.isPremium }]);
    if (m) {
      setTitle(m.title);
      setBody(m.body);
    }
  };

  const msg: PushMessage = {
    kind,
    title,
    body,
    url: kind === 'notice' || kind === 'update' ? url.trim() || undefined : undefined,
    recipeId: kind === 'recipe' ? recipe?.id : undefined,
    isPremium: kind === 'recipe' ? !!recipe?.isPremium : undefined,
  };
  const problems = pushProblems(msg);
  const waitWhy = limitProblem(history, 'manual');

  const send = async () => {
    if (sample || problems.length || waitWhy || !sendable) return;
    setErr('');
    setDone('');
    // The phones are read once here: the exact count goes in the question, and the same list is used to send.
    setBusy('ফোনের তালিকা পড়া হচ্ছে…');
    let targets;
    try {
      targets = await readTargets();
    } catch (e) {
      setBusy('');
      return setErr(pushErrorText(e));
    }
    setBusy('');
    setRecipients(targets.length);
    if (!targets.length) return setErr('এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি, তাই পাঠানোর কেউ নেই।');
    const ok = await ui.confirm({
      title: 'সব অ্যাপ ইউজারকে পাঠাবেন?',
      message:
        `যাবে: ${toBn(targets.length)}টি ফোনে।\n\n` +
        `শিরোনাম: ${title.trim()}\nবার্তা: ${body.trim()}` +
        (kind === 'recipe' && recipe ? `\nচাপলে খুলবে: ${recipe.title}` : msg.url ? `\nচাপলে খুলবে: ${msg.url}` : '') +
        '\n\nপাঠানোর পর আর ফেরানো যায় না।',
      ok: 'হ্যাঁ, পাঠান',
    });
    if (!ok) return;
    setBusy('পাঠানো হচ্ছে…');
    try {
      const r = await sendPush(msg, 'manual', { targets });
      setDone(resultText(r));
      ui.toast(r.sent ? 'নোটিফিকেশন পাঠানো হয়েছে।' : 'নোটিফিকেশন যায়নি।', r.sent ? 'ok' : 'error');
      if (r.sent) pickKind(kind);
      await loadHistory();
    } catch (e) {
      setErr(pushErrorText(e));
    } finally {
      setBusy('');
    }
  };

  const toggleAuto = async (v: boolean) => {
    setAuto(v);
    if (!sample) await setAutoRecipePush(v).catch(() => undefined);
  };

  return (
    <Page title="নোটিফিকেশন পাঠান" subtitle="অ্যাপের সব ইউজারের ফোনে নোটিফিকেশন: ঘোষণা, নতুন ভার্সন, নতুন রেসিপি, টিপস বা ব্লগ।">
      <Card style={{ marginBottom: 12 }}>
        <Row wrap style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
            <T size={14} weight="semibold">
              যাবে: {recipients === undefined ? '…' : recipientsText(recipients)}
            </T>
            <Muted size={12}>
              যারা অ্যাপে নোটিফিকেশন চালু রেখেছেন, শুধু তাদের ফোনে যায়। পাঠানো হয় Expo-র বিনা খরচের পুশ সেবা দিয়ে, কোনো গোপন চাবি এই সফটওয়্যারে রাখা হয় না। প্রতিবার পাঠাতে প্রতিটি ফোনের জন্য Firebase-এর একটি read লাগে।
            </Muted>
          </View>
        </Row>
        {!sendable ? <Note tone="warn" text="ব্রাউজার থেকে নোটিফিকেশন পাঠানো যায় না। Windows বা Android অ্যাডমিন অ্যাপ থেকে পাঠান।" /> : null}
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <H2>নতুন নোটিফিকেশন</H2>
        <Chips
          options={[
            { key: 'notice', label: 'ঘোষণা' },
            { key: 'update', label: 'নতুন ভার্সন' },
            { key: 'recipe', label: 'রেসিপি' },
            { key: 'tip', label: 'টিপস' },
            { key: 'blog', label: 'ব্লগ' },
          ]}
          value={kind}
          onChange={pickKind}
        />
        <Muted size={12} style={{ marginTop: 4 }}>
          ধরন: {KIND_LABEL[kind]}। {WHAT_TAP_DOES[kind]}
        </Muted>

        {kind === 'recipe' ? (
          <View style={{ marginTop: 10, gap: 6 }}>
            <Field label="কোন রেসিপি" value={recipeSearch} onChange={setRecipeSearch} placeholder="রেসিপির নামের শুরু লিখে খুঁজুন" />
            {recipe ? <Badge label={`বাছাই: ${recipe.title}`} tone="green" /> : null}
            {(recipes || []).map((r) => (
              <Pressable
                key={r.id}
                onPress={() => pickRecipe(r)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 6, borderRadius: 10, backgroundColor: recipe?.id === r.id ? '#E8F1EA' : pressed ? '#F1EFE8' : 'transparent' })}
              >
                <Thumb uri={r.imageUrl} size={36} radius={8} />
                <T size={14} style={{ flex: 1 }} numberOfLines={1}>
                  {r.title}
                </T>
                {r.isPremium ? <Badge label="প্রিমিয়াম" tone="gold" /> : null}
              </Pressable>
            ))}
            {recipes && !recipes.length ? <Muted>কোনো রেসিপি পাওয়া যায়নি।</Muted> : null}
          </View>
        ) : null}

        <Field label={`শিরোনাম (${toBn(title.trim().length)}/${toBn(PUSH.max.title)})`} value={title} onChange={setTitle} placeholder="যেমন: ঈদের বিশেষ রেসিপি আসছে" autoCapitalize="sentences" />
        <Field
          label={`বার্তা (${toBn(body.trim().length)}/${toBn(PUSH.max.body)})`}
          value={body}
          onChange={setBody}
          multiline
          placeholder="ইউজার ফোনে যা পড়বেন"
          autoCapitalize="sentences"
        />
        {kind === 'notice' ? (
          <Field label="চাপলে কোন পাতা খুলবে (ইচ্ছা হলে)" value={url} onChange={setUrl} placeholder="https://… (ফাঁকা থাকলে অ্যাপে লেখাটা দেখাবে)" />
        ) : null}
        {kind === 'update' ? (
          <>
            <Field label="Play Store লিংক" value={url} onChange={setUrl} placeholder="https://play.google.com/…" />
            <Muted size={12}>সাথে "কাস্টমাইজ" পাতায় অ্যাপ আপডেটের সর্বশেষ ভার্সন কোডও বাড়িয়ে দিন, তাহলে যারা নোটিফিকেশন দেখেননি তারাও অ্যাপে "আপডেট করুন" দেখবেন।</Muted>
          </>
        ) : null}

        <H2>ফোনে যেমন দেখাবে</H2>
        <NotificationPreview m={msg} />

        {problems.length && (title || body) ? <Note tone="warn" text={problems.join(' ')} /> : null}
        {waitWhy ? <Note tone="warn" text={waitWhy} /> : null}
        {err ? <Note tone="error" text={err} /> : null}
        {done ? <Note tone="ok" text={done} /> : null}
        {busy ? <Note text={busy} /> : null}
        <Row style={{ justifyContent: 'flex-end', marginTop: 10 }}>
          <Btn label="সব ইউজারকে পাঠান" icon="send" busy={!!busy} disabled={!!problems.length || !!waitWhy || !sendable} onPress={() => void send()} />
        </Row>
        <Muted size={12}>
          ইউজার যেন বিরক্ত না হন, তাই হাতে লেখা নোটিফিকেশন দিনে {toBn(PUSH.limits.manualPerDay)}টি, আর দুটোর মাঝে অন্তত {toBn(PUSH.limits.manualGapMin)} মিনিট।
        </Muted>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <Toggle
          label="নতুন রেসিপি প্রকাশ হলে নিজে থেকে নোটিফিকেশন"
          value={auto}
          onChange={(v) => void toggleAuto(v)}
          hint={`"সাইট ও অ্যাপে পাঠান" বা খসড়া প্রকাশে নতুন রেসিপি সাইটে উঠলে একটি নোটিফিকেশন যায় (একসাথে অনেকগুলো হলে একটিই)। প্রকাশের আগে প্রশ্নে লেখা থাকে। দিনে সর্বোচ্চ ${toBn(PUSH.limits.autoPerDay)}টি। এই সুইচ শুধু এই ফোন বা কম্পিউটারের জন্য।`}
        />
      </Card>

      <Card>
        <H2 right={<Btn small kind="ghost" icon="refresh-cw" label="আবার দেখুন" onPress={() => void loadHistory()} />}>আগে যা পাঠানো হয়েছে</H2>
        {!shared ? <Muted size={12}>ডাটাবেসের নিয়ম এখনো নতুন খাতা নিচ্ছে না, তাই শুধু এই যন্ত্র থেকে পাঠানোগুলো দেখা যাচ্ছে।</Muted> : null}
        {!history.length ? <Muted>এখনো কিছু পাঠানো হয়নি।</Muted> : null}
        {history.map((h) => (
          <View key={h.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border }}>
            <Feather name={h.source === 'auto' ? 'zap' : 'bell'} size={16} color={C.muted} style={{ marginTop: 3 }} />
            <View style={{ flex: 1 }}>
              <T size={14} weight="semibold" numberOfLines={1}>
                {h.title}
              </T>
              <Muted size={12} style={{ marginTop: 1 }}>
                {h.body}
              </Muted>
              <Muted size={11}>
                {bnDate(h.sentAtMs, true)} · {h.source === 'auto' ? 'নিজে থেকে' : 'হাতে'} · {KIND_LABEL[h.kind]}
                {h.sent || h.failed ? ` · ${toBn(h.sent)}টি ফোনে গেছে${h.failed ? `, ${toBn(h.failed)}টিতে যায়নি` : ''}` : ''}
                {h.by ? ` · ${h.by}` : ''}
              </Muted>
            </View>
          </View>
        ))}
      </Card>
    </Page>
  );
}
