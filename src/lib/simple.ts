import type { Db, Sale, Worker } from "./types";
import { ymd } from "./workers";

/**
 * Simple entry mode: one entry per customer visit (amount, Cash or JazzCash, worker, optional tip).
 * The worker gets COMMISSION_PCT of the amount plus the whole tip; money they take early (advances) is cut
 * when the shop pays them. The full modules (POS, stock, marketing…) stay in the code, hidden from the menu.
 */
export const SIMPLE_MODE = true;
export const COMMISSION_PCT = 35;

export const commissionFor = (amount: number) => Math.round((amount * COMMISSION_PCT) / 100);
/**
 * Entries were saved at 33% by mistake until 2027-01-01. Moves them all to COMMISSION_PCT, paid out or not, and then
 * the payouts made from them (the shop really handed over 35%). Only shares that are exactly the old 33% change, so running
 * it again does nothing, and entries from a phone still on the old version are corrected when they arrive.
 */
export function fixOldShares(db: Db): Db {
  let changed = false;
  const sales = db.sales.map((s) => {
    let touched = false;
    const items = s.items.map((i) => {
      const amount = i.price * i.qty, share = commissionFor(amount);
      if (i.serviceId || i.productId || !i.workerId
        || i.commission !== Math.round((amount * 33) / 100) || i.commission === share) return i;
      touched = true; return { ...i, commission: share };
    });
    if (!touched) return s;
    changed = true; return { ...s, items };
  });
  return fixOldPayouts(changed ? { ...db, sales } : db);
}
/** Phones still on the old version may pay at 33% for a few days; payouts after this are never touched. */
const OLD_PAYOUTS_UNTIL = "2027-01-08T00:00:00.000Z";
/**
 * Raises a payout made from 33% shares to the 35% total of the same entries (those since the worker's payout before
 * it). A payout that doesn't fit between its entries' 33% and 35% totals has another reason to differ: it stays.
 */
function fixOldPayouts(db: Db): Db {
  let changed = false;
  const payouts = db.payouts.map((p) => {
    if (p.paidAt >= OLD_PAYOUTS_UNTIL || p.fixed) return p;
    const since = db.payouts.reduce((a, x) => (x.workerId === p.workerId && x.paidAt < p.paidAt && x.paidAt > a ? x.paidAt : a), "");
    let low = 0, full = 0;
    for (const s of db.sales) {
      if (s.createdAt <= since || s.createdAt > p.paidAt) continue;
      const { commission, tip } = workerPart(s, p.workerId);
      const old = s.items.filter((i) => i.workerId === p.workerId)
        .reduce((a, i) => a + (i.serviceId || i.productId ? i.commission : Math.min(i.commission, Math.round((i.price * i.qty * 33) / 100))), 0);
      low += old + tip; full += commission + tip;
    }
    if (p.commission < low || p.commission >= full) return p;
    changed = true; return { ...p, commission: full, net: p.net + full - p.commission };
  });
  return changed ? { ...db, payouts } : db;
}
export const saleWorkerId = (s: Sale) => s.items[0]?.workerId;
/** Every worker who worked on this customer (one entry can have several). */
export const saleWorkerIds = (s: Sale) => [...new Set(s.items.map((i) => i.workerId).filter(Boolean))];
/** One worker's part of an entry: work amount, share and tip. Old entries kept one tip on the sale: it goes to the first worker. */
export function workerPart(s: Sale, wid: string) {
  const mine = s.items.filter((i) => i.workerId === wid);
  const perItemTips = s.items.some((i) => i.tip !== undefined);
  const tip = perItemTips ? mine.reduce((a, i) => a + (i.tip ?? 0), 0) : saleWorkerId(s) === wid ? s.tip ?? 0 : 0;
  return { work: mine.reduce((a, i) => a + i.price * i.qty, 0), commission: mine.reduce((a, i) => a + i.commission, 0), tip };
}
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
  // Money the owner took for themselves leaves the drawer / JazzCash, but is not a shop expense.
  const ownerTotal = expenses.filter((e) => e.category === "owner_took").reduce((a, e) => a + e.amount, 0);
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0) - ownerTotal;
  const advanceTotal = advances.reduce((a, x) => a + x.amount, 0);
  const payoutTotal = payouts.reduce((a, p) => a + p.net, 0);
  const moneyIn = cash + jazzcash + other + tips;
  // Where the money is now: the cash drawer vs JazzCash / bank. Tips go where the customer paid; money
  // going out (expense, money a worker takes, paying a worker) leaves from where the owner said (old entries: cash).
  const isCash = (m?: string) => !m || m === "cash" || m === "card";
  const sum = <X,>(xs: X[], f: (x: X) => number) => xs.reduce((a, x) => a + f(x), 0);
  const cashOut = sum(expenses.filter((e) => isCash(e.method)), (e) => e.amount) + sum(advances.filter((a) => isCash(a.method)), (a) => a.amount) + sum(payouts.filter((p) => isCash(p.method)), (p) => p.net);
  const accountOut = sum(expenses.filter((e) => !isCash(e.method)), (e) => e.amount) + sum(advances.filter((a) => !isCash(a.method)), (a) => a.amount) + sum(payouts.filter((p) => !isCash(p.method)), (p) => p.net);
  // The drawer starts with the morning cash of the first day (week/month: the first day's opening).
  const opening = (db.openings ?? []).find((o) => o.date === from);
  const cashInHand = (opening?.amount ?? 0) + cash + cashTips - cashOut;
  const inAccount = jazzcash + other + (tips - cashTips) - accountOut;
  const moneyOut = expenseTotal + advanceTotal + payoutTotal;
  return {
    cash, jazzcash, other, tips, customers, cashInHand, inAccount, opening, moneyIn, moneyOut, net: moneyIn - moneyOut,
    expenseTotal, ownerTotal, advanceTotal, payoutTotal, expenses, advances, payouts,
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
    if (!s.items.some((i) => i.workerId === w.id)) continue;
    const part = workerPart(s, w.id), c = part.commission, tip = part.tip;
    if (s.createdAt > since) { customers++; work += s.items.length > 1 ? part.work : received(s); commission += c; tips += tip; }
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

/** One line of the ledger: money in or out, and whether it moved the cash drawer or JazzCash / bank. */
export interface LedgerLine {
  id: string; at: string; kind: "entry" | "expense" | "owner" | "advance" | "payout";
  /** Customer name, expense type…; workerIds are named by the page. */
  title: string; workerIds: string[]; note?: string; method: string; cash: boolean; amountIn: number; amountOut: number;
}

const inCash = (m?: string) => !m || m === "cash" || m === "card";

/** Every money movement, oldest first. */
export function ledgerLines(db: Db): LedgerLine[] {
  const out: LedgerLine[] = [];
  for (const s of db.sales) {
    const c = db.customers.find((x) => x.id === s.customerId);
    s.payments.forEach((p, i) => {
      if (p.verification === "rejected") return;
      // The tip is paid together with the bill, the same way.
      const amount = p.amount + (i === 0 ? s.tip ?? 0 : 0);
      out.push({ id: `${s.id}-${i}`, at: p.at ?? s.createdAt, kind: "entry", title: c?.name ?? "", workerIds: saleWorkerIds(s), note: s.tip && i === 0 ? `tip:${s.tip}` : undefined, method: p.method, cash: inCash(p.method), amountIn: amount, amountOut: 0 });
    });
  }
  for (const e of db.expenses) out.push({ id: e.id, at: e.date, kind: e.category === "owner_took" ? "owner" : "expense", title: e.category, workerIds: [], note: e.note, method: e.method, cash: inCash(e.method), amountIn: 0, amountOut: e.amount });
  for (const a of db.advances) out.push({ id: a.id, at: `${a.date}T12:00:00`, kind: "advance", title: "", workerIds: [a.workerId], note: a.note, method: a.method ?? "cash", cash: inCash(a.method), amountIn: 0, amountOut: a.amount });
  for (const p of db.payouts) out.push({ id: p.id, at: p.paidAt, kind: "payout", title: "", workerIds: [p.workerId], method: p.method, cash: inCash(p.method), amountIn: 0, amountOut: p.net });
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * The ledger for the days [from, to]: opening balances, every line with running cash and JazzCash balances, closing.
 * Cash starts from the last morning count on or before `from` (lines from that day up to `from` are carried in);
 * JazzCash / bank carries over from all earlier days.
 */
export function ledger(db: Db, from: string, to: string) {
  const all = ledgerLines(db);
  const day = (l: LedgerLine) => ymd(new Date(l.at));
  const count = [...(db.openings ?? [])].filter((o) => o.date <= from).sort((a, b) => b.date.localeCompare(a.date))[0];
  let cash = (count?.amount ?? 0) + all.filter((l) => l.cash && day(l) < from && (!count || day(l) >= count.date)).reduce((a, l) => a + l.amountIn - l.amountOut, 0);
  let account = all.filter((l) => !l.cash && day(l) < from).reduce((a, l) => a + l.amountIn - l.amountOut, 0);
  const openCash = cash, openAccount = account;
  const rows = all.filter((l) => { const d = day(l); return d >= from && d <= to; }).map((l) => {
    if (l.cash) cash += l.amountIn - l.amountOut; else account += l.amountIn - l.amountOut;
    return { ...l, cashBalance: cash, accountBalance: account };
  });
  const totalIn = rows.reduce((a, r) => a + r.amountIn, 0), totalOut = rows.reduce((a, r) => a + r.amountOut, 0);
  return { openCash, openAccount, openCounted: count?.date === from, rows, totalIn, totalOut, closeCash: cash, closeAccount: account };
}
