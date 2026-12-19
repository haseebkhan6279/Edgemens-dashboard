import type { Customer, Db, Sale, VisitType } from "./types";

const DAY = 86400000;
export interface CustomerStats { visits: number; totalSpent: number; avgSpend: number; lastVisit?: string; balance: number; inactive: boolean }

export function customerStats(db: Db, now: Date): Map<string, CustomerStats> {
  const m = new Map<string, CustomerStats>();
  for (const c of db.customers) m.set(c.id, { visits: 0, totalSpent: 0, avgSpend: 0, balance: 0, inactive: true });
  for (const s of db.sales) {
    if (!s.customerId) continue;
    const st = m.get(s.customerId); if (!st) continue;
    st.visits++; st.totalSpent += s.total; st.balance += s.total - s.paid;
    if (!st.lastVisit || s.createdAt > st.lastVisit) st.lastVisit = s.createdAt;
  }
  for (const st of m.values()) {
    st.avgSpend = st.visits ? st.totalSpent / st.visits : 0;
    st.inactive = !st.lastVisit || now.getTime() - new Date(st.lastVisit).getTime() > 30 * DAY;
  }
  return m;
}

/** How many visits this customer already had before the given entry (or in all, for a new entry). */
export const earlierVisits = (db: Db, customerId: string, entry?: Sale) =>
  db.sales.filter((s) => s.customerId === customerId && s.id !== entry?.id && (!entry || s.createdAt < entry.createdAt)).length;

/**
 * New or Repeated for every entry, by sale id. The first recorded visit is New, unless the manager marked the
 * customer as a regular from before the app; every later visit is Repeated. Entries without a customer are left out.
 */
export function visitTypes(db: Db): Map<string, VisitType> {
  const seen = new Set<string>(), out = new Map<string, VisitType>();
  for (const s of [...db.sales].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (!s.customerId) continue;
    out.set(s.id, seen.has(s.customerId) ? "repeat" : s.visit ?? "new");
    seen.add(s.customerId);
  }
  return out;
}

export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function matchesSearch(c: Customer, q: string) {
  const s = q.trim().toLowerCase(); if (!s) return true;
  return c.name.toLowerCase().includes(s) || c.phone.replace(/\D/g, "").includes(s.replace(/\D/g, "") || "\u0000");
}
