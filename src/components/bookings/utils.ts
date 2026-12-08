import { toast } from "sonner";
import { formatPKR } from "@/lib/format";
import type { Booking, Db } from "@/lib/types";

export const OPEN_H = 10, CLOSE_H = 23;
export const DAY = 86400000;

export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d: Date, n: number) => new Date(startOfDay(d).getTime() + n * DAY);
export const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();
/** Monday-based week start. */
export const startOfWeek = (d: Date) => { const s = startOfDay(d); const dow = (s.getDay() + 6) % 7; return new Date(s.getTime() - dow * DAY); };

export const toDateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const toTimeInput = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
export const fromInputs = (date: string, time: string) => { const [y, m, d] = date.split("-").map(Number); const [h, mi] = time.split(":").map(Number); return new Date(y, m - 1, d, h, mi); };

/** 30-minute slots across opening hours. */
export const SLOTS = Array.from({ length: (CLOSE_H - OPEN_H) * 2 }, (_, i) => `${String(OPEN_H + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export const bookingsOn = (db: Db, day: Date) =>
  db.bookings.filter((b) => sameDay(new Date(b.start), day)).sort((a, b) => a.start.localeCompare(b.start));

export const durationOf = (db: Db, ids: string[]) => ids.reduce((a, id) => a + (db.services.find((s) => s.id === id)?.durationMin ?? 0), 0);

/** Earliest moment from `from` when the worker has `minutes` free. */
export function nextFree(db: Db, workerId: string, from: Date, minutes: number): Date {
  const busy = db.bookings
    .filter((b) => b.workerId === workerId && ["booked", "in_progress"].includes(b.status) && new Date(b.end) > from)
    .sort((a, b) => a.start.localeCompare(b.start));
  let t = from.getTime();
  for (const b of busy) {
    const s = new Date(b.start).getTime(), e = new Date(b.end).getTime();
    if (t + minutes * 60000 <= s) break;
    t = Math.max(t, e);
  }
  return new Date(t);
}

export const isActiveStatus = (b: Booking) => b.status === "booked" || b.status === "in_progress";

/** After a booking is marked done, offer to charge it right away so the income is never forgotten. */
export function promptCharge(db: Db, b: Pick<Booking, "id" | "serviceIds" | "saleId">, go: (href: string) => void, title: string, charge: string) {
  if (b.saleId) return;
  const bookingId = b.id;
  const amount = db.services.filter((s) => b.serviceIds.includes(s.id)).reduce((a, s) => a + s.price, 0);
  toast.success(title, { duration: 12000, action: { label: `${charge} ${formatPKR(amount)}`, onClick: () => go(`/pos?booking=${bookingId}`) } });
}
