"use client";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { allChanges, applyRows, diff, enqueue, flush, markPulled, pull, settingsChange, waitForShop } from "./cloud";
import { cloudEnabled } from "./supabase";
import { derive, rebaseCoupon, rebaseCustomer, rebaseProduct } from "./derive";
import { generateSeed } from "./mock/seed";
import { idbGet, idbSet } from "./idb";
import { useOutbox } from "@/store/outbox";
import type { CashClosing, Expense, Product, RecurringExpense, StockMove, Advance, Leave, Payout, Worker, Booking, Customer, Db, PaymentMethod, Sale, SalePayment, Service, VerificationStatus, Coupon, Campaign } from "./types";
import { providers } from "./payments/provider";
import { SHOP } from "./shop";
import { ymd } from "./workers";

/**
 * Data access layer. The phone is the first place data is saved (IndexedDB, works offline);
 * with Supabase keys set, every change is also queued and synced to the cloud (see cloud.ts).
 */
let cache: Db | null = null;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const KEY = "db-v1";
let saveTimer: ReturnType<typeof setTimeout> | undefined;
/** Debounced write-through to IndexedDB so data survives reloads and the app works offline. */
function persistDb(db: Db) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { idbSet(KEY, db).catch(() => {}); }, 400);
}

/** Upgrades data saved by older versions in place, so the owner's records are never wiped. */
function migrate(db: Db): Db {
  if ((db.v ?? 1) >= 2) return db;
  // v2 tracks billing on bookings: older completed bookings are treated as already charged.
  return { ...db, v: 2, bookings: db.bookings.map((b) => (b.status === "completed" && !b.saleId ? { ...b, saleId: "legacy" } : b)) };
}

const EMPTY: Db = { v: 2, customers: [], workers: [], services: [], bookings: [], sales: [], expenses: [], products: [], attendance: [], leaves: [], advances: [], payouts: [], recurring: [], stockMoves: [], cashClosings: [], coupons: [], campaigns: [] };

export async function fetchDb(): Promise<Db> {
  if (!cache) {
    const saved = await idbGet<Db>(KEY).catch(() => undefined);
    cache = saved && saved.coupons ? derive(migrate(saved)) : cloudEnabled ? EMPTY : derive(generateSeed(new Date()));
    if (saved && cache !== saved) { persistDb(cache); enqueue(diff(saved, cache)); }
    if (!saved && !cloudEnabled) persistDb(cache);
    if (cloudEnabled) {
      // Never leave the screens loading on a slow sync: show what this phone has, sync in the background.
      const sync = syncFromCloud(saved ? undefined : generateSeed(new Date())).catch(() => false);
      await Promise.race([sync, delay(saved ? 0 : 6000)]);
    }
  }
  return cache;
}

/**
 * Sends this phone's queued changes, then pulls what other phones changed.
 * A brand-new shop receives this phone's data (or the demo data on a fresh phone) as its starting point.
 */
async function syncFromCloud(starter?: Db): Promise<boolean> {
  const shopId = await waitForShop();
  if (!shopId || !navigator.onLine) return false;
  await flush();
  const { rows, first, freshPhone } = await pull(shopId);
  const before = cache!;
  if (first && rows.length === 0) {
    // Only a phone that never synced before hands its data to the new shop; data left over from
    // another shop's account on this phone is never copied across.
    cache = freshPhone ? (starter && before === EMPTY ? derive(starter) : before) : EMPTY;
    enqueue(freshPhone ? [...allChanges(cache), settingsChange()] : []);
    await flush();
  } else {
    const pulled = applyRows(first ? EMPTY : before, rows);
    cache = derive(pulled);
    enqueue(diff(pulled, cache)); // records from older app versions get their starting values once
  }
  await markPulled(shopId, rows);
  if (cache !== before) persistDb(cache!);
  return cache !== before;
}

/** Forgets the loaded data so the next read loads the signed-in shop's data. */
export function resetCache() { cache = null; }

/** Background sync: pushes and pulls, then refreshes the screens if anything arrived. */
export async function syncNow(qc: QueryClient) {
  if (!cloudEnabled || !cache) return;
  await syncFromCloud();
  // Also catches data from a slow first sync that finished after the screens loaded.
  if (qc.getQueryData(["db"]) !== cache) qc.setQueryData(["db"], cache);
}

/** Starts over with fresh demo data (on the cloud too: old records are removed, new ones added). */
export async function resetDb() {
  const old = cache, fresh = derive(generateSeed(new Date()));
  cache = fresh; await idbSet(KEY, fresh);
  if (old) enqueue(diff(old, fresh));
}
/**
 * Clears all day-to-day records (customers, sales, bookings, spending, …) for real use.
 * Keeps the set-up lists: workers, services and products. Removed records are deleted in the cloud too.
 */
export async function startFresh(): Promise<Db> {
  const old = cache ?? EMPTY;
  const fresh: Db = { ...EMPTY, workers: old.workers, services: old.services, products: old.products };
  cache = fresh; await idbSet(KEY, fresh);
  enqueue(diff(old, fresh));
  return fresh;
}
export async function restoreDb(db: Db) {
  const old = cache ?? EMPTY;
  cache = derive(db); await idbSet(KEY, cache);
  enqueue(diff(old, cache));
}

export function useDb() {
  return useQuery({ queryKey: ["db"], queryFn: fetchDb, staleTime: Infinity });
}

export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const BLOCKING: Booking["status"][] = ["booked", "in_progress", "completed"];

/** Returns the clashing booking if the worker is already busy in [start, end). */
export function findClash(db: Db, b: Pick<Booking, "workerId" | "start" | "end"> & { id?: string }) {
  const s = new Date(b.start).getTime(), e = new Date(b.end).getTime();
  return db.bookings.find((x) => x.id !== b.id && x.workerId === b.workerId && BLOCKING.includes(x.status)
    && new Date(x.start).getTime() < e && new Date(x.end).getTime() > s);
}

export class ClashError extends Error { constructor(public clash: Booking) { super("Worker already booked"); } }

/** Mutations: each one updates the in-memory db and the query cache. */
export function useMutations() {
  const qc = useQueryClient();
  const apply = (fn: (db: Db) => Db) => {
    const cur = qc.getQueryData<Db>(["db"]);
    if (!cur) return;
    cache = derive(fn(cur));
    qc.setQueryData(["db"], cache);
    persistDb(cache);
    enqueue(diff(cur, cache));
  };
  const upsert = <T extends { id: string }>(list: T[], item: T) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];

  return {
    saveCustomer: (c: Customer) => apply((db) => ({ ...db, customers: upsert(db.customers, rebaseCustomer(db, c)) })),
    saveService: (s: Service) => apply((db) => ({ ...db, services: upsert(db.services, s) })),
    deleteService: (id: string) => apply((db) => ({ ...db, services: db.services.filter((s) => s.id !== id) })),
    /** Throws ClashError on double-booking. */
    saveBooking: (b: Booking) => {
      const cur = qc.getQueryData<Db>(["db"]);
      if (cur && BLOCKING.includes(b.status)) {
        const clash = findClash(cur, b);
        if (clash) throw new ClashError(clash);
      }
      apply((db) => ({ ...db, bookings: upsert(db.bookings, b) }));
    },
    /**
     * Records a sale with its stock moves and the loyalty points it earns, and completes the linked booking.
     * Stock, points and coupon uses then follow from these records (derive.ts), so two phones selling at
     * the same moment never overwrite each other's counts.
     */
    addSale: (sale: Sale, bookingId?: string) => { if (typeof navigator !== "undefined" && !navigator.onLine) useOutbox.getState().add(sale.id); apply((db) => ({
      ...db,
      sales: [...db.sales, { ...sale, points: sale.customerId ? Math.floor(sale.paid / 100) * SHOP.loyaltyPer100 : 0 }],
      stockMoves: [...sale.items.filter((i) => i.productId).map((i) => ({ id: uid("sm"), productId: i.productId!, type: "sale" as const, qty: -i.qty, date: sale.createdAt, note: sale.receiptNo })), ...db.stockMoves],
      bookings: bookingId ? db.bookings.map((b) => (b.id === bookingId ? { ...b, status: "completed", saleId: sale.id } : b)) : db.bookings,
    })); },
    /** Fixes a saved entry (same id, receipt no. and time): customer, workers, amounts, tips, cash / JazzCash. */
    updateSale: (sale: Sale) => apply((db) => ({
      ...db,
      sales: db.sales.map((s) => (s.id === sale.id ? { ...sale, points: sale.customerId ? Math.floor(sale.paid / 100) * SHOP.loyaltyPer100 : 0 } : s)),
    })),
    /** Exact reverse of addSale (for Undo right after a mistake). Stock, points and coupon use follow by themselves. */
    voidSale: (saleId: string) => apply((db) => {
      const sale = db.sales.find((s) => s.id === saleId);
      if (!sale) return db;
      return {
        ...db,
        sales: db.sales.filter((s) => s.id !== saleId),
        stockMoves: db.stockMoves.filter((m) => !(m.type === "sale" && m.note === sale.receiptNo)),
        bookings: db.bookings.map((b) => (b.saleId === saleId ? { ...b, saleId: undefined } : b)),
      };
    }),
    setVerification: (saleId: string, index: number, v: VerificationStatus) => apply((db) => ({
      ...db,
      sales: db.sales.map((s) => {
        if (s.id !== saleId) return s;
        const payments = s.payments.map((p, i) => (i === index ? { ...p, verification: v } : p));
        // A rejected payment no longer counts towards what was paid.
        const paid = payments.filter((p) => p.verification !== "rejected").reduce((a, p) => a + p.amount, 0);
        return { ...s, payments, paid, status: paid >= s.total ? "paid" : paid > 0 ? "partial" : "udhaar" };
      }),
    })),
    /** Udhaar recovery: applies the amount to the customer's oldest unpaid sales first. */
    recordRecovery: async (customerId: string, amount: number, method: PaymentMethod, tid?: string, proofUrl?: string) => {
      const res = await providers[method].initiate({ saleId: "recovery", amount, tid });
      const verification: SalePayment["verification"] = res.status === "pending_verification" ? "pending" : method === "cash" || method === "card" ? "not_required" : "verified";
      apply((db) => {
        let left = amount;
        const at = new Date().toISOString();
        const sales = [...db.sales].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((s) => {
          if (left <= 0 || s.customerId !== customerId || s.paid >= s.total) return s;
          const pay = Math.min(left, s.total - s.paid); left -= pay;
          const paid = s.paid + pay;
          return { ...s, paid, status: paid >= s.total ? "paid" as const : "partial" as const, payments: [...s.payments, { method, amount: pay, tid, proofUrl, verification, at }] };
        });
        return { ...db, sales };
      });
    },
    saveWorker: (w: Worker) => apply((db) => ({ ...db, workers: upsert(db.workers, w) })),
    checkIn: (workerId: string) => apply((db) => {
      const now = new Date(); const date = ymd(now);
      if (db.attendance.some((a) => a.workerId === workerId && a.date === date)) return db;
      return { ...db, attendance: [...db.attendance, { id: uid("at"), workerId, date, checkIn: now.toISOString() }] };
    }),
    checkOut: (workerId: string) => apply((db) => {
      const date = ymd(new Date());
      return { ...db, attendance: db.attendance.map((a) => (a.workerId === workerId && a.date === date && !a.checkOut ? { ...a, checkOut: new Date().toISOString() } : a)) };
    }),
    addLeave: (l: Leave) => apply((db) => ({ ...db, leaves: [l, ...db.leaves] })),
    deleteLeave: (id: string) => apply((db) => ({ ...db, leaves: db.leaves.filter((l) => l.id !== id) })),
    addAdvance: (a: Advance) => apply((db) => ({ ...db, advances: [a, ...db.advances] })),
    /** Removes a mistaken advance (only one not yet settled in a payout). */
    deleteAdvance: (id: string) => apply((db) => ({ ...db, advances: db.advances.filter((a) => a.id !== id || !!a.payoutId) })),
    /** Marks a worker present (or not) for a day. */
    setPresent: (workerId: string, date: string, present: boolean) => apply((db) => {
      const has = db.attendance.some((a) => a.workerId === workerId && a.date === date);
      if (present === has) return db;
      return { ...db, attendance: present ? [...db.attendance, { id: uid("at"), workerId, date, checkIn: new Date().toISOString() }] : db.attendance.filter((a) => !(a.workerId === workerId && a.date === date)) };
    }),
    /**
     * Check-in / check-out times for a worker on a day ("HH:MM", local). null clears that time;
     * clearing check-in removes the day (absent).
     */
    setAttendanceTime: (workerId: string, date: string, field: "checkIn" | "checkOut", hm: string | null) => apply((db) => {
      const iso = hm ? new Date(`${date}T${hm}:00`).toISOString() : undefined;
      const has = db.attendance.find((a) => a.workerId === workerId && a.date === date);
      if (field === "checkIn" && !iso) return { ...db, attendance: db.attendance.filter((a) => a !== has) };
      if (!has) return iso && field === "checkIn" ? { ...db, attendance: [...db.attendance, { id: uid("at"), workerId, date, checkIn: iso }] } : db;
      return { ...db, attendance: db.attendance.map((a) => (a === has ? { ...a, [field]: iso } : a)) };
    }),
    /** Settles a worker for a period: records the payout and marks the deducted advances. */
    payWorker: (p: Payout, advanceIds: string[]) => apply((db) => ({
      ...db, payouts: [p, ...db.payouts],
      advances: db.advances.map((a) => (advanceIds.includes(a.id) ? { ...a, payoutId: p.id } : a)),
    })),
    saveExpense: (e: Expense) => apply((db) => ({ ...db, expenses: upsert(db.expenses, e) })),
    deleteExpense: (id: string) => apply((db) => ({ ...db, expenses: db.expenses.filter((e) => e.id !== id) })),
    saveRecurring: (r: RecurringExpense) => apply((db) => ({ ...db, recurring: upsert(db.recurring, r) })),
    /** The stock typed in the form is taken as the real shelf count right now. */
    saveProduct: (p: Product) => apply((db) => ({ ...db, products: upsert(db.products, rebaseProduct(db, p)) })),
    /** Stock in/out. A purchase can also be booked as a Supplies expense. */
    moveStock: (m: StockMove, asExpense?: { method: PaymentMethod }) => apply((db) => {
      const p = db.products.find((x) => x.id === m.productId)!;
      const expenses = asExpense && m.qty > 0 && m.unitCost
        ? [{ id: uid("e"), category: "supplies" as const, amount: m.unitCost * m.qty, date: m.date, method: asExpense.method, note: `${p.name} × ${m.qty}`, recurring: false }, ...db.expenses]
        : db.expenses;
      return {
        ...db, expenses, stockMoves: [m, ...db.stockMoves],
        // Stock follows from the move itself; only a new purchase price changes the product.
        products: m.type === "purchase" && m.unitCost ? db.products.map((x) => (x.id === m.productId ? { ...x, purchasePrice: m.unitCost! } : x)) : db.products,
      };
    }),
    saveCoupon: (c: Coupon) => apply((db) => { const r = rebaseCoupon(db, c); return { ...db, coupons: db.coupons.some((x) => x.id === r.id) ? db.coupons.map((x) => (x.id === r.id ? r : x)) : [r, ...db.coupons] }; }),
    saveCampaign: (c: Campaign) => apply((db) => ({ ...db, campaigns: db.campaigns.some((x) => x.id === c.id) ? db.campaigns.map((x) => (x.id === c.id ? c : x)) : [c, ...db.campaigns] })),
    markSent: (campaignId: string, customerId: string) => apply((db) => ({ ...db, campaigns: db.campaigns.map((c) => (c.id === campaignId && !c.sentTo.includes(customerId) ? { ...c, sentTo: [...c.sentTo, customerId] } : c)) })),
    /** Converts loyalty points into a personal flat coupon (1 point = Rs 1). */
    redeemPoints: (customerId: string, points: number, coupon: Coupon) => apply((db) => ({
      ...db, coupons: [{ ...coupon, customerId, pointsSpent: points, openingUsed: 0, used: 0 }, ...db.coupons],
    })),
    /** Morning cash for a day. One record per day (same id on every phone), so phones never double it. */
    setOpening: (date: string, amount: number) => apply((db) => ({ ...db, openings: [{ id: `op-${date}`, date, amount, setAt: new Date().toISOString() }, ...(db.openings ?? []).filter((o) => o.date !== date)] })),
    saveClosing: (c: CashClosing) => apply((db) => ({ ...db, cashClosings: [c, ...db.cashClosings.filter((x) => x.date !== c.date)] })),
    setBookingStatus: (id: string, status: Booking["status"]) =>
      apply((db) => ({ ...db, bookings: db.bookings.map((b) => (b.id === id ? { ...b, status } : b)) })),
  };
}

/** Pushes sales made while offline. Without cloud keys the round-trip is simulated. */
export async function flushOutbox(): Promise<number> {
  const ids = useOutbox.getState().pending;
  if (!ids.length) return 0;
  if (cloudEnabled) await flush(); else await delay(800);
  useOutbox.getState().clear(ids);
  return ids.length;
}
