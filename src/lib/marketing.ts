import { customerStats } from "./customers";
import type { Coupon, Customer, Db, Segment } from "./types";

const DAY = 86400000;

/** Days until the next birthday (0 = today), or null without a date of birth. */
export function daysToBirthday(dob: string | undefined, now: Date): number | null {
  if (!dob) return null;
  const [, m, d] = dob.split("-").map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / DAY);
}

export const SEGMENTS: Segment[] = ["all", "inactive", "vip", "new", "birthday", "udhaar", "loyal"];

/** Customers in a segment who can actually receive WhatsApp messages. */
export function segmentCustomers(db: Db, seg: Segment, now: Date): Customer[] {
  const st = customerStats(db, now);
  return db.customers.filter((c) => {
    if (!c.whatsapp && !c.phone) return false;
    const s = st.get(c.id)!;
    switch (seg) {
      case "all": return true;
      case "inactive": return s.inactive && s.visits > 0;
      case "vip": return c.tag === "vip";
      case "new": return c.tag === "new";
      case "birthday": { const d = daysToBirthday(c.dob, now); return d !== null && d <= 7; }
      case "udhaar": return s.balance > 0;
      case "loyal": return c.loyaltyPoints >= 100;
    }
  });
}

export function fillTemplate(tpl: string, v: { name: string; shop: string; code?: string; points?: number }) {
  return tpl.replaceAll("{name}", v.name.split(" ")[0]).replaceAll("{shop}", v.shop)
    .replaceAll("{code}", v.code ?? "").replaceAll("{points}", String(v.points ?? 0));
}

export const isExpired = (c: Coupon, now: Date) => !!c.expiresAt && new Date(c.expiresAt) < now;

/** Validates a code at the POS. Returns the discount in rupees or an error reason. */
export function checkCoupon(db: Db, code: string, subtotal: number, customerId: string | undefined, now: Date): { coupon: Coupon; amount: number } | { error: string } {
  const c = db.coupons.find((x) => x.code.toUpperCase() === code.trim().toUpperCase());
  if (!c || !c.active || isExpired(c, now)) return { error: "invalid" };
  if (c.maxUses && c.used >= c.maxUses) return { error: "invalid" };
  if (c.customerId && c.customerId !== customerId) return { error: "personal" };
  if (c.minSpend && subtotal < c.minSpend) return { error: `min ${c.minSpend}` };
  const amount = Math.min(subtotal, Math.round(c.kind === "pct" ? (subtotal * c.value) / 100 : c.value));
  return { coupon: c, amount };
}

/** Short human-friendly code, e.g. BDAY-AHMED-7K2. */
export function makeCode(prefix: string, name?: string) {
  const n = (name ?? "").split(" ")[0].toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6);
  return [prefix, n, Math.random().toString(36).slice(2, 5).toUpperCase()].filter(Boolean).join("-");
}
