/** "রিপোর্ট ইনবক্স": comments people reported in the app — which comment, who reported it, and why. */
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  REASON_LABEL,
  RulesNotReady,
  deleteCommentById,
  listReports,
  markReportDone,
  reopenReport,
  setCommentHidden,
  type CommentReport,
} from '../lib/data/commentData';
import { bnDate, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Loading, MoreBtn, Muted, Note, Page, Row, T, useMore, useUi } from '../ui/kit';
import { RecipeCommentsSheet } from './CommentsScreen';
import type { SectionProps } from './Shell';

type View_ = 'open' | 'done';

const ACTION_LABEL: Record<string, string> = { kept: 'রেখে দেওয়া হয়েছে', hidden: 'লুকানো হয়েছে', deleted: 'মুছে ফেলা হয়েছে' };

export function ReportsScreen(_: SectionProps) {
  const ui = useUi();
  const [items, setItems] = useState<CommentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [view, setView] = useState<View_>('open');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<CommentReport | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await listReports();
      setItems(r.items);
      setErrors([r.dmError && `বার্তায় আসা রিপোর্ট আনা যায়নি: ${r.dmError}`, r.docError && `রিপোর্ট আনা যায়নি: ${r.docError}`].filter(Boolean) as string[]);
    } catch (e) {
      setErrors([errText(e)]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Every open report about the same comment gets the same outcome. */
  const closeAll = async (r: CommentReport, action: 'kept' | 'hidden' | 'deleted') => {
    const same = items.filter((x) => !x.done && x.recipeId === r.recipeId && x.commentId === r.commentId);
    await Promise.all(same.map((x) => markReportDone(x, action)));
    const keys = new Set(same.map((x) => x.key));
    setItems((l) => l.map((x) => (keys.has(x.key) ? { ...x, done: true, action } : x)));
  };

  const act = async (r: CommentReport, action: 'kept' | 'hidden' | 'deleted') => {
    if (action === 'deleted') {
      const ok = await ui.confirm({
        title: 'মন্তব্যটি মুছে ফেলবেন?',
        message: `${r.commentAuthorName}-এর মন্তব্য আর এর নিচের উত্তরগুলো চিরতরে মুছে যাবে, ফিরিয়ে আনা যাবে না।`,
        ok: 'মুছে ফেলুন',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy(r.key);
    try {
      if (action === 'hidden') await setCommentHidden({ recipeId: r.recipeId, id: r.commentId }, true);
      if (action === 'deleted') await deleteCommentById(r.recipeId, r.commentId);
      await closeAll(r, action);
      ui.toast(action === 'kept' ? 'রিপোর্টটি সমাধান হিসেবে রাখা হলো, মন্তব্য যেমন ছিল তেমন থাকবে।' : action === 'hidden' ? 'মন্তব্য লুকানো হয়েছে।' : 'মন্তব্য মুছে ফেলা হয়েছে।');
    } catch (e) {
      const notFound = String((e as { code?: string })?.code || '').includes('not-found');
      if (action === 'hidden' && notFound) {
        ui.toast('মন্তব্যটি আর নেই, আগেই মুছে ফেলা হয়েছে।', 'error');
      } else ui.toast(e instanceof RulesNotReady ? e.message : errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const reopen = async (r: CommentReport) => {
    setBusy(r.key);
    try {
      await reopenReport(r);
      setItems((l) => l.map((x) => (x.key === r.key ? { ...x, done: false, action: '' } : x)));
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const openList = items.filter((x) => !x.done);
  const doneList = items.filter((x) => x.done);
  const list = view === 'open' ? openList : doneList;
  const paged = useMore(list, 10, view);

  const card = (r: CommentReport) => (
    <Card key={r.key} pad={14}>
      <Row wrap gap={6}>
        <T size={15} weight="semibold" style={{ flexShrink: 1 }}>
          {r.recipeTitle || r.recipeId}
        </T>
        {r.done ? <Badge label={ACTION_LABEL[r.action] || 'সমাধান হয়েছে'} tone="gray" /> : <Badge label="নতুন" tone="red" />}
      </Row>
      <View style={{ marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#F7F5F0', borderLeftWidth: 3, borderLeftColor: C.accent }}>
        <Muted size={12}>{r.commentAuthorName}-এর মন্তব্য</Muted>
        <T size={14} selectable>
          {r.commentText ? `"${r.commentText}"` : '(শুধু ছবি)'}
          {r.hasImage && r.commentText ? '  · ছবিসহ' : ''}
        </T>
      </View>
      <View style={{ marginTop: 8, gap: 2 }}>
        <T size={13}>
          <T size={13} weight="semibold">
            রিপোর্ট করেছেন:{' '}
          </T>
          {r.reporterName} · {bnDate(r.createdAt, true)}
        </T>
        <T size={13}>
          <T size={13} weight="semibold">
            কারণ:{' '}
          </T>
          {r.reason ? REASON_LABEL[r.reason] || r.reason : 'জানানো হয়নি (অ্যাপের এই সংস্করণে কারণ বাছার জায়গা নেই)'}
        </T>
        {r.note ? (
          <T size={13} selectable>
            <T size={13} weight="semibold">
              লিখেছেন:{' '}
            </T>
            {r.note}
          </T>
        ) : null}
      </View>
      <Row wrap style={{ marginTop: 12, justifyContent: 'flex-end' }}>
        <Btn label="মন্তব্যগুলো দেখুন" icon="message-circle" kind="ghost" small onPress={() => setOpen(r)} />
        {r.done ? (
          <Btn label="আবার খুলুন" icon="rotate-ccw" kind="secondary" small busy={busy === r.key} disabled={!!busy} onPress={() => void reopen(r)} />
        ) : (
          <>
            <Btn label="রেখে দিন" icon="check" kind="secondary" small disabled={!!busy} busy={busy === r.key} onPress={() => void act(r, 'kept')} />
            <Btn label="লুকান" icon="eye-off" kind="secondary" small disabled={!!busy} onPress={() => void act(r, 'hidden')} />
            <Btn label="মুছুন" icon="trash-2" kind="danger" small disabled={!!busy} onPress={() => void act(r, 'deleted')} />
          </>
        )}
      </Row>
    </Card>
  );

  return (
    <Page
      title="রিপোর্ট ইনবক্স"
      subtitle="অ্যাপে কেউ কোনো মন্তব্য রিপোর্ট করলে এখানে আসে: কোন মন্তব্য, কে রিপোর্ট করেছেন আর কেন। দেখে রেখে দিন, লুকান বা মুছে ফেলুন।"
      right={<Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" disabled={loading} onPress={() => void load()} />}
    >
      {errors.map((e) => (
        <Note key={e} tone="error" text={e} />
      ))}
      <Row style={{ marginBottom: 12 }}>
        <Chips
          options={[
            { key: 'open', label: `নতুন (${toBn(openList.length)})` },
            { key: 'done', label: `সমাধান হয়েছে (${toBn(doneList.length)})` },
          ]}
          value={view}
          onChange={setView}
        />
      </Row>
      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <Muted style={{ margin: 8 }}>{view === 'open' ? 'নতুন কোনো রিপোর্ট নেই।' : 'এখনও কোনো রিপোর্টের সমাধান করা হয়নি।'}</Muted>
      ) : (
        <>
          <View style={{ gap: 10 }}>{paged.shown.map(card)}</View>
          <MoreBtn left={paged.more} onPress={paged.showMore} />
        </>
      )}

      {open ? (
        <RecipeCommentsSheet
          recipeId={open.recipeId}
          title={open.recipeTitle || open.recipeId}
          focusId={open.commentId}
          onClose={() => setOpen(null)}
          onAction={(commentId, action) => {
            // Hiding or deleting from the sheet settles the reports about that comment too.
            if (action === 'shown') return;
            const r = items.find((x) => !x.done && x.recipeId === open.recipeId && x.commentId === commentId);
            if (r) void closeAll(r, action).catch(() => undefined);
          }}
        />
      ) : null}
    </Page>
  );
}
