import type { Coupon, Customer, Db, Product } from "./types";

/**
 * Totals that several phones can change at the same time (product stock, loyalty points, coupon uses)
 * are never stored as a number that phones overwrite. Each phone works them out from records that are
 * only ever added: stock moves, sales and loyalty coupons. Only the starting value ("opening…") is stored.
 *
 *   stock         = openingStock  + Σ stock moves of the product
 *   loyaltyPoints = openingPoints + Σ points earned on sales − Σ points spent on loyalty coupons
 *   coupon.used   = openingUsed   + number of sales that used the code
 *
 * Records saved before this existed have no opening value; it is worked out once from the stored total,
 * so nothing changes for the owner.
 */

interface Sums { moves: Map<string, number>; earned: Map<string, number>; spent: Map<string, number>; uses: Map<string, number> }

const add = (m: Map<string, number>, k: string | undefined, n: number) => { if (k) m.set(k, (m.get(k) ?? 0) + n); };

function sums(db: Db): Sums {
  const s: Sums = { moves: new Map(), earned: new Map(), spent: new Map(), uses: new Map() };
  for (const m of db.stockMoves) add(s.moves, m.productId, m.qty);
  for (const x of db.sales) { add(s.earned, x.customerId, x.points ?? 0); add(s.uses, x.couponCode, 1); }
  for (const c of db.coupons) add(s.spent, c.customerId, c.pointsSpent ?? 0);
  return s;
}

const productStock = (s: Sums, p: Product) => {
  const moved = s.moves.get(p.id) ?? 0;
  const opening = p.openingStock ?? p.stock - moved;
  return { opening, value: opening + moved };
};
const customerPoints = (s: Sums, c: Customer) => {
  const net = (s.earned.get(c.id) ?? 0) - (s.spent.get(c.id) ?? 0);
  const opening = c.openingPoints ?? c.loyaltyPoints - net;
  return { opening, value: Math.max(0, opening + net) };
};
const couponUses = (s: Sums, c: Coupon) => {
  const n = s.uses.get(c.code) ?? 0;
  const opening = c.openingUsed ?? c.used - n;
  return { opening, value: Math.max(0, opening + n) };
};

/** Recomputes the totals. Records whose totals did not change keep their identity (so sync sends nothing). */
export function derive(db: Db): Db {
  const s = sums(db);
  let changed = false;
  const products = db.products.map((p) => {
    const { opening, value } = productStock(s, p);
    if (p.openingStock === opening && p.stock === value) return p;
    changed = true; return { ...p, openingStock: opening, stock: value };
  });
  const customers = db.customers.map((c) => {
    const { opening, value } = customerPoints(s, c);
    if (c.openingPoints === opening && c.loyaltyPoints === value) return c;
    changed = true; return { ...c, openingPoints: opening, loyaltyPoints: value };
  });
  const coupons = db.coupons.map((c) => {
    const { opening, value } = couponUses(s, c);
    if (c.openingUsed === opening && c.used === value) return c;
    changed = true; return { ...c, openingUsed: opening, used: value };
  });
  return changed ? { ...db, products, customers, coupons } : db;
}

/**
 * When the owner types a total by hand (e.g. counts the stock shelf and enters 12), the opening value is
 * set so that the total comes out at exactly that number, whatever moves happen later on other phones.
 */
export function rebaseProduct(db: Db, p: Product): Product {
  const moved = sums(db).moves.get(p.id) ?? 0;
  return { ...p, openingStock: p.stock - moved };
}
export function rebaseCustomer(db: Db, c: Customer): Customer {
  const s = sums(db);
  return { ...c, openingPoints: c.loyaltyPoints - ((s.earned.get(c.id) ?? 0) - (s.spent.get(c.id) ?? 0)) };
}
export function rebaseCoupon(db: Db, c: Coupon): Coupon {
  return { ...c, openingUsed: c.used - (sums(db).uses.get(c.code) ?? 0) };
}
