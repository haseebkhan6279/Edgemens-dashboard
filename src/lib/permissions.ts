import type { Role } from "./types";

/**
 * Client-side route access per role. This drives the UI only; real enforcement lives in the
 * database (see the RLS policies in supabase/schema.sql).
 */
const ROUTES: Record<Role, string[] | "all"> = {
  owner: "all",
  manager: ["/", "/pos", "/bookings", "/customers", "/payments", "/services", "/workers", "/expenses", "/inventory", "/reports", "/marketing"],
  cashier: ["/pos", "/payments"],
  worker: ["/bookings", "/workers"],
};

export const HOME: Record<Role, string> = { owner: "/", manager: "/", cashier: "/pos", worker: "/bookings" };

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
};
