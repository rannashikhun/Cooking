import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  countRecipesInCategory,
  deleteCategory,
  listCategories,
  renameCategoryInRecipes,
  saveCategory,
  swapCategoryOrder,
  type Category,
} from '../lib/data/recipeData';
import { errText, toBn } from '../lib/format';
import { displayImageUrl, pickImageDataUrl } from '../lib/image';
import { Badge, Btn, C, Card, Field, IconBtn, Loading, Muted, Note, NumField, Page, Row, Sheet, T, Thumb, Toggle, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';
import { PushToAppCard } from './PushToApp';
import { CATEGORY_ICONS, iconEmoji, inferIconKey } from '../lib/categoryIcons';
import { signalApp } from '../lib/data/appPulse';

const ICON_MAX = 150000;

export function CategoriesScreen(_: SectionProps) {
  const ui = useUi();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setCats(await listCategories());
    } catch (e) {
      setError(errText(e));
      setCats([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const moveCat = async (i: number, d: number) => {
    if (!cats) return;
    const a = cats[i];
    const b = cats[i + d];
    if (!a || !b) return;
    setBusy(true);
    try {
      await swapCategoryOrder(a, b);
      void signalApp({ catalog: true });
      await load();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeCat = async (cat: Category) => {
    setBusy(true);
    try {
      if (await confirmRemove(ui, cat)) {
        await load();
      }
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const newCat = (): Category => ({
    id: '',
    name: '',
    iconKey: '',
    iconImageUrl: '',
    orderIndex: cats && cats.length ? Math.max(...cats.map((c) => c.orderIndex)) + 1 : 0,
    isActive: true,
  });

  return (
    <Page
      title="ক্যাটাগরি"
      subtitle="অ্যাপের ক্যাটাগরি বারে যা দেখায়। উপর-নিচ করে সাজান, লুকান বা নতুন যোগ করুন।"
      right={<Btn label="নতুন ক্যাটাগরি" icon="plus" onPress={() => setEdit(newCat())} />}
    >
      <PushToAppCard what="ক্যাটাগরি" />
      {error ? <Note tone="error" text={error} /> : null}
      {!cats ? (
        <Loading />
      ) : cats.length === 0 ? (
        <Card>
          <Muted>কোনো ক্যাটাগরি নেই।</Muted>
        </Card>
      ) : (
        <Card pad={8}>
          {cats.map((c, i) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderBottomWidth: i === cats.length - 1 ? 0 : 1, borderBottomColor: C.border }}>
              <T size={13} color={C.faint} style={{ width: 22, textAlign: 'center' }}>
                {toBn(i + 1)}
              </T>
              {c.iconImageUrl ? (
                <Thumb uri={displayImageUrl(c.iconImageUrl)} size={40} />
              ) : (
                <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#F1EFE9', alignItems: 'center', justifyContent: 'center' }}>
                  <T size={22}>{iconEmoji(c.iconKey, c.name)}</T>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <T size={15} weight="semibold">{c.name}</T>
                {!c.isActive ? <Badge label="লুকানো" tone="gray" /> : null}
              </View>
              <IconBtn icon="arrow-up" disabled={i === 0 || busy} onPress={() => moveCat(i, -1)} label="উপরে" />
              <IconBtn icon="arrow-down" disabled={i === cats.length - 1 || busy} onPress={() => moveCat(i, 1)} label="নিচে" />
              <IconBtn icon="edit-2" color={C.text} onPress={() => setEdit(c)} label="এডিট" />
              <IconBtn icon="trash-2" color={C.accent} disabled={busy} onPress={() => removeCat(c)} label="মুছুন" />
            </View>
          ))}
        </Card>
      )}

      {edit ? (
        <CategoryEditor
          cat={edit}
          names={(cats || []).filter((c) => c.id !== edit.id).map((c) => c.name)}
          onClose={() => setEdit(null)}
          onDone={() => {
            setEdit(null);
            load();
          }}
        />
      ) : null}
    </Page>
  );
}

export function CategoryEditor({ cat, names, onClose, onDone }: { cat: Category; names: string[]; onClose: () => void; onDone: () => void }) {
  const ui = useUi();
  const [c, setC] = useState<Category>(cat);
  const [saving, setSaving] = useState(false);
  const up = (p: Partial<Category>) => setC((x) => ({ ...x, ...p }));

  const save = async () => {
    const name = c.name.trim();
    if (name.length < 1) return ui.toast('নাম লিখুন', 'error');
    if (names.includes(name)) return ui.toast('এই নামে আরেকটা ক্যাটাগরি আছে', 'error');
    setSaving(true);
    try {
      const renamed = !!cat.id && cat.name !== name;
      let moveRecipes = false;
      if (renamed) {
        const n = await countRecipesInCategory(cat.name);
        if (n > 0) {
          moveRecipes = await ui.confirm({
            title: 'রেসিপিগুলোও নতুন নামে নেবেন?',
            message: `"${cat.name}" ক্যাটাগরিতে ${toBn(n)}টি রেসিপি আছে। হ্যাঁ দিলে সেগুলো "${name}" নামে চলে যাবে। না দিলে সেগুলো পুরোনো নামেই থাকবে এবং ক্যাটাগরি বারে খুঁজে পাওয়া যাবে না।`,
            ok: 'হ্যাঁ, সরিয়ে নিন',
          });
        }
      }
      await saveCategory({ ...c, name, iconKey: c.iconKey || (cat.id ? '' : inferIconKey(name)) });
      void signalApp({ catalog: true });
      if (moveRecipes) {
        const moved = await renameCategoryInRecipes(cat.name, name);
        ui.toast(`সেভ হয়েছে, ${toBn(moved)}টি রেসিপি নতুন নামে গেছে`);
      } else {
        ui.toast('ক্যাটাগরি সেভ হয়েছে');
      }
      onDone();
    } catch (e) {
      ui.toast(errText(e), 'error');
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      if (await confirmRemove(ui, cat)) onDone();
      else setSaving(false);
    } catch (e) {
      ui.toast(errText(e), 'error');
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      title={cat.id ? `ক্যাটাগরি: ${cat.name}` : 'নতুন ক্যাটাগরি'}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: 'space-between' }}>
          {cat.id ? <Btn label="মুছুন" kind="danger" icon="trash-2" small onPress={remove} disabled={saving} /> : <View />}
          <Row>
            <Btn label="বাতিল" kind="secondary" onPress={onClose} />
            <Btn label="সেভ করুন" icon="check" busy={saving} onPress={save} />
          </Row>
        </Row>
      }
    >
      <Card>
        <Field label="নাম" value={c.name} onChange={(v) => up({ name: v })} max={40} autoCapitalize="sentences" />
        <Row style={{ marginBottom: 12 }}>
          <Thumb uri={displayImageUrl(c.iconImageUrl)} size={64} />
          <Btn
            label={c.iconImageUrl ? 'আইকন বদলান' : 'আইকন ছবি দিন'}
            icon="image"
            small
            kind="secondary"
            onPress={async () => {
              try {
                const url = await pickImageDataUrl({ maxChars: ICON_MAX, maxSide: 256, png: true });
                if (url) up({ iconImageUrl: url });
              } catch (e) {
                ui.toast(errText(e), 'error');
              }
            }}
          />
          {c.iconImageUrl ? <Btn label="সরান" small kind="ghost" onPress={() => up({ iconImageUrl: '' })} /> : null}
        </Row>
        <T size={13} weight="semibold" style={{ marginBottom: 6 }}>অ্যাপের আইকন {c.iconImageUrl ? '(ছবি দেওয়া আছে, তাই ছবিটাই দেখাবে)' : ''}</T>
        <Row wrap gap={6} style={{ marginBottom: 12 }}>
          {CATEGORY_ICONS.map((x) => {
            const on = (c.iconKey || inferIconKey(c.name)) === x.key;
            return (
              <Btn key={x.key} label={`${x.emoji} ${x.label}`} small kind={on ? 'primary' : 'secondary'} onPress={() => up({ iconKey: x.key })} />
            );
          })}
        </Row>
        <Toggle label="অ্যাপে দেখাবে" hint="বন্ধ করলে ক্যাটাগরি বারে লুকানো থাকবে, রেসিপি মুছবে না।" value={c.isActive} onChange={(v) => up({ isActive: v })} />
        <NumField label="সাজানোর ক্রম (ছোট সংখ্যা আগে)" value={c.orderIndex} onChange={(n) => up({ orderIndex: n })} max={10000} />
      </Card>
    </Sheet>
  );
}

/** Asks, then deletes the category and tells open apps. Recipes keep their category name. Returns true when deleted. */
async function confirmRemove(ui: ReturnType<typeof useUi>, cat: Category): Promise<boolean> {
  const n = await countRecipesInCategory(cat.name);
  const ok = await ui.confirm({
    title: `"${cat.name}" মুছে ফেলবেন?`,
    message:
      n > 0
        ? `এই ক্যাটাগরিতে ${toBn(n)}টি রেসিপি আছে। ক্যাটাগরি মুছলে রেসিপিগুলো মুছবে না, শুধু এই ক্যাটাগরিটা অ্যাপের ক্যাটাগরি বার থেকে সরে যাবে। চাইলে না মুছে "অ্যাপে দেখাবে" বন্ধ করে লুকিয়ে রাখতে পারেন।`
        : 'এই ক্যাটাগরিতে কোনো রেসিপি নেই। অ্যাপ থেকে সরে যাবে।',
    ok: 'মুছে ফেলুন',
    danger: true,
  });
  if (!ok) return false;
  await deleteCategory(cat.id);
  void signalApp({ catalog: true });
  ui.toast('ক্যাটাগরি মুছে ফেলা হয়েছে, অ্যাপ খোলা থাকলে কয়েক সেকেন্ডে সরে যাবে');
  return true;
}
