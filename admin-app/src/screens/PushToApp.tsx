/** "অ্যাপে এখনই পাঠান": shows changed categories and premium recipes in the app soon, with what it costs. */
import { useEffect, useState } from 'react';
import { catalogReadsPerPhone, pushCatalogToApp, readAppConfig } from '../lib/data/appConfigData';
import { dhakaDayStr, readDays } from '../lib/data/statsData';
import { bnDate, bnNum, errText, toBn } from '../lib/format';
import { Btn, Card, Muted, Row, T, useUi } from '../ui/kit';

export function PushToAppCard({ what = 'ক্যাটাগরি আর প্রিমিয়াম রেসিপির তালিকা' }: { what?: string }) {
  const ui = useUi();
  const [last, setLast] = useState<number | null>(null);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    readAppConfig()
      .then((c) => {
        setLast(c.catalogVersion || null);
        setDays(c.catalogRefreshDays);
      })
      .catch(() => undefined);
  }, []);

  const push = async () => {
    setBusy(true);
    try {
      const perPhone = await catalogReadsPerPhone();
      const week = await readDays(dhakaDayStr(6), dhakaDayStr(0)).catch(() => []);
      const phones = week.length ? Math.round(week.reduce((a, d) => a + d.users, 0) / week.length) : 0;
      const total = perPhone * phones;
      const ok = await ui.confirm({
        title: 'অ্যাপে এখনই পাঠাবেন?',
        message:
          `যাদের অ্যাপ খোলা আছে, তারা কয়েক সেকেন্ডে, বাকিরা পরের বার অ্যাপ খুললে নতুন ${what} পাবে। ` +
          `প্রতি ফোনে প্রায় ${bnNum(perPhone)}টি পড়া খরচ হয়` +
          (phones ? `; দিনে গড়ে ${bnNum(phones)}টি ফোন অ্যাপ খোলে, তাই মোট প্রায় ${bnNum(total)}টি পড়া (দিনের ফ্রি সীমা ৫০,০০০)।` : '।') +
          ' দিনে একবারের বেশি না চাপাই ভালো।',
        ok: 'হ্যাঁ, পাঠান',
      });
      if (!ok) return;
      setLast(await pushCatalogToApp());
      ui.toast('পাঠানো হয়েছে। খোলা অ্যাপে কয়েক সেকেন্ডে, বাকিগুলোতে পরের বার খুললে নতুন তালিকা আসবে।');
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      ui.toast(
        code.includes('permission-denied')
          ? 'ডাটাবেসের নিয়ম এখনো এটা নিচ্ছে না। Firebase-এ নতুন নিয়ম (রুলস) পাবলিশ হলে কাজ করবে।'
          : errText(e),
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ marginBottom: 14 }}>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <T size={14} weight="semibold" style={{ flex: 1, minWidth: 220 }}>
          এখানে বদল করলে অ্যাপে আসে {toBn(days)} দিনে একবার, অথবা আপনি পাঠালে এখনই।
        </T>
        <Btn small icon="send" label="অ্যাপে এখনই পাঠান" busy={busy} onPress={push} />
      </Row>
      <Muted size={12} style={{ marginTop: 4 }}>
        {last ? `শেষ পাঠানো হয়েছে ${bnDate(last, true)}। ` : ''}ফ্রি রেসিপি অ্যাপে Blogger থেকে যায়, সেগুলোর বদল দেখাতে রেসিপির "Blogger-এ পোস্ট" ব্যবহার করুন।
      </Muted>
    </Card>
  );
}
