/**
 * "Show it in the app now": a tiny signal the phone app listens to while it is open.
 *
 * appConfig/pulse holds one number (catalogVersion = the time of the last change). The phone app keeps a live
 * listener on that one document (1 read when the app opens, 1 per change), and when the number goes up it reads:
 *  - the blog's feed again (free recipes and premium teasers; no Firebase cost), and
 *  - appConfig/main (1 read). If its catalogVersion went up too, the Firebase list (premium recipes, categories,
 *    tips, blog posts) is read again.
 * So a free recipe costs each open phone 2 reads; tips, blog posts and premium recipes also bump catalogVersion.
 *
 * The pulse document lives under appConfig so today's database rules accept it (they check every appConfig
 * document as an app settings document, hence the placeholder appName, colors and homeSections). It is never
 * read as settings: the app reads settings only from appConfig/main.
 *
 * Phones running an app build from before this change don't listen yet and keep their own timers
 * (blog every 30 minutes, appConfig every 15 minutes).
 */
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { fb } from '../firebase';

export const PULSE_DOC = 'pulse';

/**
 * Tells open apps to look again now. catalog=true also makes them read the Firebase list again
 * (use it for premium recipes, tips, blog posts, categories). Never throws: returns false when the
 * database refused it (for example a moderator account, which can't change app settings).
 */
export async function signalApp(opts: { catalog?: boolean } = {}): Promise<boolean> {
  try {
    const { db, paths, auth } = fb();
    const at = Date.now();
    const who = { updatedBy: auth.currentUser?.uid || '', updatedAt: serverTimestamp() };
    // appConfig/main first, so a phone that wakes on the pulse already finds the new catalogVersion there.
    if (opts.catalog) await updateDoc(doc(db, paths.appConfig[0], paths.appConfig[1]), { catalogVersion: at, ...who });
    await setDoc(doc(db, paths.appConfig[0], PULSE_DOC), {
      appName: 'pulse',
      colors: {},
      homeSections: [],
      catalogVersion: at,
      ...who,
    });
    return true;
  } catch {
    return false;
  }
}

/** What to tell the person after a change, depending on whether the signal went out. */
export const appNote = (sent: boolean) =>
  sent ? 'অ্যাপ খোলা থাকলে কয়েক সেকেন্ডের মধ্যে দেখাবে।' : 'অ্যাপে আসতে কিছুক্ষণ (৩০ মিনিট পর্যন্ত) লাগতে পারে।';
