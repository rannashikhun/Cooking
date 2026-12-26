// Checks the pushLog rules (handoff/pushlog-rules.rules pasted into the app rules) on the Firestore emulator.
// RULES=<path to patched firestore.rules> node pushlog-rules-test.mjs  (emulator on 127.0.0.1:8085)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { addDoc, collection, doc, getCountFromServer, getDocs, limit, orderBy, query, updateDoc, deleteDoc, setDoc, serverTimestamp, where } from 'firebase/firestore';
const env = await initializeTestEnvironment({ projectId: 'demo-rs', firestore: { rules: readFileSync(process.env.RULES, 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
const admin = env.authenticatedContext('adm', { email: 'rannashikhun@gmail.com', email_verified: true }).firestore();
const amy = env.authenticatedContext('amy', { email: 'amy@x.com', email_verified: true }).firestore();
let n = 0, ok = 0;
const t = async (name, p) => { n++; try { await p; ok++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); } };
const log = (uid, extra = {}) => ({ kind: 'recipe', source: 'auto', title: 'নতুন রেসিপি: ডিম বিরিয়ানি', body: 'রেসিপিটি এখন অ্যাপে।', recipeId: 'abc', recipeCount: 1, sentAtMs: Date.now(), byUid: uid, by: 'rannashikhun@gmail.com', device: 'pc', sent: 120, failed: 2, removed: 1, ...extra });
await t('admin writes log', assertSucceeds(addDoc(collection(admin, 'pushLog'), log('adm'))));
await t('admin writes manual log without recipeCount', assertSucceeds(addDoc(collection(admin, 'pushLog'), (({ recipeCount, ...r }) => r)(log('adm', { kind: 'notice', source: 'manual', recipeId: '' })))));
await t('admin lists log', assertSucceeds(getDocs(query(collection(admin, 'pushLog'), orderBy('sentAtMs', 'desc'), limit(30)))));
await t('user cannot write', assertFails(addDoc(collection(amy, 'pushLog'), log('amy'))));
await t('user cannot list', assertFails(getDocs(collection(amy, 'pushLog'))));
await t('wrong byUid refused', assertFails(addDoc(collection(admin, 'pushLog'), log('someone'))));
await t('extra field refused', assertFails(addDoc(collection(admin, 'pushLog'), log('adm', { token: 'x' }))));
await t('tip kind ok', assertSucceeds(addDoc(collection(admin, 'pushLog'), log('adm', { kind: 'tip', source: 'manual' }))));
await t('missing counts refused', assertFails(addDoc(collection(admin, 'pushLog'), (({ sent, ...r }) => r)(log('adm')))));
await t('old time refused', assertFails(addDoc(collection(admin, 'pushLog'), log('adm', { sentAtMs: Date.now() - 3600000 }))));
await setDoc(doc(admin, 'pushLog/fixed'), log('adm'));
await t('no update', assertFails(updateDoc(doc(admin, 'pushLog/fixed'), { title: 'x' })));
await t('no delete', assertFails(deleteDoc(doc(admin, 'pushLog/fixed'))));
// pushTokens (the app's rules, section 8b) as the admin app uses them: query switched-on phones, count, delete.
const guest = env.unauthenticatedContext().firestore();
const tok = (id, on) => ({ installId: id, expoToken: `ExponentPushToken[${id}]`, fcmToken: '', platform: 'android', enabled: on, topics: { recipes: on, notices: on, updates: on }, userId: null, appVersion: '1.0.0', versionCode: 1, lastSeen: serverTimestamp(), createdAt: serverTimestamp() });
await t('phone saves its address', assertSucceeds(setDoc(doc(guest, 'pushTokens/aaaaaaaaaaaaaaaa1'), tok('aaaaaaaaaaaaaaaa1', true))));
await setDoc(doc(guest, 'pushTokens/bbbbbbbbbbbbbbbb2'), tok('bbbbbbbbbbbbbbbb2', false));
await t('admin reads switched-on phones', (async () => { const s = await getDocs(query(collection(admin, 'pushTokens'), where('enabled', '==', true))); if (s.size !== 1) throw new Error(`size ${s.size}`); })());
await t('admin counts', (async () => { const c = await getCountFromServer(query(collection(admin, 'pushTokens'), where('enabled', '==', true))); if (c.data().count !== 1) throw new Error('count'); })());
await t('user cannot read phones', assertFails(getDocs(query(collection(amy, 'pushTokens'), where('enabled', '==', true)))));
await t('admin deletes a removed phone', assertSucceeds(deleteDoc(doc(admin, 'pushTokens/aaaaaaaaaaaaaaaa1'))));
console.log(`${ok}/${n} passed`);
await env.cleanup();
