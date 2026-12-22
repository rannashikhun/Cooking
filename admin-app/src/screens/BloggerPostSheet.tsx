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
  type ExistingPost,
  type PostResult,
} from '../lib/blogger';
import { readAppConfig } from '../lib/data/appConfigData';
import type { RecipeBody, RecipeCard } from '../lib/data/recipeData';
import { desktopBridge } from '../lib/desktop';
import { currentGoogleAccount, googleErrorText } from '../lib/googleAccess';
import { toBn } from '../lib/format';
import { Badge, Btn, Card, Field, H2, Muted, Note, Row, Sheet, T, useUi } from '../ui/kit';

type Phase = { k: 'idle' } | { k: 'looking' } | { k: 'found'; blogId: string; existing: ExistingPost | null } | { k: 'done'; post: PostResult };

const STATUS: Record<string, string> = { LIVE: 'প্রকাশিত', DRAFT: 'খসড়া', SCHEDULED: 'সময় ঠিক করা' };

function open(url: string) {
  const b = desktopBridge();
  if (b) void b.openExternal(url);
  else void Linking.openURL(url);
}

export function BloggerPostSheet({ card, body, onClose }: { card: RecipeCard; body: RecipeBody; onClose: () => void }) {
  const ui = useUi();
  const [bloggerUrl, setBloggerUrl] = useState('');
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [cover, setCover] = useState('');

  const rsId = rsIdFor(card.id);
  const labels = postLabels(card);
  const problems = postProblems(card, body);
  const toDrive = picturesToUpload(card, body, isHttps(cover.trim()) ? cover : '');

  useEffect(() => {
    readAppConfig()
      .then((c) => setBloggerUrl(c.bloggerUrl))
      .catch(() => setBloggerUrl('https://ranna-shikhun.blogspot.com'));
  }, []);

  const look = async () => {
    setErr('');
    setPhase({ k: 'looking' });
    try {
      const blogId = await blogIdFor(bloggerUrl);
      const existing = await findPost(blogId, rsId);
      setPhase({ k: 'found', blogId, existing });
    } catch (e) {
      setErr(googleErrorText(e, 'Blogger API'));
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
    if (publish || live) {
      const ok = await ui.confirm({
        title: live ? 'প্রকাশিত পোস্টটি বদলাবেন?' : 'ব্লগে সবার জন্য প্রকাশ করবেন?',
        message: live
          ? `"${card.title}" পোস্টটি ব্লগে এখনই নতুন লেখা দিয়ে বদলে যাবে। যারা ব্লগ দেখে, তারা নতুনটা দেখবে।`
          : `"${card.title}" ${card.isPremium ? '(প্রিমিয়াম টিজার)' : ''} ${bloggerUrl} ব্লগে সবার জন্য প্রকাশ হবে, আর কয়েক মিনিটের মধ্যে অ্যাপেও দেখাবে।`,
        ok: live ? 'হ্যাঁ, বদলান' : 'প্রকাশ করুন',
      });
      if (!ok) return;
    }
    setErr('');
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
      const res = await savePost({ blogId: phase.blogId, rsId, existing: phase.existing, title: card.title, content, labels, publish });
      setPhase({ k: 'done', post: res });
      ui.toast(res.status === 'LIVE' ? 'ব্লগে প্রকাশ হয়েছে' : 'খসড়া হিসেবে রাখা হয়েছে');
    } catch (e) {
      setErr(googleErrorText(e, 'Blogger API'));
    } finally {
      setBusy('');
    }
  };

  const existing = phase.k === 'found' ? phase.existing : null;
  const footer =
    phase.k === 'found' ? (
      <Row style={{ justifyContent: 'flex-end' }} wrap>
        {!existing ? <Btn label="খসড়া হিসেবে রাখুন" kind="secondary" icon="file" busy={!!busy} onPress={() => post(false)} /> : null}
        {existing?.status === 'DRAFT' ? <Btn label="খসড়া আপডেট করুন" kind="secondary" icon="file" busy={!!busy} onPress={() => post(false)} /> : null}
        <Btn
          label={existing?.status === 'LIVE' ? 'প্রকাশিত পোস্ট আপডেট করুন' : 'Blogger-এ প্রকাশ করুন'}
          icon="send"
          busy={!!busy}
          onPress={() => post(true)}
        />
      </Row>
    ) : (
      <Row style={{ justifyContent: 'flex-end' }}>
        <Btn label="বন্ধ করুন" kind="secondary" onPress={onClose} />
      </Row>
    );

  return (
    <Sheet visible title="Blogger-এ পোস্ট" onClose={onClose} footer={footer}>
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
            প্রথমে ব্লগের Google অ্যাকাউন্ট যুক্ত করে দেখা হবে, এই রেসিপির পোস্ট আগে থেকে আছে কি না। {currentGoogleAccount() ? `যুক্ত আছে: ${currentGoogleAccount()}` : 'একবার Google-এর অনুমতি চাইবে (Blogger, Drive-এ এই অ্যাপের বানানো ফাইল, আর Firebase খরচ দেখা)।'}
          </T>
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

      {phase.k === 'done' ? (
        <Card>
          <Note tone="ok" text={phase.post.status === 'LIVE' ? 'ব্লগে প্রকাশ হয়েছে। অ্যাপে আসতে কয়েক মিনিট লাগতে পারে।' : 'খসড়া হিসেবে রাখা হয়েছে। Blogger-এ গিয়ে দেখে প্রকাশ করতে পারেন, অথবা এখান থেকে আবার "প্রকাশ করুন" চাপতে পারেন।'} />
          {phase.post.url ? <Btn small kind="ghost" icon="external-link" label="পোস্টটি খুলুন" onPress={() => open(phase.post.url!)} style={{ alignSelf: 'flex-start' }} /> : null}
          <Btn small kind="secondary" label="আবার খুঁজে দেখুন" onPress={look} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Card>
      ) : null}
    </Sheet>
  );
}
