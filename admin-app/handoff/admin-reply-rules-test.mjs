// Checks the comment-reply and contact-message rules on the Firestore emulator.
// RULES=<path to firestore.rules> PATCHED=1|0 node admin-reply-rules-test.mjs  (emulator on 127.0.0.1:8085)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, orderBy, limit, where, serverTimestamp } from 'firebase/firestore';
const patched = process.env.PATCHED === '1';
const env = await initializeTestEnvironment({ projectId: 'demo-rs', firestore: { rules: readFileSync(process.env.RULES, 'utf8'), host: '127.0.0.1', port: 8085 } });
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await setDoc(doc(db, 'recipes/r1/comments/c1'), { authorUid: 'bob', authorName: 'Bob', text: 'hello', createdAt: new Date() });
  await setDoc(doc(db, 'contactMessages/m1'), { name: 'পরীক্ষা', email: 'test@example.com', subject: 'পরীক্ষা', message: 'পরীক্ষার বার্তা', status: 'unread', createdAt: new Date() });
  await setDoc(doc(db, 'contactMessages/m2'), { name: 'Amy', email: 'amy@x.com', subject: 'Hi', message: 'hello there', status: 'unread', createdAt: new Date() });
});
const admin = env.authenticatedContext('adm', { email: 'rannashikhun@gmail.com', email_verified: true }).firestore();
const amy = env.authenticatedContext('amy', { email: 'amy@x.com', email_verified: true }).firestore();
let n = 0, ok = 0;
const t = async (name, p) => { n++; try { await p; ok++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); } };
const reply = (uid, extra = {}) => ({ authorUid: uid, authorName: 'রান্না শিখুন (অ্যাডমিন)', text: 'ধন্যবাদ!', parentCommentId: 'c1', replyToUid: 'bob', replyToName: 'Bob', createdAt: serverTimestamp(), ...extra });
// Works today, without the patch: the admin app's fallback.
await t('admin reply without byAdmin', assertSucceeds(setDoc(doc(admin, 'recipes/r1/comments/a1'), reply('adm'))));
await t('admin reply with Google profile picture', assertSucceeds(setDoc(doc(admin, 'recipes/r1/comments/a7'), reply('adm', { authorPhotoUrl: 'https://lh3.googleusercontent.com/a/x=s96-c' }))));
await t('admin reply with small saved picture', assertSucceeds(setDoc(doc(admin, 'recipes/r1/comments/a8'), reply('adm', { authorPhotoUrl: 'data:image/jpeg;base64,' + 'A'.repeat(100000) }))));
if (patched) {
  await t('admin reply with byAdmin', assertSucceeds(setDoc(doc(admin, 'recipes/r1/comments/a2'), reply('adm', { byAdmin: true }))));
  await t('user cannot set byAdmin', assertFails(setDoc(doc(amy, 'recipes/r1/comments/a3'), reply('amy', { byAdmin: true }))));
  await t('byAdmin must be true', assertFails(setDoc(doc(admin, 'recipes/r1/comments/a4'), reply('adm', { byAdmin: false }))));
} else {
  await t('byAdmin refused before the patch', assertFails(setDoc(doc(admin, 'recipes/r1/comments/a2'), reply('adm', { byAdmin: true }))));
}
await t('user reply still works', assertSucceeds(setDoc(doc(amy, 'recipes/r1/comments/a5'), reply('amy', { authorName: 'Amy' }))));
await t('reply as someone else refused', assertFails(setDoc(doc(amy, 'recipes/r1/comments/a6'), reply('adm'))));
await t('admin sends reply notice', assertSucceeds(setDoc(doc(admin, 'users/bob/notifications/ntf_1_a'), { type: 'comment_reply', title: 'আপনার মন্তব্যে নতুন রিপ্লাই এসেছে', message: 'রান্না শিখুন উত্তর দিয়েছে', recipeId: 'r1', senderUid: 'adm', senderName: 'রান্না শিখুন (অ্যাডমিন)', isRead: false, createdAt: serverTimestamp() })));
// Contact messages, as the admin app reads and changes them.
await t('admin lists messages', assertSucceeds(getDocs(query(collection(admin, 'contactMessages'), orderBy('createdAt', 'desc'), limit(200)))));
await t('admin counts unread', assertSucceeds(getDocs(query(collection(admin, 'contactMessages'), where('status', '==', 'unread')))));
await t('admin marks read', assertSucceeds(updateDoc(doc(admin, 'contactMessages/m1'), { status: 'read' })));
await t('admin marks unread', assertSucceeds(updateDoc(doc(admin, 'contactMessages/m1'), { status: 'unread' })));
await t('admin cannot edit text', assertFails(updateDoc(doc(admin, 'contactMessages/m1'), { message: 'changed text' })));
await t('user cannot list messages', assertFails(getDocs(collection(amy, 'contactMessages'))));
await t('admin deletes message', assertSucceeds(deleteDoc(doc(admin, 'contactMessages/m2'))));
console.log(`${ok}/${n} passed`);
await env.cleanup();
process.exit(ok === n ? 0 : 1);
