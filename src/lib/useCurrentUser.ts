"use client";
import { useSettings } from "./shop";
import { useAuth } from "@/store/auth";
import { useNow } from "./useNow";
import { ymd } from "./workers";

export function useCurrentUser() {
  const id = useAuth((s) => s.userId);
  const users = useSettings((s) => s.users);
  return users.find((u) => u.id === id && u.active && (u.role === "owner" || u.role === "manager")) ?? null;
}

/**
 * Who may change or delete what. The main owner (Subhan) may change anything, any day. Everyone else (manager,
 * Inam) may add, change or delete entries from today only; once the day has passed only the main owner can.
 * (readOnly marks an owner who is not the main owner.)
 */
export function usePerms() {
  const user = useCurrentUser();
  const now = useNow();
  const role = user?.role ?? "owner";
  const readOnly = !!user?.readOnly;
  const boss = role === "owner" && !readOnly;
  const today = now ? ymd(now) : "";
  const mayChange = (iso?: string) => boss || (!!iso && !!today && ymd(new Date(iso)) === today);
  return { user, role, readOnly, boss, mayChange };
}

/** Data as the current user may see it: a worker sees only their own row, bookings, sales and staff records. */
export function scopeDb<T extends import("./types").Db>(db: T | undefined, workerId: string | null | undefined): T | undefined {
  if (!db || !workerId) return db;
  const mine = <X extends { workerId?: string }>(xs: X[]) => xs.filter((x) => x.workerId === workerId);
  return {
    ...db,
    workers: db.workers.filter((w) => w.id === workerId),
    bookings: mine(db.bookings), attendance: mine(db.attendance), leaves: mine(db.leaves),
    advances: mine(db.advances), payouts: mine(db.payouts),
  };
}
