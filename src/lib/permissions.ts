import type { Role } from "./types";
import { SIMPLE_MODE } from "./simple";

/**
 * Client-side route access per role. This drives the UI only; real enforcement lives in the
 * database (see the RLS policies in supabase/schema.sql).
 */
const ROUTES: Record<Role, string[] | "all"> = {
  owner: "all",
  manager: ["/", "/history", "/ledger", "/pos", "/bookings", "/customers", "/payments", "/services", "/workers", "/expenses", "/inventory", "/reports", "/marketing"],
  cashier: SIMPLE_MODE ? ["/", "/history", "/customers", "/expenses"] : ["/pos", "/payments"],
  worker: SIMPLE_MODE ? ["/workers"] : ["/bookings", "/workers"],
};

export const HOME: Record<Role, string> = SIMPLE_MODE
  ? { owner: "/", manager: "/", cashier: "/", worker: "/workers" }
  : { owner: "/", manager: "/", cashier: "/pos", worker: "/bookings" };

export function canAccess(role: Role, path: string) {
  const r = ROUTES[role];
  if (r === "all") return true;
  return r.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(`${p}/`)));
}

/** Worker sees only their own bookings/commission; manager can't manage users & roles. */
export const can = {
  seeAllWorkers: (role: Role) => role === "owner" || role === "manager",
  manageUsers: (role: Role) => role === "owner",
  verifyPayments: (role: Role) => role !== "worker",
  editServices: (role: Role) => role === "owner" || role === "manager",
  /** Removing saved entries (customers, expenses, money taken): owner only. Recording money a worker takes: all staff but workers. */
  deleteEntries: (role: Role) => role === "owner",
  giveAdvance: (role: Role) => role !== "worker",
  /** Changing an amount that is already saved (an expense, the monthly bills). */
  editAmounts: (role: Role) => role === "owner",
};
