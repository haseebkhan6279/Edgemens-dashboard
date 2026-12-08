import type { Customer, Db } from "./types";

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

export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function matchesSearch(c: Customer, q: string) {
  const s = q.trim().toLowerCase(); if (!s) return true;
  return c.name.toLowerCase().includes(s) || c.phone.replace(/\D/g, "").includes(s.replace(/\D/g, "") || "\u0000");
}
