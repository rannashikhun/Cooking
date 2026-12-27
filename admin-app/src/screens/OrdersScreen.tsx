import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  approvalPreview,
  approveOrder,
  listOrders,
  rejectOrder,
  revokeOrder,
  sameTxid,
  type OrderStatus,
  type PayOrder,
} from '../lib/data/orderData';
import { TIER_LABEL, bnDate, errText, taka, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Divider, Field, IconBtn, Loading, MoreBtn, Muted, Note, Page, Row, Sheet, T, useMore, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

export const ORDER_STATUS: Record<string, { label: string; tone: 'green' | 'gold' | 'red' | 'gray' }> = {
  pending: { label: 'যাচাইয়ের অপেক্ষায়', tone: 'gold' },
  active: { label: 'চালু করা হয়েছে', tone: 'green' },
  rejected: { label: 'বাতিল', tone: 'red' },
  revoked: { label: 'ফিরিয়ে নেওয়া', tone: 'gray' },
};

const TABS: { key: OrderStatus | 'all'; label: string }[] = [
  { key: 'pending', label: 'অপেক্ষায়' },
  { key: 'active', label: 'চালু করা' },
  { key: 'rejected', label: 'বাতিল' },
  { key: 'all', label: 'সব' },
];

export function OrdersScreen(_: SectionProps) {
  const [tab, setTab] = useState<OrderStatus | 'all'>('pending');
  const [items, setItems] = useState<PayOrder[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<PayOrder | null>(null);

  const load = useCallback(() => {
    setItems(null);
    setError('');
    listOrders(tab)
      .then(setItems)
      .catch((e) => {
        setError(errText(e));
        setItems([]);
      });
  }, [tab]);
  useEffect(load, [load]);
  const paged = useMore(items, 15, tab);

  return (
    <Page
      title="পেমেন্ট ও মেম্বারশিপ"
      subtitle="পেমেন্ট সাইটে জমা হওয়া অর্ডার। বিকাশ/নগদ/রকেট/ব্যাংকে টাকা এসেছে কি না মিলিয়ে চালু বা বাতিল করুন।"
      right={<IconBtn icon="refresh-cw" label="নতুন করে দেখুন" onPress={load} />}
    >
      <Chips options={TABS} value={tab} onChange={setTab} />
      <View style={{ height: 12 }} />
      {error ? <Note tone="error" text={error} /> : null}
      <Card pad={8}>
        {!items ? (
          <Loading />
        ) : items.length === 0 ? (
          <Muted style={{ padding: 8 }}>{tab === 'pending' ? 'যাচাইয়ের অপেক্ষায় কোনো অর্ডার নেই।' : 'কোনো অর্ডার নেই।'}</Muted>
        ) : (
          paged.shown.map((o) => <OrderRow key={o.id} o={o} onPress={() => setOpen(o)} />)
        )}
      </Card>
      <MoreBtn left={paged.more} onPress={paged.showMore} />
      {open ? (
        <OrderSheet
          order={open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            load();
          }}
        />
      ) : null}
    </Page>
  );
}

export function OrderRow({ o, onPress }: { o: PayOrder; onPress?: () => void }) {
  const st = ORDER_STATUS[o.status] || { label: o.status || '—', tone: 'gray' as const };
  return (
    <Row style={{ paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.border }}>
      <View style={{ flex: 1 }}>
        <T size={14} weight="semibold" numberOfLines={1}>
          {o.userName || o.userEmail || 'নাম নেই'} · {o.planName || TIER_LABEL[o.planTier] || o.planTier}
        </T>
        <Muted size={12}>
          {bnDate(o.createdAt, true)} · {o.method || '—'}
          {o.transactionId ? ` · TxID ${o.transactionId}` : o.senderNumber ? ` · ${o.senderNumber}` : ''}
        </Muted>
      </View>
      <T size={14} weight="semibold">{taka(o.amount)}</T>
      <Badge label={st.label} tone={st.tone} />
      {onPress ? <IconBtn icon="chevron-right" label="খুলুন" onPress={onPress} /> : null}
    </Row>
  );
}

function Line({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  const ui = useUi();
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
      <Muted size={13}>{label}</Muted>
      <Row gap={4} style={{ flexShrink: 1 }}>
        <T size={14} weight="medium" style={{ flexShrink: 1, textAlign: 'right' }}>
          {value || '—'}
        </T>
        {copy && value ? <IconBtn icon="copy" label="কপি" onPress={() => Clipboard.setStringAsync(value).then(() => ui.toast('কপি হয়েছে'))} /> : null}
      </Row>
    </Row>
  );
}

function OrderSheet({ order: o, onClose, onDone }: { order: PayOrder; onClose: () => void; onDone: () => void }) {
  const ui = useUi();
  const [preview, setPreview] = useState<{ from: number; until: number; userMissing: boolean; quota: number | null } | null>(null);
  const [dupes, setDupes] = useState<PayOrder[]>([]);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    approvalPreview(o).then(setPreview).catch(() => setPreview(null));
    sameTxid(o).then(setDupes).catch(() => setDupes([]));
  }, [o]);

  const run = async (f: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await f();
      ui.toast(done);
      onDone();
    } catch (e) {
      const code = (e as { code?: string }).code;
      ui.toast(code === 'user-missing' ? 'এই অ্যাকাউন্ট দিয়ে কখনো অ্যাপে লগইন হয়নি, তাই প্রিমিয়াম বসানো গেল না।' : errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    const ok = await ui.confirm({
      title: 'পেমেন্ট মিলেছে? প্রিমিয়াম চালু করবেন?',
      message: `${o.userName || o.userEmail} পাবেন ${o.planName || TIER_LABEL[o.planTier]}${preview ? `, ${bnDate(preview.until)} পর্যন্ত` : ''}। ইউজারের অ্যাপে "প্রিমিয়াম চালু হয়েছে" নোটিফিকেশন যাবে।`,
      ok: 'চালু করুন',
    });
    if (ok) run(() => approveOrder(o), 'প্রিমিয়াম চালু হয়েছে');
  };
  const reject = async () => {
    const ok = await ui.confirm({
      title: 'অর্ডার বাতিল করবেন?',
      message: 'ইউজারের অ্যাপে "পেমেন্ট যাচাই হয়নি" নোটিফিকেশন যাবে, সাথে নিচে লেখা কারণ।',
      ok: 'বাতিল করুন',
      danger: true,
    });
    if (ok) run(() => rejectOrder(o, reason), 'অর্ডার বাতিল হয়েছে');
  };
  const revoke = async () => {
    const ok = await ui.confirm({
      title: 'চালু করা প্রিমিয়াম ফিরিয়ে নেবেন?',
      message: 'অর্ডারটি "ফিরিয়ে নেওয়া" হবে। এটাই ইউজারের শেষ অর্ডার হলে প্রিমিয়াম এখনই বন্ধ হবে।',
      ok: 'ফিরিয়ে নিন',
      danger: true,
    });
    if (ok) run(() => revokeOrder(o), 'ফিরিয়ে নেওয়া হয়েছে');
  };

  return (
    <Sheet visible title="পেমেন্ট অর্ডার" onClose={onClose}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={18} weight="bold">{taka(o.amount)}</T>
          <Badge label={(ORDER_STATUS[o.status] || { label: o.status }).label} tone={(ORDER_STATUS[o.status] || { tone: 'gray' as const }).tone} />
        </Row>
        <Divider />
        <Line label="নাম" value={o.userName} />
        <Line label="ইমেইল / লগইন" value={o.userEmail} copy />
        <Line label="প্ল্যান" value={`${o.planName || ''} (${TIER_LABEL[o.planTier] || o.planTier}) · ${toBn(o.durationDays)} দিন${o.recipeLimit ? ` · ${toBn(o.recipeLimit)}টি প্রিমিয়াম রেসিপি` : ''}`} />
        <Line label="কীভাবে পাঠিয়েছেন" value={o.method} />
        <Line label="যে নম্বর থেকে পাঠিয়েছেন" value={o.senderNumber} copy />
        <Line label="TxID" value={o.transactionId} copy />
        <Line label="জমা দিয়েছেন" value={bnDate(o.createdAt, true)} />
        <Line label="ইউজার আইডি" value={o.userId} copy />
      </Card>

      {dupes.length ? (
        <Note tone="warn" text={`একই TxID দিয়ে আরও ${toBn(dupes.length)}টি অর্ডার আছে। একই পেমেন্ট দুবার জমা দেওয়া হয়ে থাকতে পারে, ভালো করে মিলিয়ে নিন।`} />
      ) : null}

      {o.status === 'pending' ? (
        <Card style={{ marginTop: 12 }}>
          {preview?.userMissing ? (
            <Note tone="error" text="এই অ্যাকাউন্ট দিয়ে কখনো অ্যাপে লগইন হয়নি, তাই প্রিমিয়াম বসানো যাবে না। ইউজারকে আগে অ্যাপে লগইন করতে বলুন।" />
          ) : preview ? (
            <Muted size={13} style={{ marginBottom: 10 }}>
              চালু করলে প্রিমিয়াম থাকবে {bnDate(preview.until)} পর্যন্ত
              {preview.from > Date.now() + 60_000 ? ' (এখনকার প্ল্যান শেষ হওয়ার পর থেকে যোগ হবে)' : ''}।
            </Muted>
          ) : null}
          <Btn label="টাকা পেয়েছি, প্রিমিয়াম চালু করুন" icon="check-circle" busy={busy} disabled={!!preview?.userMissing} onPress={approve} />
          <Divider />
          <Field label="বাতিলের কারণ (ইউজার দেখবেন)" value={reason} onChange={setReason} max={200} placeholder="যেমন: এই TxID-তে কোনো টাকা আসেনি" autoCapitalize="sentences" />
          <Btn label="অর্ডার বাতিল করুন" icon="x-circle" kind="danger" disabled={busy} onPress={reject} />
        </Card>
      ) : o.status === 'active' ? (
        <Card style={{ marginTop: 12 }}>
          <Muted size={13} style={{ marginBottom: 10 }}>ভুল করে চালু হলে বা টাকা ফেরত দিলে প্রিমিয়াম ফিরিয়ে নিতে পারেন।</Muted>
          <Btn label="প্রিমিয়াম ফিরিয়ে নিন" icon="rotate-ccw" kind="danger" busy={busy} onPress={revoke} />
        </Card>
      ) : null}
    </Sheet>
  );
}
