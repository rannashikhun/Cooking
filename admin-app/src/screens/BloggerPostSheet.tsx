/** "Blogger-এ পোস্ট": puts one saved recipe on the blog in the format the app reads. */
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import {
  blogIdFor,
  buildPostHtml,
  findPost,
  isHttps,
  picturesToUpload,
  postLabels,
  postProblems,
  resolveImages,
  rsIdFor,
  savePost,
  TitleNotRestoredError,
  type ExistingPost,
  type PostResult,
} from '../lib/blogger';
import { expectedPostUrl, normalizeSlug, SLUG_MAX, slugFromTitle, slugProblem, urlUsesSlug } from '../lib/blogSlug';
import { readAppConfig } from '../lib/data/appConfigData';
import { appNote, signalApp } from '../lib/data/appPulse';
import type { RecipeBody, RecipeCard } from '../lib/data/recipeData';
import { desktopBridge } from '../lib/desktop';
import { disconnectGoogle, GoogleApiError, googleErrorText, tryQuietGoogleAccess, useGoogleAccount, useGoogleBrowserWait, cancelGoogleBrowserWait } from '../lib/googleAccess';
import { autoRecipePushOn, newRecipeMessage, notifyNewRecipes, PUSH, pushProblems } from '../lib/push';
import { toBn } from '../lib/format';
import { Badge, Btn, Card, Field, H2, Muted, Note, Row, Sheet, T, Toggle, useUi } from '../ui/kit';
import { PushToAppCard } from './PushToApp';

type Phase =
  | { k: 'idle' }
  | { k: 'looking' }
  | { k: 'found'; blogId: string; existing: ExistingPost | null }
  | { k: 'done'; post: PostResult; slug?: string; appSent?: boolean; push?: { sent: boolean; text: string } | null };

const STATUS: Record<string, string> = { LIVE: 'প্রকাশিত', DRAFT: 'খসড়া', SCHEDULED: 'সময় ঠিক করা' };

function open(url: string) {
  const b = desktopBridge();
  if (b) void b.openExternal(url);
  else void Linking.openURL(url);
}

export type PostOutcome = 'LIVE' | 'DRAFT' | null;

/** While typing: small letters, digits and single dashes only (a dash at the end is allowed until posting). */
const typedSlug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX);

export function BloggerPostSheet({
  card,
  body,
  slugHint,
  onClose,
}: {
  card: RecipeCard;
  body: RecipeBody;
  /** An English name the recipe already has (a draft's folder name), used as the first guess for the link. */
  slugHint?: string;
  onClose: (outcome: PostOutcome) => void;
}) {
  const ui = useUi();
  const account = useGoogleAccount();
  const [bloggerUrl, setBloggerUrl] = useState('');
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [cover, setCover] = useState('');
  // Send the new-recipe notification when this publish puts the recipe on the site for the first time.
  const [notify, setNotify] = useState(true);
  useEffect(() => {
    void autoRecipePushOn().then(setNotify);
  }, []);
  // The notification's title and text, filled from the recipe; the person may change them before publishing.
  const [pushText, setPushText] = useState(() => {
    const m = newRecipeMessage([{ id: card.id || 'x', title: card.title, isPremium: card.isPremium }]);
    return { title: m?.title || '', body: m?.body || '' };
  });
  const notifyTitle = pushText.title.trim();
  const pushBad = pushProblems({ kind: 'recipe', recipeId: card.id || 'x', title: pushText.title, body: pushText.body });
  const [slug, setSlug] = useState(() => {
    const hint = normalizeSlug(slugHint || '');
    return hint && !slugProblem(hint) && !/^r-/.test(hint) ? hint : slugFromTitle(card.title);
  });

  const rsId = rsIdFor(card.id);
  const labels = postLabels(card);
  const problems = postProblems(card, body);
  const toDrive = picturesToUpload(card, body, isHttps(cover.trim()) ? cover : '');

  useEffect(() => {
    readAppConfig()
      .then((c) => setBloggerUrl(c.bloggerUrl))
      .catch(() => setBloggerUrl('https://ranna-shikhun.blogspot.com'));
  }, []);

  // When Google is already connected (saved from before), look on the blog straight away without showing Google's page.
  useEffect(() => {
    if (!bloggerUrl || problems.length || phase.k !== 'idle') return;
    let gone = false;
    void tryQuietGoogleAccess().then((ok) => {
      if (ok && !gone) void look();
    });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloggerUrl]);

  const switchAccount = async () => {
    const ok = await ui.confirm({
      title: 'Google অ্যাকাউন্ট বদলাবেন?',
      message: `${account || 'এই অ্যাকাউন্ট'} এই ${desktopBridge() ? 'কম্পিউটার' : 'ফোন'} থেকে সরানো হবে। এরপর "ব্লগে খুঁজে দেখুন" চাপলে ব্লগের Google অ্যাকাউন্ট আবার বেছে নিতে পারবেন।`,
      ok: 'বদলান',
    });
    if (!ok) return;
    await disconnectGoogle().catch(() => {});
    setErr('');
    setPhase({ k: 'idle' });
  };

  const browserWait = useGoogleBrowserWait();

  const outcome: PostOutcome = phase.k === 'done' ? (phase.post.status === 'LIVE' ? 'LIVE' : 'DRAFT') : null;

  // Closing before the recipe is live on the blog: say plainly that it is not on the site or in the app yet.
  const close = async () => {
    if (outcome !== 'LIVE' && !busy) {
      const ok = await ui.confirm({
        title: 'রেসিপিটি এখনো সাইট ও অ্যাপে যায়নি',
        message:
          outcome === 'DRAFT'
            ? 'এটা ব্লগে শুধু খসড়া হিসেবে আছে, তাই সাইটে আর অ্যাপে দেখা যাবে না। "Blogger-এ প্রকাশ করুন" চাপলে যাবে। তবুও বন্ধ করবেন?'
            : 'ব্লগে প্রকাশ না করা পর্যন্ত এই রেসিপি সাইটে আর অ্যাপে দেখা যাবে না। তবুও বন্ধ করবেন?',
        ok: 'বন্ধ করুন',
      });
      if (!ok) return;
    }
    onClose(outcome);
  };

  const look = async () => {
    setErr('');
    setPhase({ k: 'looking' });
    try {
      const blogId = await blogIdFor(bloggerUrl);
      const existing = await findPost(blogId, rsId);
      setPhase({ k: 'found', blogId, existing });
    } catch (e) {
      const who = account;
      if (e instanceof GoogleApiError && (e.status === 403 || e.status === 404) && e.reason !== 'SERVICE_DISABLED') {
        setErr(
          `${who ? `যুক্ত করা Google অ্যাকাউন্ট (${who}) ` : 'যুক্ত করা Google অ্যাকাউন্ট '}ব্লগ ${bloggerUrl}-এ পোস্ট করতে পারে না। ` +
            'ব্লগ যে Google অ্যাকাউন্টে খোলা, সেটা দিয়ে আবার যুক্ত করুন। অ্যাপের সেটিংসে ব্লগের ঠিকানা ঠিক আছে কি না দেখুন।'
        );
      } else setErr(googleErrorText(e, 'Blogger API'));
      setPhase({ k: 'idle' });
    }
  };

  const post = async (publish: boolean) => {
    if (phase.k !== 'found') return;
    if (cover.trim() && !isHttps(cover.trim())) return ui.toast('ছবির লিংক https:// দিয়ে শুরু হতে হবে।', 'error');
    if (toDrive > 0) {
      const ok = await ui.confirm({
        title: `${toBn(toDrive)}টি ছবি Google Drive-এ রাখবেন?`,
        message:
          'Blogger নিজে ছবি নিতে পারে না, আর এই ছবিগুলো ডাটাবেসের ভেতরে আছে। তাই ছবিগুলো আপনার Google Drive-এর "রান্না শিখুন ব্লগের ছবি" ফোল্ডারে রাখা হবে, আর লিংক থাকলে যে কেউ দেখতে পারবে এমনভাবে খোলা থাকবে, যাতে ব্লগে দেখা যায়।',
        ok: 'হ্যাঁ, রাখুন',
      });
      if (!ok) return;
    }
    const live = phase.existing?.status === 'LIVE';
    // A post gets its address the first time it is published, from the English link name.
    const finalSlug = publish && !live ? normalizeSlug(slug) : '';
    if (publish && !live) {
      const bad = slugProblem(finalSlug);
      if (bad) return ui.toast(bad, 'error');
      setSlug(finalSlug);
    }
    if (publish && !live && notify && pushBad.length) return ui.toast(`নোটিফিকেশন: ${pushBad.join(' ')}`, 'error');
    if (publish || live) {
      const ok = await ui.confirm({
        title: live ? 'প্রকাশিত পোস্টটি বদলাবেন?' : 'ব্লগে সবার জন্য প্রকাশ করবেন?',
        message: live
          ? `"${card.title}" পোস্টটি ব্লগে এখনই নতুন লেখা দিয়ে বদলে যাবে। যারা ব্লগ দেখে, তারা নতুনটা দেখবে।`
          : `"${card.title}" ${card.isPremium ? '(প্রিমিয়াম টিজার)' : ''} ${bloggerUrl} ব্লগে সবার জন্য প্রকাশ হবে। সাইটে আর অ্যাপে সাথে সাথে দেখা যাবে।\n\nলিংক হবে: ${expectedPostUrl(bloggerUrl, finalSlug)}\nপ্রকাশের পর লিংক আর বদলাবে না।` +
            (publish && notify ? `\n\nসাথে অ্যাপের সব ইউজারের ফোনে নোটিফিকেশন যাবে: "${notifyTitle}"।` : ''),
        ok: live ? 'হ্যাঁ, বদলান' : 'প্রকাশ করুন',
      });
      if (!ok) return;
    }
    setErr('');
    // Sent only when this publish puts the recipe on the site for the first time, after the app was told.
    const sendPush = publish && !live && notify;
    const pushNow = async () => {
      if (!sendPush) return null;
      setBusy('অ্যাপ ইউজারদের নোটিফিকেশন পাঠানো হচ্ছে…');
      return notifyNewRecipes([{ id: card.id, title: card.title, isPremium: card.isPremium }], {
        chosen: true,
        message: { title: pushText.title, body: pushText.body },
      });
    };
    let images;
    try {
      setBusy('ছবি তৈরি হচ্ছে…');
      images = await resolveImages(card, body, rsId, cover, setBusy);
    } catch (e) {
      setErr(googleErrorText(e, 'Google Drive API'));
      setBusy('');
      return;
    }
    try {
      setBusy('Blogger-এ পাঠানো হচ্ছে…');
      const content = buildPostHtml(card, body, rsId, images);
      const res = await savePost({
        blogId: phase.blogId,
        rsId,
        existing: phase.existing,
        title: card.title,
        content,
        labels,
        publish,
        slug: finalSlug || undefined,
      });
      // Live on the blog (new or updated): tell open apps to look now. Premium also needs the Firebase list.
      const appSent = res.status === 'LIVE' ? await signalApp({ catalog: card.isPremium }) : undefined;
      const push = res.status === 'LIVE' ? await pushNow() : null;
      setPhase({ k: 'done', post: res, slug: finalSlug || undefined, appSent, push });
      if (publish && res.status !== 'LIVE') {
        setErr(`Blogger পোস্টটি নিয়েছে, কিন্তু প্রকাশ হয়নি (অবস্থা: ${STATUS[res.status] || res.status})। Blogger-এ গিয়ে পোস্টটি দেখে "Publish" চাপুন, তারপর এখানে "আবার খুঁজে দেখুন" চাপুন।`);
      }
      ui.toast(res.status === 'LIVE' ? 'ব্লগে প্রকাশ হয়েছে' : 'খসড়া হিসেবে রাখা হয়েছে (সাইট ও অ্যাপে যায়নি)', res.status === 'LIVE' ? 'ok' : 'error');
    } catch (e) {
      if (e instanceof TitleNotRestoredError) {
        const appSent = await signalApp({ catalog: card.isPremium });
        const push = await pushNow();
        setPhase({ k: 'done', post: e.post, slug: finalSlug || undefined, appSent, push });
        setErr(
          `পোস্টটি ইংরেজি লিংকে প্রকাশ হয়েছে, কিন্তু বাংলা নাম বসানো যায়নি, তাই ব্লগে এখন নাম হিসেবে "${finalSlug}" দেখাচ্ছে। ` +
            `"আবার খুঁজে দেখুন" চাপুন, তারপর "প্রকাশিত পোস্ট আপডেট করুন" চাপলে বাংলা নাম বসবে, লিংক একই থাকবে। (${googleErrorText(e.cause, 'Blogger API')})`
        );
      } else setErr(googleErrorText(e, 'Blogger API'));
    } finally {
      setBusy('');
    }
  };

  const existing = phase.k === 'found' ? phase.existing : null;
  const footer =
    phase.k === 'found' ? (
      <Row style={{ justifyContent: 'flex-end' }} wrap>
        {!existing ? <Btn label="শুধু খসড়া (সাইটে যাবে না)" kind="secondary" icon="file" busy={!!busy} onPress={() => post(false)} /> : null}
        {existing?.status === 'DRAFT' ? <Btn label="খসড়া আপডেট (সাইটে যাবে না)" kind="secondary" icon="file" busy={!!busy} onPress={() => post(false)} /> : null}
        <Btn
          label={existing?.status === 'LIVE' ? 'প্রকাশিত পোস্ট আপডেট করুন' : 'Blogger-এ প্রকাশ করুন'}
          icon="send"
          busy={!!busy}
          onPress={() => post(true)}
        />
      </Row>
    ) : (
      <Row style={{ justifyContent: 'flex-end' }}>
        <Btn label="বন্ধ করুন" kind="secondary" onPress={close} />
      </Row>
    );

  return (
    <Sheet visible title="সাইট ও অ্যাপে পাঠান" onClose={close} footer={footer}>
      <Card>
        <H2>{card.title}</H2>
        <Row wrap>
          <Badge label={card.isPremium ? 'প্রিমিয়াম: ব্লগে শুধু টিজার' : 'ফ্রি: পুরো রেসিপি ব্লগে'} tone={card.isPremium ? 'gold' : 'green'} />
          {labels.map((l) => (
            <Badge key={l} label={`লেবেল: ${l}`} tone="blue" />
          ))}
        </Row>
        <Muted style={{ marginTop: 8 }}>
          {card.isPremium
            ? 'প্রিমিয়াম রেসিপির পুরো উপকরণ আর ধাপ Firebase-এই থাকবে (সেভ করা হয়ে গেছে)। ব্লগে যাবে ছবি, ছোট বর্ণনা, রান্নার তথ্য আর "পুরো রেসিপি অ্যাপে দেখুন" বাটন, যা Play Store-এ অ্যাপে নিয়ে যায়।'
            : 'পুরো রেসিপি (উপকরণ, ধাপ, ধাপের ছবি, টিপস) ব্লগে যাবে, অ্যাপ যেভাবে পড়ে সেই নির্দিষ্ট ছাঁচে।'}
        </Muted>
        <Muted size={12} style={{ marginTop: 6 }}>
          ব্লগ: {bloggerUrl || '…'} · অ্যাপের আইডি: {rsId}
        </Muted>
      </Card>

      {problems.length ? <Note tone="warn" text={`পোস্টের আগে ঠিক করুন: ${problems.join(' ')}`} /> : null}

      <Card>
        <H2>মূল ছবি</H2>
        <Field
          label="মূল ছবির https লিংক (ইচ্ছা হলে)"
          value={cover}
          onChange={setCover}
          placeholder="ফাঁকা রাখলে রেসিপির ছবিটাই যাবে"
          hint={toDrive > 0 ? `${toBn(toDrive)}টি ছবি ডাটাবেসে আছে, পোস্টের সময় এগুলো আপনার Google Drive-এ রাখা হবে (আগে জিজ্ঞেস করা হবে)।` : 'সব ছবির লিংক আছে, Drive লাগবে না।'}
        />
      </Card>

      {err ? <Note tone="error" text={err} /> : null}
      {busy ? <Note text={busy} /> : null}

      {phase.k === 'idle' || phase.k === 'looking' ? (
        <Card>
          <T size={14}>
            ফ্রি রেসিপি সাইট আর অ্যাপে আসে ব্লগে প্রকাশ করলে। প্রথমে ব্লগের Google অ্যাকাউন্ট যুক্ত করে দেখা হবে, এই রেসিপির পোস্ট আগে থেকে আছে কি না।{' '}
            {account ? `যুক্ত আছে: ${account}` : 'একবার Google-এর অনুমতি চাইবে (Blogger, Drive-এ এই অ্যাপের বানানো ফাইল, আর Firebase খরচ দেখা)। এরপর মনে থাকবে, বারবার চাইবে না।'}
          </T>
          {account ? <Btn small kind="ghost" icon="user-x" label="অন্য Google অ্যাকাউন্ট" onPress={switchAccount} style={{ alignSelf: 'flex-start', marginTop: 6 }} /> : null}
          {!account ? (
            <Note
              text={
                'Google একটা সতর্ক পাতা দেখাতে পারে: "Google hasn\'t verified this app"। এটা আপনার নিজের অ্যাপ, তাই সেখানে "Advanced" চাপুন, তারপর "Go to ranna-shikhun-app" চাপুন, তারপর সবগুলো ঘরে টিক দিয়ে "Continue" চাপুন। ব্লগ যে Google অ্যাকাউন্টে খোলা, সেটাই বেছে নিন।'
              }
            />
          ) : null}
          {phase.k === 'looking' && browserWait ? (
            <View style={{ marginTop: 10, gap: 6 }}>
              <Note text="আপনার ওয়েব ব্রাউজারে Google-এর পাতা খোলা হয়েছে। সেখানে অ্যাকাউন্ট বেছে অনুমতি দিন, তারপর এই সফটওয়্যারে ফিরে আসুন। পাতাটা না দেখলে ব্রাউজারটা খুলে দেখুন।" />
              <Btn small kind="secondary" icon="x" label="অপেক্ষা বাতিল করুন" onPress={cancelGoogleBrowserWait} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : null}
          <Btn label="ব্লগে খুঁজে দেখুন" icon="search" busy={phase.k === 'looking'} disabled={!!problems.length || !bloggerUrl} onPress={look} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      {phase.k === 'found' ? (
        <Card>
          {existing ? (
            <View style={{ gap: 6 }}>
              <T size={14}>
                এই রেসিপির পোস্ট ব্লগে আগে থেকে আছে ({STATUS[existing.status] || existing.status})। নিচের বাটনে সেটাই আপডেট হবে, নতুন পোস্ট হবে না।
              </T>
              {existing.url ? <Btn small kind="ghost" icon="external-link" label="পোস্টটি খুলুন" onPress={() => open(existing.url!)} style={{ alignSelf: 'flex-start' }} /> : null}
            </View>
          ) : (
            <T size={14}>ব্লগে এখনো এই রেসিপির পোস্ট নেই। খসড়া হিসেবে রাখলে শুধু আপনি Blogger-এ দেখতে পাবেন; প্রকাশ করলে সবাই আর অ্যাপও দেখবে।</T>
          )}
        </Card>
      ) : null}

      {phase.k === 'found' && existing?.status !== 'LIVE' ? (
        <Card>
          <H2>ইংরেজি লিংক</H2>
          <Field
            label="পোস্টের লিংকের নাম"
            value={slug}
            onChange={(v) => setSlug(typedSlug(v))}
            placeholder="যেমন aloo-kachori"
            hint={
              slugProblem(normalizeSlug(slug)) ||
              'রেসিপির নাম থেকে নিজে থেকে বসানো হয়েছে, দরকার হলে বদলান। শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা আর ড্যাশ (-)। প্রথমবার প্রকাশের পর লিংক আর বদলাবে না। ব্লগে নাম বাংলাই দেখাবে।'
            }
          />
          {!slugProblem(normalizeSlug(slug)) ? (
            <Muted size={12} style={{ marginTop: 6 }}>
              লিংক হবে: {expectedPostUrl(bloggerUrl, normalizeSlug(slug))}
            </Muted>
          ) : null}
        </Card>
      ) : null}

      {phase.k === 'found' && existing?.status !== 'LIVE' ? (
        <Card>
          <Toggle
            label="প্রকাশের পর অ্যাপ ইউজারদের নোটিফিকেশন পাঠান"
            value={notify}
            onChange={setNotify}
            hint={
              desktopBridge()
                ? 'অ্যাপের সব ইউজারের ফোনে যাবে, রেসিপিটি সাইট আর অ্যাপে আসার পর। শুধু "Blogger-এ প্রকাশ করুন" চাপলে যাবে, খসড়ায় নয়।'
                : 'অ্যাপের সব ইউজারের ফোনে যাবে, রেসিপিটি সাইট আর অ্যাপে আসার পর। এখান থেকে পাঠানোর অনুরোধ জমা হয়, পিসির অ্যাডমিন অ্যাপ খোলা থাকলে চলে যায়।'
            }
          />
          {notify ? (
            <>
              <Field label="নোটিফিকেশনের শিরোনাম" value={pushText.title} onChange={(v) => setPushText((p) => ({ ...p, title: v }))} max={PUSH.max.title} />
              <Field label="নোটিফিকেশনের লেখা" value={pushText.body} onChange={(v) => setPushText((p) => ({ ...p, body: v }))} multiline minHeight={64} max={PUSH.max.body} />
              {pushBad.length ? <Note tone="warn" text={pushBad.join(' ')} /> : null}
            </>
          ) : null}
        </Card>
      ) : null}

      {phase.k === 'done' ? (
        <Card>
          <Note
            tone={phase.post.status === 'LIVE' ? 'ok' : 'warn'}
            text={
              phase.post.status === 'LIVE'
                ? `${card.isPremium ? 'ব্লগে টিজার প্রকাশ হয়েছে' : 'ব্লগে প্রকাশ হয়েছে'}, সাইটে এখনই দেখা যাবে। ${appNote(!!phase.appSent)}`
                : 'শুধু খসড়া হিসেবে রাখা হয়েছে, তাই সাইটে আর অ্যাপে এখনো দেখা যাবে না। প্রকাশ করতে "আবার খুঁজে দেখুন" চাপুন, তারপর "Blogger-এ প্রকাশ করুন"।'
            }
          />
          {phase.push ? <Note tone={phase.push.sent ? 'ok' : 'warn'} text={phase.push.text} /> : null}
          {phase.post.url ? <Muted size={12}>লিংক: {phase.post.url}</Muted> : null}
          {phase.slug && phase.post.status === 'LIVE' && phase.post.url && !urlUsesSlug(phase.post.url, phase.slug) ? (
            <Note
              tone="warn"
              text={`Blogger লিংকটা "${phase.slug}" থেকে একটু ছোট বা অন্যভাবে বানিয়েছে, ওপরে আসল লিংক দেখুন। পোস্ট ঠিক আছে।`}
            />
          ) : null}
          {phase.post.url ? <Btn small kind="ghost" icon="external-link" label="পোস্টটি খুলুন" onPress={() => open(phase.post.url!)} style={{ alignSelf: 'flex-start' }} /> : null}
          <Btn small kind="secondary" label="আবার খুঁজে দেখুন" onPress={look} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Card>
      ) : null}
      {phase.k === 'done' && phase.post.status === 'LIVE' && card.isPremium && !phase.appSent ? <PushToAppCard what="প্রিমিয়াম রেসিপির তালিকা" /> : null}
    </Sheet>
  );
}
