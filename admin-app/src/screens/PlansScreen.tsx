import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { listPlans, savePlan, type Plan } from '../lib/data/peopleData';
import { TIER_LABEL, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Field, Grid, H2, IconBtn, Loading, Muted, Note, NumField, Page, Row, Sheet, T, Toggle, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const ACCENTS: { key: Plan['accentColor']; label: string }[] = [
  { key: 'green', label: 'সবুজ' },
  { key: 'gold', label: 'সোনালি' },
  { key: 'red', label: 'লাল' },
];
const ACCENT_COLOR = { green: C.primary, gold: C.gold, red: C.accent };

export function PlansScreen(_: SectionProps) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<Plan | null>(null);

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
        text="গুগল প্লে থেকে কেনার আসল দাম প্লে কনসোলে ঠিক হয়। এখানের দাম অ্যাপে লেখা হিসেবে দেখায়, তাই দুটো মিলিয়ে রাখুন। স্ট্যান্ডার্ড প্ল্যানের রেসিপি সীমা প্লে মেম্বারশিপের মাসিক রেসিপি সংখ্যাও ঠিক করে।"
      />
      {error ? <Note tone="error" text={error} /> : null}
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
                <IconBtn icon="edit-2" color={C.text} onPress={() => setEdit(p)} label="এডিট" />
              </Row>
              <Row wrap gap={6} style={{ marginVertical: 6 }}>
                <Badge label={TIER_LABEL[p.tier] || p.tier} tone={p.tier === 'pro' ? 'gold' : p.tier === 'standard' ? 'green' : 'gray'} />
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
          plan={edit}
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

function PlanEditor({ plan, onClose, onSaved }: { plan: Plan; onClose: () => void; onSaved: () => void }) {
  const ui = useUi();
  const [p, setP] = useState<Plan>(plan);
  const [saving, setSaving] = useState(false);
  const up = (x: Partial<Plan>) => setP((y) => ({ ...y, ...x }));

  const save = async () => {
    if (!p.name.trim()) return ui.toast('প্ল্যানের নাম লিখুন', 'error');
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

  return (
    <Sheet
      visible
      title={`প্ল্যান: ${plan.name || plan.id}`}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: 'flex-end' }}>
          <Btn label="বাতিল" kind="secondary" onPress={onClose} />
          <Btn label="সেভ করুন" icon="check" busy={saving} onPress={save} />
        </Row>
      }
    >
      <Card>
        <Field label="নাম" value={p.name} onChange={(v) => up({ name: v })} max={60} autoCapitalize="sentences" />
        <Field label="ছোট বর্ণনা" value={p.subtitle} onChange={(v) => up({ subtitle: v })} max={140} autoCapitalize="sentences" />
        <Grid min={200}>
          <Field label="দাম যেভাবে দেখাবে" value={p.priceLabel} onChange={(v) => up({ priceLabel: v })} placeholder="যেমন: ৯৯ টাকা" />
          <NumField label="দাম (সংখ্যায়, টাকা)" value={p.priceAmount} onChange={(n) => up({ priceAmount: n })} max={100000} />
          <Field label="মেয়াদ যেভাবে দেখাবে" value={p.durationLabel} onChange={(v) => up({ durationLabel: v })} placeholder="যেমন: মাসিক" />
          <NumField label="মেয়াদ (দিন)" value={p.durationDays} min={1} max={3650} onChange={(n) => up({ durationDays: n })} />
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
