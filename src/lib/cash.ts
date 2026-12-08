import type { Db, PaymentMethod } from "./types";
import { ymd } from "./workers";

/** Cash movements for a calendar day (local time). */
export function cashForDay(db: Db, day: string) {
  let sales = 0, recoveries = 0, expenses = 0, payouts = 0, advances = 0;
  for (const s of db.sales) for (const p of s.payments) {
    if (p.method !== "cash") continue;
    const at = p.at ?? s.createdAt;
    if (ymd(new Date(at)) !== day) continue;
    if (ymd(new Date(s.createdAt)) === day) sales += p.amount; else recoveries += p.amount;
  }
  for (const e of db.expenses) if (e.method === "cash" && ymd(new Date(e.date)) === day) expenses += e.amount;
  for (const p of db.payouts) if (p.method === "cash" && ymd(new Date(p.paidAt)) === day) payouts += p.net;
  for (const a of db.advances) if (a.date === day) advances += a.amount;
  return { sales, recoveries, expenses, payouts, advances, net: sales + recoveries - expenses - payouts - advances };
}

export const NOTES = [5000, 1000, 500, 100, 50, 20, 10] as const;

/** Cash the drawer started the day with: today's saved opening, else last closing's counted cash, else Rs 5,000. */
export function openingFor(db: Db, day: string) {
  const own = db.cashClosings.find((c) => c.date === day);
  if (own) return own.opening;
  const prev = db.cashClosings.filter((c) => c.date < day).sort((a, b) => b.date.localeCompare(a.date))[0];
  return prev?.counted ?? 5000;
}

/**
 * The owner's daily answer: money in (by method, incl. udhaar recovered today), money out, and what the
 * cash drawer should hold right now. Same rules as the Day Close panel, so the two always agree.
 */
export function todaySummary(db: Db, now: Date) {
  const day = ymd(now);
  const byMethod: Record<PaymentMethod, number> = { cash: 0, jazzcash: 0, easypaisa: 0, bank: 0, card: 0 };
  let sales = 0, udhaarGiven = 0, customers = 0;
  for (const s of db.sales) {
    if (ymd(new Date(s.createdAt)) === day) { sales += s.total; udhaarGiven += s.total - s.paid; customers++; }
    for (const p of s.payments) if (ymd(new Date(p.at ?? s.createdAt)) === day) byMethod[p.method] += p.amount;
  }
  const todaysExpenses = db.expenses.filter((e) => ymd(new Date(e.date)) === day);
  const flow = cashForDay(db, day);
  const opening = openingFor(db, day);
  return {
    day, sales, customers, udhaarGiven, byMethod,
    received: Object.values(byMethod).reduce((a, b) => a + b, 0),
    expenses: todaysExpenses.reduce((a, e) => a + e.amount, 0),
    expenseCount: todaysExpenses.length,
    opening, flow, drawer: opening + flow.net,
    closed: db.cashClosings.find((c) => c.date === day),
    /** Done today but never charged at the POS: income that would otherwise be lost. */
    unbilled: db.bookings.filter((b) => b.status === "completed" && !b.saleId && ymd(new Date(b.start)) === day),
  };
}
