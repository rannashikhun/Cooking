// Income and expenses for the admin app.
//
// Income comes from the site's own payment records: every subscriptionOrders
// document an admin approved (status "active") with an amount above 0.
// The order's createdAt (when the member sent the payment) is used as its date.
//
// Expenses are the admin's own notes, kept in Firestore under
//   adminExpenses/{expenseId}
//   { amount: number (taka), date: 'YYYY-MM-DD', note: string,
//     createdByUid: string, createdAt: timestamp, updatedAt: timestamp }
// Only admins can read or write them (see firestore.rules).
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../../src/firebase';
import type { SubscriptionOrder } from '../../src/types';

export interface IncomeEntry {
  id: string;
  amount: number;
  dateMs: number;
  userName: string;
  planName: string;
  paymentMethod: string;
}

export interface ExpenseEntry {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export const EXPENSE_NOTE_MAX = 300;
export const EXPENSE_AMOUNT_MAX = 100000000;

function orderDateMs(order: { id: string; createdAt?: unknown }): number {
  const ts = order.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts && typeof ts.seconds === 'number') return ts.seconds * 1000;
  const fromId = Number(order.id.split('_')[1]);
  return Number.isFinite(fromId) && fromId > 0 ? fromId : 0;
}

/** Approved, paid orders turned into income entries, newest first. */
export function incomeFromOrders(orders: SubscriptionOrder[]): IncomeEntry[] {
  return orders
    .filter((o) => o.status === 'active' && typeof o.amount === 'number' && o.amount > 0)
    .map((o) => ({
      id: o.id,
      amount: o.amount,
      dateMs: orderDateMs(o),
      userName: o.userName || o.userEmail || 'সদস্য',
      planName: o.planName || o.planTier,
      paymentMethod: o.paymentMethod,
    }))
    .sort((a, b) => b.dateMs - a.dateMs);
}

/** 'YYYY-MM' for a time, in the computer's own time zone. */
export function monthKeyOfMs(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function currentMonthKey(): string {
  return todayIso().slice(0, 7);
}

export function sum(list: { amount: number }[]): number {
  return list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
}

/** Taka with Bangla digits and thousands commas, like ৳১২,৫০০ */
export function formatTaka(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  const text = rounded.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `৳${text.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])}`;
}

export function subscribeExpenses(
  onData: (list: ExpenseEntry[]) => void,
  onError: (code: string) => void
): () => void {
  return onSnapshot(
    collection(db, 'adminExpenses'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const v = d.data() as Partial<ExpenseEntry>;
        return {
          id: d.id,
          amount: Number(v.amount) || 0,
          date: typeof v.date === 'string' ? v.date : '',
          note: typeof v.note === 'string' ? v.note : '',
        };
      });
      list.sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
      onData(list);
    },
    (err) => onError((err as { code?: string }).code || 'unknown')
  );
}

export interface ExpenseInput {
  amount: number;
  date: string;
  note: string;
}

export async function addExpense(input: ExpenseInput): Promise<void> {
  const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'adminExpenses', id), {
    amount: input.amount,
    date: input.date,
    note: input.note,
    createdByUid: auth.currentUser?.uid || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  await updateDoc(doc(db, 'adminExpenses', id), {
    amount: input.amount,
    date: input.date,
    note: input.note,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteExpense(id: string): Promise<void> {
  await deleteDoc(doc(db, 'adminExpenses', id));
}
