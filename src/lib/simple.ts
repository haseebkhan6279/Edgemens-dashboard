import type { Db, Sale, Worker } from "./types";
import { ymd } from "./workers";

/**
 * Simple entry mode: one entry per customer visit (amount, Cash or JazzCash, worker, optional tip).
 * The worker gets COMMISSION_PCT of the amount plus the whole tip; money they take early (advances) is cut
 * when the shop pays them. The full modules (POS, stock, marketing…) stay in the code, hidden from the menu.
 */
export const SIMPLE_MODE = true;
export const COMMISSION_PCT = 33;

export const commissionFor = (amount: number) => Math.round((amount * COMMISSION_PCT) / 100);
export const saleWorkerId = (s: Sale) => s.items[0]?.workerId;
const received = (s: Sale) => s.payments.filter((p) => p.verification !== "rejected").reduce((a, p) => a + p.amount, 0);

/** Money in and out for the days [from, to] (yyyy-mm-dd, both included). Tips count as money in (the customer paid them). */
export function periodSummary(db: Db, from: string, to: string) {
  const inside = (d: string) => d >= from && d <= to;
  let cash = 0, jazzcash = 0, other = 0, tips = 0, cashTips = 0, customers = 0;
  const entries: Sale[] = [];
  for (const s of db.sales) {
    if (inside(ymd(new Date(s.createdAt)))) { customers++; entries.push(s); tips += s.tip ?? 0; if (s.payments[0]?.method !== "jazzcash" && s.payments[0]?.method !== "easypaisa" && s.payments[0]?.method !== "bank") cashTips += s.tip ?? 0; }
    for (const p of s.payments) {
      if (p.verification === "rejected" || !inside(ymd(new Date(p.at ?? s.createdAt)))) continue;
      if (p.method === "cash") cash += p.amount; else if (p.method === "jazzcash") jazzcash += p.amount; else other += p.amount;
    }
  }
  const expenses = db.expenses.filter((e) => inside(ymd(new Date(e.date))));
  const advances = db.advances.filter((a) => inside(a.date));
  const payouts = db.payouts.filter((p) => inside(ymd(new Date(p.paidAt))));
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0);
  const advanceTotal = advances.reduce((a, x) => a + x.amount, 0);
  const payoutTotal = payouts.reduce((a, p) => a + p.net, 0);
  const moneyIn = cash + jazzcash + other + tips;
  // Where the money is now: the cash drawer vs JazzCash / bank. Tips go where the customer paid; money
  // a worker takes is handed over in cash.
  const isCash = (m: string) => m === "cash" || m === "card";
  const cashOut = expenses.filter((e) => isCash(e.method)).reduce((a, e) => a + e.amount, 0) + advanceTotal + payouts.filter((p) => isCash(p.method)).reduce((a, p) => a + p.net, 0);
  const accountOut = expenses.filter((e) => !isCash(e.method)).reduce((a, e) => a + e.amount, 0) + payouts.filter((p) => !isCash(p.method)).reduce((a, p) => a + p.net, 0);
  // The drawer starts with the morning cash of the first day (week/month: the first day's opening).
  const opening = (db.openings ?? []).find((o) => o.date === from);
  const cashInHand = (opening?.amount ?? 0) + cash + cashTips - cashOut;
  const inAccount = jazzcash + other + (tips - cashTips) - accountOut;
  const moneyOut = expenseTotal + advanceTotal + payoutTotal;
  return {
    cash, jazzcash, other, tips, customers, cashInHand, inAccount, opening, moneyIn, moneyOut, net: moneyIn - moneyOut,
    expenseTotal, advanceTotal, payoutTotal, expenses, advances, payouts,
    entries: entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export const daySummary = (db: Db, day: string) => periodSummary(db, day, day);

/** Monday-to-Sunday week and calendar month around a day (yyyy-mm-dd). */
export function periodBounds(day: string, period: "day" | "week" | "month") {
  if (period === "day") return { from: day, to: day };
  const [y, m, d] = day.split("-").map(Number);
  if (period === "month") return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) };
  const date = new Date(y, m - 1, d), back = (date.getDay() + 6) % 7;
  return { from: ymd(new Date(y, m - 1, d - back)), to: ymd(new Date(y, m - 1, d - back + 6)) };
}

export interface WorkerBalance {
  worker: Worker;
  /** Since the last payment to this worker. */
  customers: number; work: number; commission: number; tips: number; advances: number; toPay: number;
  advanceIds: string[]; lastPaidAt?: string;
  /** Today only. */
  todayCustomers: number; todayEarned: number; presentToday: boolean;
  /** This month. */
  daysPresent: number;
}

/** What the shop owes each worker right now: commission + tips since the last payout, minus money they already took. */
export function workerBalance(db: Db, w: Worker, now: Date): WorkerBalance {
  const last = db.payouts.filter((p) => p.workerId === w.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
  const since = last?.paidAt ?? "";
  const today = ymd(now), month = today.slice(0, 7);
  let customers = 0, work = 0, commission = 0, tips = 0, todayCustomers = 0, todayEarned = 0;
  for (const s of db.sales) {
    if (saleWorkerId(s) !== w.id) continue;
    const c = s.items.reduce((a, i) => a + (i.workerId === w.id ? i.commission : 0), 0), tip = s.tip ?? 0;
    if (s.createdAt > since) { customers++; work += received(s); commission += c; tips += tip; }
    if (ymd(new Date(s.createdAt)) === today) { todayCustomers++; todayEarned += c + tip; }
  }
  const open = db.advances.filter((a) => a.workerId === w.id && !a.payoutId);
  const advances = open.reduce((a, x) => a + x.amount, 0);
  const att = db.attendance.filter((a) => a.workerId === w.id && a.checkIn);
  return {
    worker: w, customers, work, commission: Math.round(commission), tips, advances,
    toPay: Math.round(commission + tips - advances), advanceIds: open.map((a) => a.id), lastPaidAt: last?.paidAt,
    todayCustomers, todayEarned: Math.round(todayEarned),
    presentToday: att.some((a) => a.date === today),
    daysPresent: att.filter((a) => a.date.startsWith(month)).length,
  };
}
