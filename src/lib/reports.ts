import type { Report, ReportRow } from "./export";
import { formatDate } from "./format";
import type { Translator, TKey } from "./i18n";
import { PAYMENT_METHODS, type Db, type ExpenseCategory } from "./types";
import { workerPeriod } from "./workers";

export interface Range { from: Date; to: Date }
const inR = (iso: string, r: Range) => { const t = new Date(iso).getTime(); return t >= r.from.getTime() && t <= r.to.getTime(); };
const sumKeys = (rows: ReportRow[], keys: string[], label: Record<string, string>): ReportRow =>
  Object.fromEntries([...Object.entries(label), ...keys.map((k) => [k, rows.reduce((a, r) => a + (Number(r[k]) || 0), 0)])]);
const sub = (r: Range) => `${formatDate(r.from)} – ${formatDate(r.to)}`;
const commissionOf = (s: Db["sales"][number]) => s.items.reduce((a, i) => a + i.commission, 0);

/** Revenue − Expenses − Commissions = Net Profit, one row per month in the range. */
export function pnlReport(db: Db, r: Range, t: Translator): Report & { byCategory: { c: ExpenseCategory; v: number }[] } {
  const rows: ReportRow[] = [];
  for (let m = new Date(r.from.getFullYear(), r.from.getMonth(), 1); m <= r.to; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const mr: Range = { from: m, to: new Date(Math.min(new Date(m.getFullYear(), m.getMonth() + 1, 0, 23, 59, 59).getTime(), r.to.getTime())) };
    const sales = db.sales.filter((s) => inR(s.createdAt, mr));
    const revenue = sales.reduce((a, s) => a + s.total, 0);
    const discounts = sales.reduce((a, s) => a + s.discount, 0);
    const commission = Math.round(sales.reduce((a, s) => a + commissionOf(s), 0));
    const expenses = db.expenses.filter((e) => inR(e.date, mr)).reduce((a, e) => a + e.amount, 0);
    const net = revenue - expenses - commission;
    rows.push({ month: m.toLocaleDateString("en-GB", { month: "short", year: "numeric" }), revenue, discounts, commission, expenses, net, margin: revenue ? (net / revenue) * 100 : 0 });
  }
  const totals = sumKeys(rows, ["revenue", "discounts", "commission", "expenses", "net"], { month: t("total") });
  totals.margin = Number(totals.revenue) ? (Number(totals.net) / Number(totals.revenue)) * 100 : 0;
  const cats = new Map<ExpenseCategory, number>();
  for (const e of db.expenses) if (inR(e.date, r)) cats.set(e.category, (cats.get(e.category) ?? 0) + e.amount);
  return {
    title: t("pnl"), subtitle: sub(r), rows, totals,
    columns: [
      { key: "month", label: t("monthCol") }, { key: "revenue", label: t("revenue"), type: "money" }, { key: "discounts", label: t("discount"), type: "money" },
      { key: "commission", label: t("commissionReport"), type: "money" }, { key: "expenses", label: t("expenses"), type: "money" },
      { key: "net", label: t("netProfit_"), type: "money" }, { key: "margin", label: t("marginPct"), type: "pct" },
    ],
    byCategory: [...cats.entries()].map(([c, v]) => ({ c, v })).sort((a, b) => b.v - a.v),
  };
}

export function workerReport(db: Db, r: Range, t: Translator): Report {
  const rows = db.workers.map((w) => { const p = workerPeriod(db, w, r.from, r.to); return { worker: w.name, services: p.services, customers: p.customers, revenue: p.revenue, commission: p.commission, days: p.daysPresent, avg: p.services ? Math.round(p.revenue / p.services) : 0 }; })
    .sort((a, b) => b.revenue - a.revenue);
  return {
    title: t("workerReport"), subtitle: sub(r), rows, totals: sumKeys(rows, ["services", "customers", "revenue", "commission", "days"], { worker: t("total") }),
    columns: [{ key: "worker", label: t("worker") }, { key: "services", label: t("servicesDone"), type: "num" }, { key: "customers", label: t("customers"), type: "num" },
      { key: "revenue", label: t("revenue"), type: "money" }, { key: "avg", label: t("avgPrice"), type: "money" }, { key: "commission", label: t("commissionReport"), type: "money" }, { key: "days", label: t("daysPresent"), type: "num" }],
  };
}

export function serviceReport(db: Db, r: Range, t: Translator): Report {
  const m = new Map<string, { count: number; revenue: number }>();
  for (const s of db.sales) if (inR(s.createdAt, r)) for (const i of s.items) {
    const k = i.serviceId ?? i.productId ?? i.name; const v = m.get(k) ?? { count: 0, revenue: 0 };
    v.count += i.qty; v.revenue += i.price * i.qty; m.set(k, v);
  }
  const total = [...m.values()].reduce((a, v) => a + v.revenue, 0);
  const name = (k: string) => db.services.find((s) => s.id === k)?.name ?? db.products.find((p) => p.id === k)?.name ?? k;
  const cat = (k: string) => { const s = db.services.find((x) => x.id === k); return s ? t(s.category as TKey) : t("products"); };
  const rows = [...m.entries()].map(([k, v]) => ({ service: name(k), category: cat(k), count: v.count, revenue: v.revenue, avg: Math.round(v.revenue / v.count), share: total ? (v.revenue / total) * 100 : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
  return {
    title: t("serviceReport"), subtitle: sub(r), rows, totals: { ...sumKeys(rows, ["count", "revenue"], { service: t("total"), category: "" }), share: 100 },
    columns: [{ key: "service", label: t("service") }, { key: "category", label: t("category") }, { key: "count", label: t("count"), type: "num" },
      { key: "revenue", label: t("revenue"), type: "money" }, { key: "avg", label: t("avgPrice"), type: "money" }, { key: "share", label: t("shareCol"), type: "pct" }],
  };
}

export function customerReport(db: Db, r: Range, t: Translator): Report {
  const m = new Map<string, { visits: number; spent: number; last: string }>();
  for (const s of db.sales) if (s.customerId && inR(s.createdAt, r)) {
    const v = m.get(s.customerId) ?? { visits: 0, spent: 0, last: s.createdAt };
    v.visits++; v.spent += s.total; if (s.createdAt > v.last) v.last = s.createdAt; m.set(s.customerId, v);
  }
  const balance = (id: string) => db.sales.filter((s) => s.customerId === id).reduce((a, s) => a + s.total - s.paid, 0);
  const rows = [...m.entries()].map(([id, v]) => { const c = db.customers.find((x) => x.id === id); return { customer: c?.name ?? "", phone: c?.phone ?? "", tag: c ? t(c.tag) : "", visits: v.visits, spent: v.spent, avg: Math.round(v.spent / v.visits), last: formatDate(v.last), udhaar: balance(id) }; })
    .sort((a, b) => b.spent - a.spent);
  const walkIns = db.sales.filter((s) => !s.customerId && inR(s.createdAt, r));
  if (walkIns.length) rows.push({ customer: t("walkIn"), phone: "", tag: "", visits: walkIns.length, spent: walkIns.reduce((a, s) => a + s.total, 0), avg: Math.round(walkIns.reduce((a, s) => a + s.total, 0) / walkIns.length), last: "", udhaar: 0 });
  return {
    title: t("customerReport"), subtitle: sub(r), rows, totals: sumKeys(rows, ["visits", "spent", "udhaar"], { customer: t("total") }),
    columns: [{ key: "customer", label: t("customer") }, { key: "phone", label: t("phone") }, { key: "tag", label: t("tag") }, { key: "visits", label: t("visits"), type: "num" },
      { key: "spent", label: t("totalSpent"), type: "money" }, { key: "avg", label: t("avgSpend"), type: "money" }, { key: "last", label: t("lastVisit") }, { key: "udhaar", label: t("udhaar"), type: "money" }],
  };
}

export function methodReport(db: Db, r: Range, t: Translator): Report {
  const agg = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, { tx: 0, amount: 0, pending: 0, rejected: 0 }]));
  for (const s of db.sales) for (const p of s.payments) {
    if (!inR(p.at ?? s.createdAt, r)) continue;
    const a = agg[p.method]; a.tx++;
    if (p.verification === "rejected") a.rejected += p.amount; else a.amount += p.amount;
    if (p.verification === "pending") a.pending += p.amount;
  }
  const total = Object.values(agg).reduce((a, v) => a + v.amount, 0);
  const rows = PAYMENT_METHODS.map((m) => ({ method: t(m), tx: agg[m].tx, amount: agg[m].amount, share: total ? (agg[m].amount / total) * 100 : 0, pending: agg[m].pending, rejected: agg[m].rejected }));
  return {
    title: t("methodReport"), subtitle: sub(r), rows, totals: { ...sumKeys(rows, ["tx", "amount", "pending", "rejected"], { method: t("total") }), share: 100 },
    columns: [{ key: "method", label: t("method") }, { key: "tx", label: t("transactionsCount"), type: "num" }, { key: "amount", label: t("amount"), type: "money" },
      { key: "share", label: t("shareCol"), type: "pct" }, { key: "pending", label: t("pendingAmt"), type: "money" }, { key: "rejected", label: t("rejected"), type: "money" }],
  };
}

export function closingReport(db: Db, t: Translator): Report {
  const rows = [...db.cashClosings].sort((a, b) => b.date.localeCompare(a.date))
    .map((c) => ({ date: formatDate(c.date), opening: c.opening, expected: c.expected, counted: c.counted, diff: c.counted - c.expected, note: c.note ?? "" }));
  return {
    title: t("cashClosing"), subtitle: rows.length ? `${rows[rows.length - 1].date} – ${rows[0].date}` : "", rows,
    columns: [{ key: "date", label: t("date") }, { key: "opening", label: t("openingCash"), type: "money" }, { key: "expected", label: t("expectedCash"), type: "money" },
      { key: "counted", label: t("countedCash"), type: "money" }, { key: "diff", label: t("difference"), type: "money" }, { key: "note", label: t("note") }],
  };
}
