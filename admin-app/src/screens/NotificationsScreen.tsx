/**
 * "নোটিফিকেশন পাঠান": write a notice and send it to every app user as a push notification, see what went out, and
 * turn the automatic new-recipe notice on or off for this device. How sending works: src/lib/push.ts.
 */
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { desktopBridge } from '../lib/desktop';
import { listRecipes, type RecipeCard } from '../lib/data/recipeData';
import { bnDate, errText, toBn } from '../lib/format';
import {
  autoRecipePushOn,
  KEY_ERROR,
  keyStatus,
  outcomeText,
  REQUEST_STATUS,
  watchRequests,
  type PushRequest,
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
  sendPush,
  setAutoRecipePush,
  type PushKind,
  type PushLogItem,
  type PushMessage,
} from '../lib/push';
import { Badge, Btn, C, Card, Chips, Field, H2, MoreBtn, Muted, Note, Page, Row, T, Thumb, Toggle, useMore, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const DEFAULTS: Record<PushKind, { title: string; body: string; url: string }> = {
  notice: { title: '', body: '', url: '' },
  update: { title: 'অ্যাপের নতুন ভার্সন এসেছে', body: 'Play Store থেকে রান্না শিখুন আপডেট করে নিন, নতুন সুবিধাগুলো পেয়ে যাবেন।', url: '' },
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
  // This PC's key (Windows only): undefined while looking, null on Android (sends become requests).
  const pc = sample ? false : !!desktopBridge()?.fcmKeyStatus;
  const [key, setKey] = useState<{ ok: boolean; email?: string } | null | undefined>(sample ? null : undefined);
  const [requests, setRequests] = useState<PushRequest[] | null>(null);
  const direct = !!key?.ok;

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
    void keyStatus().then(setKey);
  }, [loadHistory, sample]);

  // Requests waiting for (or sent by) a PC with the key, live.
  useEffect(() => {
    if (sample) return;
    return watchRequests(8, setRequests);
  }, [sample]);

  const pickKey = async () => {
    const b = desktopBridge();
    if (!b?.fcmKeyPick) return;
    setErr('');
    const r = await b.fcmKeyPick();
    if (r.ok) {
      setKey({ ok: true, email: r.email });
      ui.toast('নোটিফিকেশন কী এই কম্পিউটারে রাখা হয়েছে।');
    } else if (KEY_ERROR[r.error]) setErr(KEY_ERROR[r.error]);
  };

  const dropKey = async () => {
    const ok = await ui.confirm({
      title: 'এই কম্পিউটার থেকে কী মুছবেন?',
      message: 'তারপর এই কম্পিউটার থেকে নোটিফিকেশন যাবে না, অনুরোধ জমা হবে। আবার পাঠাতে কী ফাইলটা আবার বাছাই করতে হবে। Firebase-এ কী-টা নিজে বাতিল হয় না।',
      ok: 'মুছুন',
    });
    if (!ok) return;
    await desktopBridge()?.fcmKeyDelete?.();
    setKey(await keyStatus());
  };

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
    url: kind === 'notice' ? url.trim() || undefined : undefined,
    recipeId: kind === 'recipe' ? recipe?.id : undefined,
    isPremium: kind === 'recipe' ? !!recipe?.isPremium : undefined,
  };
  const problems = pushProblems(msg);
  // The wait is worked out again every few seconds, so the button opens by itself once the 10 minutes are over.
  const [now, setNow] = useState(Date.now());
  const waitWhy = limitProblem(history, 'manual', now);
  useEffect(() => {
    if (!waitWhy) return;
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, [waitWhy]);

  const send = async () => {
    if (sample || problems.length || waitWhy) return;
    setErr('');
    setDone('');
    // With the key here, the phones are read once: the exact count goes in the question and the same list is sent.
    let targets;
    let count: number | null;
    if (direct) {
      setBusy('ফোনের তালিকা পড়া হচ্ছে…');
      try {
        targets = await readTargets();
      } catch (e) {
        setBusy('');
        return setErr(pushErrorText(e));
      }
      setBusy('');
      count = targets.length;
      setRecipients(count);
      if (!count) return setErr('এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি, তাই পাঠানোর কেউ নেই।');
    } else {
      count = await countRecipients();
      setRecipients(count);
    }
    const ok = await ui.confirm({
      title: 'সব অ্যাপ ইউজারকে পাঠাবেন?',
      message:
        `যাবে: ${direct ? `${toBn(count || 0)}টি ফোনে` : recipientsText(count)}।\n\n` +
        `শিরোনাম: ${title.trim()}\nবার্তা: ${body.trim()}` +
        (kind === 'recipe' && recipe ? `\nচাপলে খুলবে: ${recipe.title}` : msg.url ? `\nচাপলে খুলবে: ${msg.url}` : '') +
        (direct ? '' : '\n\nএখান থেকে পাঠানোর অনুরোধ জমা হবে, পিসির অ্যাডমিন অ্যাপ (যেখানে কী রাখা) খোলা থাকলে চলে যাবে।') +
        '\n\nপাঠানোর পর আর ফেরানো যায় না।',
      ok: 'হ্যাঁ, পাঠান',
    });
    if (!ok) return;
    setBusy(direct ? 'পাঠানো হচ্ছে…' : 'অনুরোধ জমা হচ্ছে…');
    try {
      const o = await sendPush(msg, 'manual', { targets });
      setDone(outcomeText(o));
      const good = o.mode === 'queued' || o.result.sent > 0;
      ui.toast(o.mode === 'queued' ? 'অনুরোধ জমা হয়েছে।' : good ? 'নোটিফিকেশন পাঠানো হয়েছে।' : 'নোটিফিকেশন যায়নি।', good ? 'ok' : 'error');
      if (good) pickKind(kind);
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

  const histPage = useMore(history, 5);
  return (
    <Page title="নোটিফিকেশন পাঠান" subtitle="অ্যাপের সব ইউজারের ফোনে নোটিফিকেশন: ঘোষণা, নতুন ভার্সন, নতুন রেসিপি, টিপস বা ব্লগ।">
      <Card style={{ marginBottom: 12 }}>
        <Row wrap style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
            <T size={14} weight="semibold">
              যাবে: {recipients === undefined ? '…' : recipientsText(recipients)}
            </T>
            <Muted size={12}>
              যারা অ্যাপে নোটিফিকেশন চালু রেখেছেন, শুধু তাদের ফোনে যায়, সরাসরি Firebase দিয়ে। প্রতিবার পাঠাতে প্রতিটি ফোনের জন্য Firebase-এর একটি read লাগে।
            </Muted>
          </View>
        </Row>
        {pc ? (
          <View style={{ marginTop: 10, gap: 6 }}>
            <T size={14} weight="semibold">
              নোটিফিকেশন কী (শুধু এই কম্পিউটারে)
            </T>
            {key === undefined ? (
              <Muted size={12}>দেখা হচ্ছে…</Muted>
            ) : key?.ok ? (
              <Note tone="ok" text={`কী রাখা আছে (${key.email})। এই কম্পিউটার থেকে সরাসরি যাবে, আর মোবাইলের অ্যাডমিন অ্যাপের অনুরোধগুলোও এই অ্যাপ খোলা থাকলে এখান থেকে যাবে।`} />
            ) : (
              <Note
                tone="warn"
                text='Firebase থেকে নামানো service account কী ফাইলটা (.json) একবার বাছাই করুন। ফাইলটা পুরো Firebase-এর চাবি: এটা শুধু এই কম্পিউটারে Windows-এর এনক্রিপশনে রাখা হয়, অন্য কোথাও যায় না। মূল ফাইলটা পরে নিরাপদ জায়গায় সরিয়ে রাখুন।'
              />
            )}
            <Row gap={8} wrap>
              <Btn small kind={key?.ok ? 'secondary' : 'primary'} icon="key" label={key?.ok ? 'অন্য কী বাছাই করুন' : 'কী ফাইল বাছাই করুন'} onPress={() => void pickKey()} />
              {key?.ok ? <Btn small kind="ghost" icon="trash-2" label="কী মুছে ফেলুন" onPress={() => void dropKey()} /> : null}
            </Row>
          </View>
        ) : (
          <Muted size={12} style={{ marginTop: 8 }}>
            এই অ্যাপে Firebase কী রাখা হয় না। এখান থেকে পাঠালে অনুরোধ জমা হয়, পিসির অ্যাডমিন অ্যাপ (যেখানে কী রাখা) খোলা থাকলে সাথে সাথে চলে যায়। নিচে প্রতিটি অনুরোধের অবস্থা দেখা যাবে।
          </Muted>
        )}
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
            <Muted size={12}>চাপলে অ্যাপের Play Store পাতা খুলবে। সাথে "কাস্টমাইজ" পাতায় অ্যাপ আপডেটের সর্বশেষ ভার্সন কোডও বাড়িয়ে দিন, তাহলে যারা নোটিফিকেশন দেখেননি তারাও অ্যাপে "আপডেট করুন" দেখবেন।</Muted>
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
          <Btn label="সব ইউজারকে পাঠান" icon="send" busy={!!busy} disabled={!!problems.length || !!waitWhy || key === undefined} onPress={() => void send()} />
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

      {requests && requests.length ? (
        <Card style={{ marginBottom: 12 }}>
          <H2>পাঠানোর অনুরোধ</H2>
          {requests.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T size={14} weight="semibold" numberOfLines={1}>
                  {r.title}
                </T>
                <Muted size={11}>
                  {r.createdAtMs ? bnDate(r.createdAtMs, true) : 'এইমাত্র'} · {KIND_LABEL[r.kind]}
                  {r.status === 'sent' || r.status === 'failed' ? ` · ${toBn(r.sentCount)}টি ফোনে গেছে${r.failCount ? `, ${toBn(r.failCount)}টিতে যায়নি` : ''}` : ''}
                  {r.error ? ` · ${r.error}` : ''}
                </Muted>
              </View>
              <Badge label={REQUEST_STATUS[r.status]} tone={r.status === 'sent' ? 'green' : r.status === 'failed' ? 'red' : 'gold'} />
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <H2 right={<Btn small kind="ghost" icon="refresh-cw" label="আবার দেখুন" onPress={() => void loadHistory()} />}>আগে যা পাঠানো হয়েছে</H2>
        {!shared ? <Muted size={12}>ডাটাবেসের নিয়ম এখনো নতুন খাতা নিচ্ছে না, তাই শুধু এই যন্ত্র থেকে পাঠানোগুলো দেখা যাচ্ছে।</Muted> : null}
        {!history.length ? <Muted>এখনো কিছু পাঠানো হয়নি।</Muted> : null}
        {histPage.shown.map((h) => (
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
        <MoreBtn left={histPage.more} onPress={histPage.showMore} />
      </Card>
    </Page>
  );
}
