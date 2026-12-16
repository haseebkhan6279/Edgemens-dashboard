"use client";
import { useSettings } from "./shop";
import { useAuth } from "@/store/auth";

export function useCurrentUser() {
  const id = useAuth((s) => s.userId);
  const users = useSettings((s) => s.users);
  return users.find((u) => u.id === id && u.active && (u.role === "owner" || u.role === "manager")) ?? null;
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
