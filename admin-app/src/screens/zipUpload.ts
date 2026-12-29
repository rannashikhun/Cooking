/** "জিপ আপলোড" on the draft pages: pick a zip, read it, keep it as a draft (never published). Admin only. */
import { saveZipDraft, zipDraftSlugs, type ZipInfo } from '../lib/data/draftData';
import { postSlugTaken, saveZipPostDraft, type PostDraft, type PostKind } from '../lib/data/postDraftData';
import type { Category, RecipeBody, RecipeCard } from '../lib/data/recipeData';
import { errText } from '../lib/format';
import { ZipError, canCutFrames, fillFrames, framesText, pickZip, postFromZip, readZip, recipeFromZip } from '../lib/zipDraft';
import type { UiApi } from '../ui/kit';

export type ZipUploadResult =
  | { kind: 'recipe'; id: string; card: RecipeCard; body: RecipeBody; zip: ZipInfo }
  | { kind: PostKind; draft: PostDraft; warnings: string[] };

export const ZIP_KIND_NAME: Record<'recipe' | PostKind, string> = { recipe: 'রেসিপি', tip: 'টিপস', blog: 'ব্লগ' };

/** The whole upload. Shows its own errors; null when nothing was saved. */
export async function zipUploadFlow(ui: UiApi, cats: Category[], onStep: (t: string) => void): Promise<ZipUploadResult | null> {
  try {
    const file = await pickZip();
    if (!file) return null;
    onStep('জিপ খোলা হচ্ছে…');
    const z = readZip(file.bytes);
    if (z.kind === 'recipe') {
      const taken = await zipDraftSlugs().catch(() => new Set<string>());
      const r = await recipeFromZip(z, cats, taken, onStep);
      let { card, body } = r;
      let thumb = r.zip.thumb;
      let frames = r.zip.frames;
      if (frames.length && canCutFrames()) {
        const go = await ui.confirm({
          title: 'ভিডিও থেকে ছবি কাটবেন?',
          message:
            `${framesText(frames)}: এই ছবিগুলো জিপে নেই, ভিডিওর কোন সময়ের ছবি তা লেখা আছে। ` +
            'রেসিপির ভিডিও ফাইলটা (যেমন MP4) বেছে নিন, সফটওয়্যার নিজেই ওই সময়ের পুরো মাপের ছবি কেটে বসাবে।\n\n' +
            'এখন না চাইলে খসড়াটা ছবি ছাড়াই থাকবে, পরে খসড়া খুলে "ভিডিও থেকে ছবি কাটুন" চাপলেও হবে।',
          ok: 'ভিডিও বেছে নিন',
        });
        if (go) {
          try {
            const f = await fillFrames(card, body, frames, onStep);
            if (f) {
              card = f.card;
              body = f.body;
              if (f.thumb !== undefined) thumb = f.thumb;
              frames = f.left;
            }
          } catch (e) {
            ui.toast(`ভিডিও থেকে ছবি কাটা যায়নি: ${errText(e)} খসড়াটা ছবি ছাড়া রাখা হচ্ছে।`, 'error');
          }
        }
      }
      onStep('খসড়া সেভ হচ্ছে…');
      const zip: ZipInfo = { ...r.zip, frames, thumb };
      const id = await saveZipDraft(card, body, zip);
      return { kind: 'recipe', id, card: { ...card, id }, body, zip };
    }
    const kind = z.kind;
    const p = await postFromZip(z, (s) => postSlugTaken(kind, s), onStep);
    onStep('খসড়া সেভ হচ্ছে…');
    await saveZipPostDraft(p.draft, p.warnings);
    return { kind, draft: p.draft, warnings: p.warnings };
  } catch (e) {
    ui.toast(e instanceof ZipError ? `জিপ থেকে খসড়া হয়নি: ${e.message}` : `জিপ থেকে খসড়া হয়নি: ${errText(e)}`, 'error');
    return null;
  } finally {
    onStep('');
  }
}
