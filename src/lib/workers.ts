import type { Advance, Db, Worker } from "./types";

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const monthBounds = (d: Date) => ({ start: new Date(d.getFullYear(), d.getMonth(), 1), end: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999) });

export const earnsFixed = (w: Worker) => w.salaryType !== "commission";
export const earnsCommission = (w: Worker) => w.salaryType !== "fixed";

export interface WorkerPeriod {
  worker: Worker; services: number; customers: number; revenue: number; commission: number; fixed: number;
  advances: number; advanceItems: Advance[]; net: number; daysPresent: number; leaveDays: number; paid: boolean;
}

/** Earnings for one worker over [start, end]. Unsettled advances up to `end` are deducted. */
export function workerPeriod(db: Db, w: Worker, start: Date, end: Date): WorkerPeriod {
  const s = start.getTime(), e = end.getTime();
  let services = 0, revenue = 0, commission = 0; const sales = new Set<string>();
  for (const sale of db.sales) {
    const t = new Date(sale.createdAt).getTime(); if (t < s || t > e) continue;
    for (const i of sale.items) if (i.workerId === w.id && i.serviceId) { services += i.qty; revenue += i.price * i.qty; commission += i.commission; sales.add(sale.id); }
  }
  if (!earnsCommission(w)) commission = 0;
  const payout = db.payouts.find((p) => p.workerId === w.id && p.periodStart === ymd(start));
  const advanceItems = payout ? db.advances.filter((a) => a.payoutId === payout.id) : db.advances.filter((a) => a.workerId === w.id && !a.payoutId && new Date(a.date).getTime() <= e);
  const advances = advanceItems.reduce((a, x) => a + x.amount, 0);
  const fixed = earnsFixed(w) ? w.fixedSalary : 0;
  const days = db.attendance.filter((a) => a.workerId === w.id && a.checkIn && a.date >= ymd(start) && a.date <= ymd(end)).length;
  const leaveDays = db.leaves.filter((l) => l.workerId === w.id).reduce((acc, l) => {
    let n = 0; for (let d = new Date(l.from); d <= new Date(l.to); d.setDate(d.getDate() + 1)) if (d.getTime() >= s && d.getTime() <= e) n++; return acc + n;
  }, 0);
  return { worker: w, services, customers: sales.size, revenue, commission: Math.round(commission), fixed, advances, advanceItems, net: Math.round(fixed + commission - advances), daysPresent: days, leaveDays, paid: !!payout };
}
