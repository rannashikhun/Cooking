import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { deletePlan, listPlans, newPlanId, savePlan, type Plan } from '../lib/data/peopleData';
import { TIER_LABEL, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Field, Grid, H2, IconBtn, Loading, Muted, Note, NumField, Page, Row, Sheet, T, Toggle, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const ACCENTS: { key: Plan['accentColor']; label: string }[] = [
  { key: 'green', label: 'সবুজ' },
  { key: 'gold', label: 'সোনালি' },
  { key: 'red', label: 'লাল' },
];
const ACCENT_COLOR = { green: C.primary, gold: C.gold, red: C.accent };
const TIERS: { key: Plan['tier']; label: string }[] = [
  { key: 'basic', label: TIER_LABEL.basic || 'বেসিক' },
  { key: 'standard', label: TIER_LABEL.standard || 'স্ট্যান্ডার্ড' },
  { key: 'pro', label: TIER_LABEL.pro || 'প্রো' },
];
/** Quick choices for how long a plan lasts; the number of days can still be typed. */
const DURATIONS: { key: string; label: string; days: number; text: string }[] = [
  { key: '30', label: 'মাসিক (৩০ দিন)', days: 30, text: 'মাসিক' },
  { key: '90', label: '৩ মাস (৯০ দিন)', days: 90, text: '৩ মাস' },
  { key: '180', label: '৬ মাস (১৮০ দিন)', days: 180, text: '৬ মাস' },
  { key: '365', label: 'বার্ষিক (৩৬৫ দিন)', days: 365, text: 'বার্ষিক' },
];
const durationName = (days: number) => DURATIONS.find((d) => d.days === days)?.text || `${toBn(days)} দিন`;

export function PlansScreen(_: SectionProps) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<{ plan: Plan; isNew: boolean } | null>(null);

  const startNew = () => {
    const list = plans || [];
    const like = list.find((p) => p.tier === 'standard') || list[0];
    const tier: Plan['tier'] = like?.tier || 'standard';
    setEdit({
      isNew: true,
      plan: {
        id: newPlanId(tier, 365, list.map((p) => p.id)),
        name: like ? `${like.name} বার্ষিক` : 'বার্ষিক প্ল্যান',
        tier,
        priceLabel: '',
        priceAmount: 0,
        durationLabel: 'বার্ষিক',
        durationDays: 365,
        recipeLimit: like?.recipeLimit ?? null,
        subtitle: '',
        features: like ? [...like.features] : [],
        accentColor: like?.accentColor || 'green',
        isActive: true,
        orderIndex: Math.max(0, ...list.map((p) => p.orderIndex)) + 1,
      },
    });
  };

  const load = useCallback(() => {
    setError('');
    listPlans()
      .then(setPlans)
      .catch((e) => {
        setError(errText(e));
        setPlans([]);
      });
  }, []);
  useEffect(load, [load]);

  return (
    <Page title="মেম্বারশিপ প্ল্যান" subtitle="অ্যাপের মেম্বারশিপ পাতায় প্ল্যানের নাম, দাম, সুবিধা আর রেসিপি সীমা যেভাবে দেখায়।">
      <Note
        tone="info"
        text="এই প্ল্যানগুলো পেমেন্ট সাইটে দেখায়। দাম, কত দিন আর কয়টা প্রিমিয়াম রেসিপি, সব এখান থেকেই ঠিক হয়। চালু করা অর্ডারে এই দিন আর রেসিপি সংখ্যা ধরে প্রিমিয়াম বসে।"
      />
      {error ? <Note tone="error" text={error} /> : null}
      <Row style={{ justifyContent: 'flex-end', marginBottom: 10 }}>
        <Btn label="নতুন প্ল্যান (যেমন বার্ষিক)" icon="plus" disabled={!plans} onPress={startNew} />
      </Row>
      {!plans ? (
        <Loading />
      ) : plans.length === 0 ? (
        <Card>
          <Muted>কোনো প্ল্যান পাওয়া যায়নি।</Muted>
        </Card>
      ) : (
        <Grid min={280}>
          {plans.map((p) => (
            <Card key={p.id} style={{ borderTopWidth: 4, borderTopColor: ACCENT_COLOR[p.accentColor] }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T size={18} weight="bold">{p.name || p.id}</T>
                <IconBtn icon="edit-2" color={C.text} onPress={() => setEdit({ plan: p, isNew: false })} label="এডিট" />
              </Row>
              <Row wrap gap={6} style={{ marginVertical: 6 }}>
                <Badge label={TIER_LABEL[p.tier] || p.tier} tone={p.tier === 'pro' ? 'gold' : p.tier === 'standard' ? 'green' : 'gray'} />
                <Badge label={durationName(p.durationDays)} tone={p.durationDays >= 365 ? 'gold' : 'gray'} />
                {!p.isActive ? <Badge label="লুকানো" tone="red" /> : null}
              </Row>
              <T size={16} weight="semibold" color={C.primary}>
                {p.priceLabel || '—'} {p.durationLabel ? <T size={13} color={C.muted}>/ {p.durationLabel}</T> : null}
              </T>
              {p.subtitle ? <Muted>{p.subtitle}</Muted> : null}
              <Muted size={12} style={{ marginTop: 4 }}>
                {p.recipeLimit ? `${toBn(p.recipeLimit)}টি প্রিমিয়াম রেসিপি` : 'রেসিপি সীমা নেই'} · {toBn(p.durationDays)} দিন
              </Muted>
              {p.features.map((f, i) => (
                <T key={i} size={13} style={{ marginTop: 2 }}>
                  ✓ {f}
                </T>
              ))}
            </Card>
          ))}
        </Grid>
      )}
      {edit ? (
        <PlanEditor
          plan={edit.plan}
          isNew={edit.isNew}
          taken={(plans || []).map((p) => p.id)}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            load();
          }}
        />
      ) : null}
    </Page>
  );
}

export function PlanEditor({ plan, isNew, taken, onClose, onSaved }: { plan: Plan; isNew: boolean; taken: string[]; onClose: () => void; onSaved: () => void }) {
  const ui = useUi();
  const [p, setP] = useState<Plan>(plan);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const up = (x: Partial<Plan>) => setP((y) => ({ ...y, ...x }));
  // A new plan's id follows its kind and length until it is saved.
  const upNew = (x: Partial<Plan>) =>
    setP((y) => {
      const n = { ...y, ...x };
      return isNew ? { ...n, id: newPlanId(n.tier, n.durationDays, taken) } : n;
    });

  const save = async () => {
    if (!p.name.trim()) return ui.toast('প্ল্যানের নাম লিখুন', 'error');
    if (!p.priceLabel.trim()) return ui.toast('দাম যেভাবে দেখাবে, তা লিখুন (যেমন: ৯৯০ টাকা/বছর)', 'error');
    if (isNew && taken.includes(p.id)) return ui.toast('এই প্ল্যান আগেই আছে', 'error');
    setSaving(true);
    try {
      await savePlan(p);
      ui.toast('প্ল্যান সেভ হয়েছে');
      onSaved();
    } catch (e) {
      ui.toast(errText(e), 'error');
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await ui.confirm({
      title: 'প্ল্যান মুছবেন?',
      message: `"${plan.name || plan.id}" মেম্বারশিপ পাতা থেকে সরে যাবে, নতুন করে কেউ এটা কিনতে পারবে না। আগে যারা কিনেছেন, তাদের মেম্বারশিপ আর অর্ডার যেমন আছে তেমনই থাকবে। শুধু লুকাতে চাইলে "অ্যাপে দেখাবে" বন্ধ করুন।`,
      ok: 'মুছে দিন',
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await deletePlan(plan.id);
      ui.toast('প্ল্যান মুছে ফেলা হয়েছে');
      onSaved();
    } catch (e) {
      ui.toast(errText(e), 'error');
      setDeleting(false);
    }
  };

  return (
    <Sheet
      visible
      title={isNew ? 'নতুন প্ল্যান' : `প্ল্যান: ${plan.name || plan.id}`}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: 'flex-end' }}>
          {!isNew ? <Btn label="মুছুন" icon="trash-2" kind="danger" busy={deleting} onPress={remove} style={{ marginRight: 'auto' }} /> : null}
          <Btn label="বাতিল" kind="secondary" onPress={onClose} />
          <Btn label="সেভ করুন" icon="check" busy={saving} onPress={save} />
        </Row>
      }
    >
      <Card>
        <T size={13} weight="semibold" style={{ marginBottom: 6 }}>প্ল্যানের ধরন</T>
        <Chips options={TIERS} value={p.tier} onChange={(v) => upNew({ tier: v })} />
        <Muted size={12} style={{ marginTop: 4, marginBottom: 10 }}>কেনার পর সদস্য এই ধরনের মেম্বার হবেন (বেসিক, স্ট্যান্ডার্ড বা প্রো)।</Muted>
        <T size={13} weight="semibold" style={{ marginBottom: 6 }}>মেয়াদ</T>
        <Chips
          options={DURATIONS.map((d) => ({ key: d.key, label: d.label }))}
          value={String(p.durationDays)}
          onChange={(k) => {
            const d = DURATIONS.find((x) => x.key === k);
            if (d) upNew({ durationDays: d.days, durationLabel: d.text });
          }}
        />
        <View style={{ height: 10 }} />
        <Field label="নাম" value={p.name} onChange={(v) => up({ name: v })} max={60} autoCapitalize="sentences" />
        <Field label="ছোট বর্ণনা" value={p.subtitle} onChange={(v) => up({ subtitle: v })} max={140} autoCapitalize="sentences" />
        <Grid min={200}>
          <Field label="দাম যেভাবে দেখাবে" value={p.priceLabel} onChange={(v) => up({ priceLabel: v })} placeholder="যেমন: ৯৯ টাকা" />
          <NumField label="দাম (সংখ্যায়, টাকা)" value={p.priceAmount} onChange={(n) => up({ priceAmount: n })} max={100000} />
          <Field label="মেয়াদ যেভাবে দেখাবে" value={p.durationLabel} onChange={(v) => up({ durationLabel: v })} placeholder="যেমন: মাসিক" />
          <NumField label="মেয়াদ (দিন)" value={p.durationDays} min={1} max={3650} onChange={(n) => upNew({ durationDays: n })} />
          <NumField label="প্রিমিয়াম রেসিপি সীমা (০ = সীমা নেই)" value={p.recipeLimit || 0} max={1000} onChange={(n) => up({ recipeLimit: n || null })} />
          <NumField label="সাজানোর ক্রম" value={p.orderIndex} max={100} onChange={(n) => up({ orderIndex: n })} />
        </Grid>
        <T size={13} weight="semibold" style={{ marginBottom: 6 }}>রং</T>
        <Chips options={ACCENTS} value={p.accentColor} onChange={(v) => up({ accentColor: v })} />
        <View style={{ height: 8 }} />
        <Toggle label="অ্যাপে দেখাবে" value={p.isActive} onChange={(v) => up({ isActive: v })} />
      </Card>
      <Card style={{ marginTop: 12 }}>
        <H2 right={<Muted size={12}>{toBn(p.features.length)}/১০</Muted>}>সুবিধার তালিকা</H2>
        {p.features.map((f, i) => (
          <Row key={i} style={{ marginBottom: 6 }}>
            <Field value={f} onChange={(v) => up({ features: p.features.map((x, j) => (j === i ? v : x)) })} style={{ flex: 1, marginBottom: 0 }} autoCapitalize="sentences" />
            <IconBtn icon="x" color={C.accent} onPress={() => up({ features: p.features.filter((_, j) => j !== i) })} />
          </Row>
        ))}
        <Btn label="সুবিধা যোগ করুন" icon="plus" small kind="secondary" disabled={p.features.length >= 10} onPress={() => up({ features: [...p.features, ''] })} style={{ alignSelf: 'flex-start' }} />
      </Card>
    </Sheet>
  );
}
