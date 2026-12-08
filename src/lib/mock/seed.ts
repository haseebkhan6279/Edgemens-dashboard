import { monthBounds, workerPeriod, ymd } from "../workers";
import { cashForDay } from "../cash";
import type { CashClosing, RecurringExpense, StockMove, Advance, Attendance, Leave, Payout, Booking, BookingStatus, Customer, Db, Expense, PaymentMethod, Product, Sale, SaleItem, Service, Worker, Coupon, Campaign } from "../types";

/** Deterministic PRNG so the demo data is stable across reloads on a given day. */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MALE = ["Ali Raza", "Usman Tariq", "Bilal Ahmed", "Hamza Khan", "Ahmed Hassan", "Faisal Iqbal", "Zain Abbas", "Hassan Shah", "Imran Qureshi", "Saad Malik", "Waqas Butt", "Danish Mirza", "Asad Chaudhry", "Kamran Javed", "Fahad Siddiqui", "Junaid Akhtar", "Shahzaib Ali", "Talha Rehman", "Arslan Nawaz", "Owais Farooq", "Haris Anwar", "Noman Aslam", "Rizwan Saleem", "Adeel Haider", "Umair Sheikh", "Moiz Hussain", "Sameer Gill", "Taimoor Baig", "Yasir Mehmood", "Ammar Zafar"];
const FEMALE = ["Ayesha Khan", "Fatima Noor", "Sana Javed", "Hira Ali", "Mahnoor Tariq", "Zainab Abbas", "Iqra Aziz", "Maryam Shah"];
const PREFIX = ["0300", "0301", "0302", "0303", "0310", "0312", "0315", "0321", "0322", "0333", "0334", "0345", "0346"];
const NOTES = ["Thick hair, prefers fade", "Sensitive skin — no strong aftershave", "Likes side part, scissor cut only", "Beard line-up every 10 days", "Curly hair, uses wax", "Prefers Ustad Rafiq", undefined, undefined];
export const WORKER_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"];

export const SERVICES: Service[] = [
  { id: "s1", name: "Haircut", nameUr: "بال کٹوانا", category: "hair", price: 500, durationMin: 30, commissionType: "percent", commissionValue: 40 },
  { id: "s2", name: "Fade / Skin Fade", nameUr: "فیڈ کٹ", category: "hair", price: 700, durationMin: 40, commissionType: "percent", commissionValue: 40 },
  { id: "s3", name: "Kids Haircut", nameUr: "بچوں کی کٹنگ", category: "hair", price: 350, durationMin: 20, commissionType: "percent", commissionValue: 40 },
  { id: "s4", name: "Beard Trim & Shape", nameUr: "داڑھی سیٹ", category: "beard", price: 300, durationMin: 15, commissionType: "fixed", commissionValue: 120 },
  { id: "s5", name: "Shave (Razor)", nameUr: "شیو", category: "beard", price: 250, durationMin: 15, commissionType: "fixed", commissionValue: 100 },
  { id: "s6", name: "Facial (Whitening)", nameUr: "فیشل", category: "facial", price: 1500, durationMin: 45, commissionType: "percent", commissionValue: 30 },
  { id: "s7", name: "Charcoal Mask", nameUr: "چارکول ماسک", category: "facial", price: 800, durationMin: 20, commissionType: "percent", commissionValue: 30 },
  { id: "s8", name: "Hair Color", nameUr: "بالوں کا رنگ", category: "color", price: 1200, durationMin: 40, commissionType: "percent", commissionValue: 35 },
  { id: "s9", name: "Beard Color", nameUr: "داڑھی کا رنگ", category: "color", price: 600, durationMin: 20, commissionType: "percent", commissionValue: 35 },
  { id: "s10", name: "Head Massage", nameUr: "سر کی مالش", category: "hair", price: 400, durationMin: 15, commissionType: "fixed", commissionValue: 150 },
  { id: "p1", name: "Groom Package", nameUr: "دولہا پیکج", category: "package", price: 6500, durationMin: 120, commissionType: "percent", commissionValue: 25, includes: ["s2", "s4", "s6", "s10"] },
  { id: "p2", name: "Cut + Beard + Facial", nameUr: "کٹ + داڑھی + فیشل", category: "package", price: 2000, durationMin: 80, commissionType: "percent", commissionValue: 30, includes: ["s1", "s4", "s6"] },
];

const WORKERS: Omit<Worker, "color">[] = [
  { id: "w1", name: "Ustad Rafiq", phone: "0300-4512367", cnic: "35202-1234567-1", role: "Senior Barber", joinedAt: "2019-03-01", salaryType: "fixed_commission", fixedSalary: 25000, commissionPct: 40, active: true },
  { id: "w2", name: "Shahid Hussain", phone: "0321-7788123", cnic: "35201-7654321-3", role: "Barber", joinedAt: "2021-06-15", salaryType: "commission", fixedSalary: 0, commissionPct: 45, active: true },
  { id: "w3", name: "Nadeem Akhtar", phone: "0333-9081726", cnic: "35202-1122334-5", role: "Barber", joinedAt: "2022-01-10", salaryType: "commission", fixedSalary: 0, commissionPct: 45, active: true },
  { id: "w4", name: "Sajid Mehmood", phone: "0345-6677889", cnic: "35200-9988776-7", role: "Facial Expert", joinedAt: "2023-02-20", salaryType: "fixed_commission", fixedSalary: 20000, commissionPct: 30, active: true },
  { id: "w5", name: "Arif (Chotu)", phone: "0312-3344556", cnic: "35202-5566778-9", role: "Junior / Helper", joinedAt: "2024-08-05", salaryType: "fixed", fixedSalary: 18000, commissionPct: 0, active: true },
];

const PRODUCTS: Product[] = [
  { id: "pr1", name: "Gatsby Hair Wax 75g", sku: "WAX-GAT", stock: 18, lowStockAt: 6, purchasePrice: 650, salePrice: 900 },
  { id: "pr2", name: "Hair Gel 250ml", sku: "GEL-250", stock: 4, lowStockAt: 5, purchasePrice: 280, salePrice: 450 },
  { id: "pr3", name: "Treet Blades (pack 100)", sku: "BLD-TRT", stock: 3, lowStockAt: 2, purchasePrice: 900, salePrice: 0 },
  { id: "pr4", name: "Black Hair Dye", sku: "DYE-BLK", stock: 9, lowStockAt: 4, purchasePrice: 320, salePrice: 0 },
  { id: "pr5", name: "Head & Shoulders 360ml", sku: "SHP-HS", stock: 2, lowStockAt: 3, purchasePrice: 850, salePrice: 1150 },
  { id: "pr6", name: "Beard Oil 30ml", sku: "OIL-BRD", stock: 12, lowStockAt: 4, purchasePrice: 400, salePrice: 700 },
  { id: "pr7", name: "Facial Kit (Whitening)", sku: "FAC-KIT", stock: 7, lowStockAt: 3, purchasePrice: 1100, salePrice: 0 },
];

const DAY = 86400000;

export function generateSeed(now: Date): Db {
  const r = mulberry32(Math.floor(now.getTime() / DAY));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const phone = () => `${pick(PREFIX)}-${String(int(1000000, 9999999))}`;

  const workers: Worker[] = WORKERS.map((w, i) => ({ ...w, color: WORKER_COLORS[i] }));
  const services = SERVICES;

  const customers: Customer[] = [...MALE.map((n) => [n, "male"] as const), ...FEMALE.slice(0, 4).map((n) => [n, "female"] as const)]
    .map(([name, gender], i) => {
      const p = phone();
      const created = new Date(now.getTime() - int(1, 700) * DAY);
      return {
        id: `c${i + 1}`, name, gender, phone: p, whatsapp: p,
        dob: `${int(1975, 2008)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
        preferredWorkerId: r() > 0.4 ? pick(workers).id : undefined,
        notes: pick(NOTES), tag: i < 6 ? "vip" : created.getTime() > now.getTime() - 30 * DAY ? "new" : "regular",
        loyaltyPoints: int(0, 400), createdAt: created.toISOString(),
      } satisfies Customer;
    });

  // Hour weights: Pakistani salons peak in the evening, and Fri/Sun are busy.
  const hourW: Record<number, number> = { 10: 1, 11: 2, 12: 2, 13: 1, 14: 2, 15: 3, 16: 4, 17: 6, 18: 8, 19: 9, 20: 9, 21: 7, 22: 4 };
  const hours = Object.entries(hourW).flatMap(([h, w]) => Array(w).fill(+h));
  const svcW = ["s1", "s1", "s1", "s1", "s2", "s2", "s2", "s3", "s4", "s4", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "p2", "p1"];

  const sales: Sale[] = [];
  const bookings: Booking[] = [];
  let receipt = 1000;
  const startDay = new Date(now.getTime() - 365 * DAY);
  for (let d = new Date(startDay); d <= now; d = new Date(d.getTime() + DAY)) {
    const dow = d.getDay();
    const isToday = d.toDateString() === now.toDateString();
    const growth = 0.75 + 0.35 * ((d.getTime() - startDay.getTime()) / (365 * DAY));
    const base = (dow === 5 || dow === 0 ? 24 : dow === 1 ? 12 : 17) * growth;
    const count = Math.round(base + int(-4, 4));
    for (let k = 0; k < count; k++) {
      const h = pick(hours);
      const at = new Date(d); at.setHours(h, int(0, 59), 0, 0);
      if (isToday && at > now) continue;
      const worker = pick(workers.slice(0, 4));
      const nSvc = r() > 0.7 ? 2 : 1;
      const svcIds = Array.from(new Set(Array.from({ length: nSvc }, () => pick(svcW))));
      const items: SaleItem[] = svcIds.map((sid) => {
        const s = services.find((x) => x.id === sid)!;
        const commission = s.commissionType === "percent" ? (s.price * s.commissionValue) / 100 : s.commissionValue;
        return { serviceId: sid, name: s.name, qty: 1, price: s.price, workerId: worker.id, commission };
      });
      const subtotal = items.reduce((a, i) => a + i.price, 0);
      const discount = r() > 0.85 ? Math.round((subtotal * 0.1) / 50) * 50 : 0;
      const total = subtotal - discount;
      const method: PaymentMethod = (() => { const x = r(); return x < 0.58 ? "cash" : x < 0.76 ? "jazzcash" : x < 0.88 ? "easypaisa" : x < 0.95 ? "bank" : "card"; })();
      const customer = r() > 0.8 ? pick(customers) : undefined;
      const isUdhaar = !!customer && r() > 0.8 && now.getTime() - d.getTime() < 45 * DAY;
      const paid = isUdhaar ? (r() > 0.5 ? 0 : Math.round(total / 2)) : total;
      sales.push({
        id: `sale${receipt}`, receiptNo: `R-${receipt++}`, customerId: customer?.id, items, subtotal, discount, total, paid,
        payments: paid > 0 ? [{ method, amount: paid, tid: method === "cash" ? undefined : `TID${int(10000000, 99999999)}`,
          verification: method === "cash" || method === "card" ? "not_required" : now.getTime() - d.getTime() < 2 * DAY && r() > 0.5 ? "pending" : "verified" }] : [],
        status: paid === total ? "paid" : paid === 0 ? "udhaar" : "partial", createdAt: at.toISOString(),
      });
    }
  }

  // Bookings from 3 days ago to 6 days ahead; past ones completed, upcoming booked.
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const slots = [11, 13, 15, 16.5, 17, 18, 18.5, 19, 20, 20.5, 21];
  let bn = 1;
  for (let off = -3; off <= 6; off++) {
    const dayStart = today.getTime() + off * DAY;
    slots.forEach((h, i) => {
      if (off !== 0 && r() > 0.7) return;
      const s = pick(services.filter((x) => x.category !== "package"));
      const start = new Date(dayStart + h * 3600000);
      const end = new Date(start.getTime() + s.durationMin * 60000);
      let status: BookingStatus = start > now ? "booked" : end > now ? "in_progress" : "completed";
      if (status === "completed" && r() > 0.85) status = r() > 0.5 ? "no_show" : "cancelled";
      bookings.push({ id: `b${bn++}`, customerId: pick(customers).id, workerId: workers[i % 4].id, serviceIds: [s.id], start: start.toISOString(), end: end.toISOString(), status, walkIn: off === 0 && r() > 0.7, saleId: status === "completed" && off < 0 ? "seed" : undefined });
    });
  }

  const expenses: Expense[] = [];
  for (let m = 11; m >= 0; m--) {
    const md = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const at = (day: number) => new Date(md.getFullYear(), md.getMonth(), Math.min(day, m === 0 ? now.getDate() : 28)).toISOString();
    const summer = [4, 5, 6, 7, 8].includes(md.getMonth());
    const winter = [11, 0, 1].includes(md.getMonth());
    const push = (category: Expense["category"], amount: number, day: number, recurring = false, note?: string) =>
      expenses.push({ id: `e${expenses.length + 1}`, category, amount, date: at(day), method: category === "rent" ? "bank" : r() > 0.5 ? "cash" : "jazzcash", recurring, note });
    push("rent", 85000, 1, true, "Shop rent – Gulberg");
    push("electricity", summer ? int(38000, 52000) : int(14000, 22000), 10, true, "LESCO bill");
    push("gas", winter ? int(6000, 9500) : int(1500, 3000), 12, true, "SNGPL bill");
    push("water", 1200, 12, true);
    push("internet", 3500, 5, true, "PTCL Flash Fiber");
    push("salaries", 63000, 1, true, "Fixed salaries");
    push("supplies", int(12000, 22000), 8, false, "Wax, gel, blades, dyes");
    push("tea_misc", int(4500, 7000), 15, false, "Chai & biscuits");
    if (r() > 0.6) push("maintenance", int(3000, 15000), 20, false, "AC service / chair repair");
  }

  // ── Staff: leaves, attendance (last 35 days), advances, last month's payouts ──
  const leaves: Leave[] = [
    { id: "lv1", workerId: "w3", from: ymd(new Date(today.getTime() - 3 * DAY)), to: ymd(new Date(today.getTime() - 2 * DAY)), type: "sick", reason: "Bukhaar (fever)" },
    { id: "lv2", workerId: "w2", from: ymd(new Date(today.getTime() + 4 * DAY)), to: ymd(new Date(today.getTime() + 5 * DAY)), type: "casual", reason: "Shaadi in family (Faisalabad)" },
  ];
  const onLeave = (wid: string, d: string) => leaves.some((l) => l.workerId === wid && d >= l.from && d <= l.to);
  const attendance: Attendance[] = [];
  for (let off = -35; off <= 0; off++) {
    const day = new Date(today.getTime() + off * DAY); const key = ymd(day);
    workers.forEach((w, wi) => {
      if (day.getDay() === (wi + 1) % 7 || onLeave(w.id, key)) return; // weekly off differs per worker
      const inAt = new Date(day.getTime() + (10 * 60 + int(0, 75)) * 60000);
      const outAt = new Date(day.getTime() + (22 * 60 + int(0, 90)) * 60000);
      if (off === 0 && inAt > now) return;
      attendance.push({ id: `at${attendance.length + 1}`, workerId: w.id, date: key, checkIn: inAt.toISOString(), checkOut: off === 0 && outAt > now ? undefined : outAt.toISOString() });
    });
  }
  const lastMonth = monthBounds(new Date(now.getFullYear(), now.getMonth() - 1, 15));
  const advances: Advance[] = [
    { id: "ad1", workerId: "w2", amount: 5000, date: ymd(new Date(lastMonth.start.getTime() + 9 * DAY)), note: "Bachon ki fees" },
    { id: "ad2", workerId: "w4", amount: 3000, date: ymd(new Date(lastMonth.start.getTime() + 18 * DAY)), note: "Ghar ka kiraya" },
    { id: "ad3", workerId: "w1", amount: 10000, date: ymd(new Date(today.getTime() - 5 * DAY)), note: "Medical (walida)" },
    { id: "ad4", workerId: "w5", amount: 2000, date: ymd(new Date(today.getTime() - 2 * DAY)), note: "Eid shopping" },
  ];
  const recurring: RecurringExpense[] = [
    { id: "re1", category: "rent", amount: 85000, dayOfMonth: 1, note: "Shop rent – Gulberg", active: true },
    { id: "re2", category: "salaries", amount: 63000, dayOfMonth: 1, note: "Fixed salaries", active: true },
    { id: "re3", category: "internet", amount: 3500, dayOfMonth: 5, note: "PTCL Flash Fiber", active: true },
    { id: "re4", category: "electricity", amount: 18000, dayOfMonth: 10, note: "LESCO bill (estimate)", active: true },
    { id: "re5", category: "gas", amount: 7000, dayOfMonth: 12, note: "SNGPL bill (estimate)", active: true },
    { id: "re6", category: "water", amount: 1200, dayOfMonth: 12, active: true },
  ];
  // Current month: only bills whose due day has passed are posted, so "due" items show up.
  for (let i = expenses.length - 1; i >= 0; i--) {
    const e = expenses[i]; const d = new Date(e.date);
    const rec = recurring.find((r) => r.category === e.category);
    if (rec && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && rec.dayOfMonth > now.getDate()) expenses.splice(i, 1);
  }
  const stockMoves: StockMove[] = PRODUCTS.flatMap((pr, i) => [
    { id: `sm${i}a`, productId: pr.id, type: "purchase" as const, qty: pr.stock + 6 + i, unitCost: pr.purchasePrice, date: new Date(today.getTime() - (20 + i) * DAY).toISOString(), note: "Shah Alam Market" },
    { id: `sm${i}b`, productId: pr.id, type: (pr.salePrice ? "sale" : "use") as StockMove["type"], qty: -(6 + i), date: new Date(today.getTime() - (3 + i) * DAY).toISOString() },
  ]);
  const partial: Db = { customers, workers, services, bookings, sales, expenses, products: PRODUCTS, attendance, leaves, advances, payouts: [], recurring, stockMoves, cashClosings: [], coupons: [], campaigns: [] };
  const payouts: Payout[] = workers.map((w) => {
    const r0 = workerPeriod(partial, w, lastMonth.start, lastMonth.end);
    const id = `po-${w.id}`;
    r0.advanceItems.forEach((a) => (a.payoutId = id));
    return { id, workerId: w.id, periodStart: ymd(lastMonth.start), periodEnd: ymd(lastMonth.end), fixed: r0.fixed, commission: r0.commission, advances: r0.advances, net: r0.net, paidAt: new Date(now.getFullYear(), now.getMonth(), 2, 21).toISOString(), method: "bank" };
  });

  // Daily cash closings for the last 6 days (one short, one over) so the history looks real.
  const cashClosings: CashClosing[] = [];
  let opening = 5000;
  for (let off = 6; off >= 1; off--) {
    const day = new Date(today.getTime() - off * DAY); const key = ymd(day);
    const expected = opening + cashForDay({ ...partial, payouts }, key).net;
    const diff = off === 4 ? -500 : off === 2 ? 100 : 0;
    cashClosings.push({ id: `cc${off}`, date: key, opening, expected, counted: expected + diff, note: diff < 0 ? "Chhutta kam – check with cashier" : undefined, closedAt: new Date(day.getTime() + 23.5 * 3600000).toISOString() });
    opening = 5000; // float kept in drawer; the rest goes to the owner
  }

  const iso = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();
  const coupons: Coupon[] = [
    { id: "cp1", code: "EID20", kind: "pct", value: 20, minSpend: 1000, expiresAt: iso(20), maxUses: 100, used: 37, active: true, source: "manual", createdAt: iso(-12) },
    { id: "cp2", code: "WELCOME200", kind: "flat", value: 200, minSpend: 800, used: 14, active: true, source: "manual", createdAt: iso(-40) },
    { id: "cp3", code: "SHADI15", kind: "pct", value: 15, minSpend: 5000, expiresAt: iso(-3), used: 9, active: true, source: "manual", createdAt: iso(-60) },
  ];
  const all = customers.map((c) => c.id);
  const inactive = customers.filter((_, i) => i % 3 === 1).map((c) => c.id);
  const campaigns: Campaign[] = [
    { id: "cm1", name: "Eid ul Adha offer", segment: "all", message: "Assalam-o-Alaikum {name}! Eid ki tayyari? {shop} par 20% off. Code: {code}", couponCode: "EID20", audience: all, sentTo: all.slice(0, Math.round(all.length * 0.85)), createdAt: iso(-12) },
    { id: "cm2", name: "We miss you", segment: "inactive", message: "{name} bhai, kaafi din ho gaye! Is hafte aayen, Rs 200 off. Code: {code}", couponCode: "WELCOME200", audience: inactive, sentTo: inactive.slice(0, Math.round(inactive.length * 0.4)), createdAt: iso(-2) },
  ];
  return { ...partial, v: 2, payouts, cashClosings, coupons, campaigns };
}
