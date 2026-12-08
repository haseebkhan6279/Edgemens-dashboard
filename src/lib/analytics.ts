import { pktParts } from "./tz";
import type { Db, PaymentMethod, Sale } from "./types";
import { PAYMENT_METHODS } from "./types";

export type RangeKey = "today" | "week" | "month" | "custom";
export interface Range { from: Date; to: Date }

const DAY = 86400000;

export function rangeFor(key: RangeKey, now: Date, custom?: Range): Range {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (key === "today") return { from: start, to: now };
  if (key === "week") return { from: new Date(start.getTime() - 6 * DAY), to: now };
  if (key === "month") return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  return custom ?? { from: start, to: now };
}

const inRange = (iso: string, r: Range) => { const t = new Date(iso).getTime(); return t >= r.from.getTime() && t <= r.to.getTime(); };
const commissionOf = (s: Sale) => s.items.reduce((a, i) => a + i.commission, 0);

/**
 * The one profit formula used everywhere (cards, charts, reports):
 * Net profit = Revenue − Expenses − Worker commission.
 */
export function profitOf(revenue: number, expenses: number, commission: number) { return revenue - expenses - commission; }

/** Money summary for any date range. Pending udhaar is always the all-time balance. */
export function computeKpis(db: Db, range: Range) {
  const sales = db.sales.filter((s) => inRange(s.createdAt, range));
  const revenue = sales.reduce((a, s) => a + s.total, 0);
  const expenses = db.expenses.filter((e) => inRange(e.date, range)).reduce((a, e) => a + e.amount, 0);
  const commission = sales.reduce((a, s) => a + commissionOf(s), 0);
  return {
    revenue, customers: sales.length, expenses, commission,
    netProfit: profitOf(revenue, expenses, commission),
    pendingUdhaar: db.sales.reduce((a, s) => a + (s.total - s.paid), 0),
    udhaarCustomers: new Set(db.sales.filter((s) => s.total > s.paid && s.customerId).map((s) => s.customerId)).size,
  };
}

export function monthlyPnl(db: Db, now: Date) {
  // expense = shop expenses + commission ("costs"), so profit matches the Net Profit card exactly.
  const months: { key: string; label: string; revenue: number; expense: number; profit: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    const p = pktParts(d);
    months.push({ key: p.monthKey, label: d.toLocaleString("en-GB", { month: "short" }), revenue: 0, expense: 0, profit: 0 });
  }
  const idx = new Map(months.map((m, i) => [m.key, i]));
  for (const s of db.sales) {
    const i = idx.get(pktParts(new Date(s.createdAt)).monthKey);
    if (i !== undefined) { months[i].revenue += s.total; months[i].expense += commissionOf(s); }
  }
  for (const e of db.expenses) {
    const i = idx.get(pktParts(new Date(e.date)).monthKey);
    if (i !== undefined) months[i].expense += e.amount;
  }
  months.forEach((m) => (m.profit = m.revenue - m.expense));
  return months;
}

export function salesIn(db: Db, r: Range) { return db.sales.filter((s) => inRange(s.createdAt, r)); }

export function dailyRevenue(sales: Sale[], r: Range) {
  const map = new Map<string, number>();
  for (let t = r.from.getTime(); t <= r.to.getTime(); t += DAY) map.set(pktParts(new Date(t)).key, 0);
  for (const s of sales) { const k = pktParts(new Date(s.createdAt)).key; if (map.has(k)) map.set(k, map.get(k)! + s.total); }
  return [...map.entries()].map(([k, v]) => ({ day: k, value: v }));
}

export type SplitKey = PaymentMethod | "udhaar";
/** How the range's revenue was paid. The "udhaar" slice is what is still unpaid, so the slices add up to revenue. */
export function methodSplit(sales: Sale[]) {
  const m = Object.fromEntries([...PAYMENT_METHODS, "udhaar"].map((p) => [p, 0])) as Record<SplitKey, number>;
  for (const s of sales) {
    let paid = 0;
    for (const p of s.payments) { m[p.method] += p.amount; paid += p.amount; }
    m.udhaar += Math.max(0, s.total - paid);
  }
  return m;
}

export function topServices(db: Db, sales: Sale[], n = 6) {
  const m = new Map<string, { count: number; revenue: number }>();
  for (const s of sales) for (const i of s.items) if (i.serviceId) {
    const v = m.get(i.serviceId) ?? { count: 0, revenue: 0 }; v.count += i.qty; v.revenue += i.price * i.qty; m.set(i.serviceId, v);
  }
  return [...m.entries()].map(([id, v]) => ({ service: db.services.find((s) => s.id === id)!, ...v }))
    .sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

export function workerPerformance(db: Db, sales: Sale[]) {
  return db.workers.map((w) => {
    let revenue = 0, commission = 0; const served = new Set<string>();
    for (const s of sales) {
      // Worker revenue is after the sale's discount, so worker totals reconcile with shop revenue.
      const net = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1;
      for (const i of s.items) if (i.workerId === w.id) { revenue += i.price * i.qty * net; commission += i.commission; served.add(s.id); }
    }
    revenue = Math.round(revenue);
    return { worker: w, revenue, commission, customers: served.size };
  }).filter((x) => x.revenue > 0).sort((a, b) => b.revenue - a.revenue);
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const OPEN_HOURS = Array.from({ length: 13 }, (_, i) => 10 + i); // 10am–10pm

export function peakHours(sales: Sale[]) {
  const grid = WEEKDAYS.map(() => OPEN_HOURS.map(() => 0));
  for (const s of sales) {
    const p = pktParts(new Date(s.createdAt));
    const d = WEEKDAYS.indexOf(p.weekday); const h = OPEN_HOURS.indexOf(p.hour);
    if (d >= 0 && h >= 0) grid[d][h]++;
  }
  return grid;
}
