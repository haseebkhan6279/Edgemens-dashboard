"use client";
import { CalendarCheck, ChevronRight, Minus, Package, Plus, Search, ShoppingCart, Trash2, UserRound, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card, Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip, Input, Select } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { matchesSearch } from "@/lib/customers";
import { formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { providers } from "@/lib/payments/provider";
import { SHOP } from "@/lib/shop";
import { checkCoupon } from "@/lib/marketing";
import { TicketPercent, Zap } from "lucide-react";
import { QuickSaleSheet } from "./QuickSale";
import { saleSavedToast } from "./saleToast";
import type { Db, Sale, SaleItem, ServiceCategory } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { useUi } from "@/store/ui";
import { PaymentSheet, type PayRow } from "./PaymentSheet";
import { ReceiptActions } from "./Receipt";

interface Line { key: string; serviceId?: string; productId?: string; name: string; price: number; qty: number; workerId: string }
type Tab = ServiceCategory | "products";
const TABS: Tab[] = ["hair", "beard", "facial", "color", "package", "products"];

const commissionFor = (db: Db, l: Line) => {
  const s = l.serviceId ? db.services.find((x) => x.id === l.serviceId) : undefined;
  if (!s) return 0;
  return Math.round(s.commissionType === "percent" ? (l.price * l.qty * s.commissionValue) / 100 : s.commissionValue * l.qty);
};

export function PosPage() {
  const t = useT();
  const lang = useUi((s) => s.lang);
  const params = useSearchParams();
  const { data: db } = useDb();
  const now = useNow();
  const { addSale, voidSale } = useMutations();

  const [tab, setTab] = useState<Tab>("hair");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerId, setCustomerId] = useState<string>();
  const [bookingId, setBookingId] = useState<string>();
  const [discount, setDiscount] = useState({ value: 0, pct: false });
  const [rows, setRows] = useState<PayRow[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [couponCode, setCouponCode] = useState<string>();
  const [sheet, setSheet] = useState<null | "customer" | "booking" | "cart" | "pay">(null);
  const [q, setQ] = useState("");
  const [doneSale, setDoneSale] = useState<Sale | null>(null);
  const [closedReceipt, setClosedReceipt] = useState<string>();
  const [loadedParam, setLoadedParam] = useState<string>();
  const [quick, setQuick] = useState(false);

  const customer = db?.customers.find((c) => c.id === customerId);
  const lastWorker = useUi((s) => s.lastWorkerId);
  const setLastWorker = useUi((s) => s.setLastWorker);
  // Pre-fill: the customer's usual worker, else whoever was picked last, else the first active barber.
  const defaultWorker = customer?.preferredWorkerId ?? (db?.workers.some((w) => w.id === lastWorker && w.active) ? lastWorker! : db?.workers.find((w) => w.active && w.commissionPct > 0)?.id ?? "");
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const manualRs = Math.min(subtotal, Math.round(discount.pct ? (subtotal * discount.value) / 100 : discount.value));
  const discountTooHigh = subtotal > 0 && manualRs / subtotal > SHOP.maxDiscountPct / 100;
  // Coupon is re-validated as the cart changes (e.g. falls under min. spend) and stacks on the manual discount.
  const couponRes = couponCode && db && now ? checkCoupon(db, couponCode, subtotal, customerId, now) : undefined;
  const couponRs = couponRes && "amount" in couponRes ? couponRes.amount : 0;
  const discountRs = Math.min(subtotal, manualRs + couponRs);
  const tax = Math.round(((subtotal - discountRs) * SHOP.taxPct) / 100);
  const payable = subtotal - discountRs + tax;
  const count = lines.reduce((a, l) => a + l.qty, 0);

  const urlReceipt = params.get("receipt");
  const viewSale = doneSale ?? (urlReceipt && urlReceipt !== closedReceipt ? db?.sales.find((s) => s.receiptNo === urlReceipt) : undefined) ?? null;

  const todaysBookings = useMemo(() => {
    if (!db || !now) return [];
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    // Open bookings plus ones marked done but never charged.
    return db.bookings.filter((b) => (b.status === "booked" || b.status === "in_progress" || (b.status === "completed" && !b.saleId)) && new Date(b.start) >= d0 && new Date(b.start).getTime() < d0.getTime() + 86400000);
  }, [db, now]);

  if (!db) return <div className="grid gap-4 lg:grid-cols-[1fr_380px]"><Skeleton className="h-[480px] rounded-2xl" /><Skeleton className="hidden h-[480px] rounded-2xl lg:block" /></div>;

  const add = (l: Omit<Line, "key" | "qty" | "workerId">) => {
    setLines((cur) => {
      const ex = cur.find((x) => (l.productId && x.productId === l.productId) || (l.serviceId && x.serviceId === l.serviceId));
      if (ex) return cur.map((x) => (x === ex ? { ...x, qty: x.qty + 1 } : x));
      return [...cur, { ...l, key: uid("l"), qty: 1, workerId: defaultWorker }];
    });
    if (navigator.vibrate) navigator.vibrate(10);
  };
  const loadBooking = (id: string) => {
    const b = db.bookings.find((x) => x.id === id)!;
    setBookingId(id); setCustomerId(b.customerId);
    setLines(b.serviceIds.map((sid) => { const s = db.services.find((x) => x.id === sid)!; return { key: uid("l"), serviceId: sid, name: s.name, price: s.price, qty: 1, workerId: b.workerId }; }));
    setSheet(null);
  };
  // ?booking=<id> (from the dashboard's "Charge" buttons) loads that booking into the cart once.
  const urlBooking = params.get("booking");
  if (urlBooking && urlBooking !== loadedParam && db.bookings.some((b) => b.id === urlBooking && !b.saleId)) { setLoadedParam(urlBooking); loadBooking(urlBooking); }

  const reset = () => { setLines([]); setCustomerId(undefined); setBookingId(undefined); setDiscount({ value: 0, pct: false }); setRows([]); setCouponCode(undefined); setCouponInput(""); };

  const openPay = () => { setRows([{ method: "cash", amount: payable, tid: "" }]); setSheet("pay"); };

  const complete = async () => {
    const paidRows = rows.filter((r) => r.amount > 0);
    const received = paidRows.reduce((a, r) => a + r.amount, 0);
    // Cash overpayment is returned as change; record only what settles the bill.
    let over = Math.max(0, received - payable);
    const settled = paidRows.map((r) => { if (r.method === "cash" && over > 0) { const cut = Math.min(over, r.amount); over -= cut; return { ...r, amount: r.amount - cut }; } return r; }).filter((r) => r.amount > 0);
    const payments = await Promise.all(settled.map(async (r) => {
      const res = await providers[r.method].initiate({ saleId: "new", amount: r.amount, tid: r.tid || undefined, proofUrl: r.proofUrl });
      return { method: r.method, amount: r.amount, tid: r.tid || undefined, proofUrl: r.proofUrl, verification: res.status === "pending_verification" ? "pending" as const : "not_required" as const, at: new Date().toISOString() };
    }));
    const paid = payments.reduce((a, p) => a + p.amount, 0);
    const lastNo = Math.max(1000, ...db.sales.map((s) => +s.receiptNo.slice(2) || 0));
    const items: SaleItem[] = lines.map((l) => ({ serviceId: l.serviceId, productId: l.productId, name: l.name, qty: l.qty, price: l.price, workerId: l.workerId, commission: commissionFor(db, l) }));
    const sale: Sale = { id: uid("sale"), receiptNo: `R-${lastNo + 1}`, customerId, items, subtotal, discount: discountRs, tax: tax || undefined, couponCode: couponRs ? couponCode : undefined, total: payable, paid, payments, status: paid >= payable ? "paid" : paid > 0 ? "partial" : "udhaar", createdAt: new Date().toISOString() };
    addSale(sale, bookingId);
    const w = lines.find((l) => l.serviceId)?.workerId; if (w) setLastWorker(w);
    saleSavedToast(t, sale, voidSale);
    setSheet(null); setDoneSale(sale); reset();
  };

  const tabLabel = (x: Tab) => (x === "products" ? t("products") : t(x as TKey));
  const workerName = (id: string) => db.workers.find((w) => w.id === id)?.name ?? "";

  const cart = (
    <div className="flex h-full flex-col">
      {lines.length === 0 ? <EmptyState title={t("emptyCart")} /> : (
        <ul className="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.li key={l.key} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: 30 }} className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{l.name}</p>
                  <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(l.price * l.qty)}</p>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {l.serviceId ? (
                    <Select aria-label={t("worker")} value={l.workerId} onChange={(e) => setLines(lines.map((x) => (x.key === l.key ? { ...x, workerId: e.target.value } : x)))} className="flex-1 !py-0 text-xs">
                      {db.workers.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                    </Select>
                  ) : <span className="flex-1 text-xs text-gray-500">{t("products")}</span>}
                  <div className="flex items-center rounded-lg border border-gray-200 dark:border-gray-700">
                    <button type="button" aria-label="Decrease" className="grid size-9 place-items-center" onClick={() => setLines(l.qty === 1 ? lines.filter((x) => x.key !== l.key) : lines.map((x) => (x.key === l.key ? { ...x, qty: x.qty - 1 } : x)))}>{l.qty === 1 ? <Trash2 className="size-3.5 text-rose-500" /> : <Minus className="size-3.5" />}</button>
                    <span className="num w-6 text-center text-sm font-semibold">{l.qty}</span>
                    <button type="button" aria-label="Increase" className="grid size-9 place-items-center" onClick={() => setLines(lines.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))}><Plus className="size-3.5" /></button>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <div className="mt-3 space-y-2 border-t border-gray-100 pt-3 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm text-gray-500">{t("discount")}</span>
          <Input type="number" inputMode="numeric" min={0} aria-label={t("discount")} value={discount.value || ""} onChange={(e) => setDiscount({ ...discount, value: Math.max(0, +e.target.value) })} className="num w-24 text-end" />
          <div className="flex rounded-lg bg-gray-100 p-0.5 text-xs font-semibold dark:bg-gray-800">
            {(["Rs", "%"] as const).map((u) => <button key={u} type="button" aria-pressed={discount.pct === (u === "%")} onClick={() => setDiscount({ ...discount, pct: u === "%" })} className={`min-h-8 rounded-md px-2.5 ${discount.pct === (u === "%") ? "bg-white shadow-sm dark:bg-gray-700" : "text-gray-500"}`}>{u}</button>)}
          </div>
        </div>
        <form className="flex items-center gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!db || !now || !couponInput.trim()) return;
          const r = checkCoupon(db, couponInput, subtotal, customerId, now);
          if ("error" in r) { toast.error(`${t("invalidCoupon")}${r.error === "invalid" ? "" : ` (${r.error})`}`); return; }
          setCouponCode(r.coupon.code); toast.success(t("couponApplied"));
        }}>
          <TicketPercent className="size-4 text-gray-400" aria-hidden />
          {couponCode
            ? <span className="flex flex-1 items-center justify-between text-sm"><span className="num font-semibold text-emerald-600">{couponCode}{couponRes && "error" in couponRes ? <span className="ms-2 text-xs text-rose-600">({couponRes.error})</span> : null}</span><button type="button" className="text-xs text-gray-500 underline" onClick={() => { setCouponCode(undefined); setCouponInput(""); }}>✕</button></span>
            : <><Input aria-label={t("coupon")} placeholder={t("coupon")} value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} className="num min-w-0 flex-1" /><Button type="submit" variant="outline" className="px-3 text-sm">{t("applyCoupon")}</Button></>}
        </form>
        {discountTooHigh && <p role="alert" className="text-xs text-rose-600">Max discount {SHOP.maxDiscountPct}%</p>}
        <div className="num flex justify-between text-sm text-gray-500"><span>{t("subtotal")}</span><span>{formatPKR(subtotal)}</span></div>
        {discountRs > 0 && <div className="num flex justify-between text-sm text-emerald-600"><span>{t("discount")}</span><span>- {formatPKR(discountRs)}</span></div>}
        {tax > 0 && <div className="num flex justify-between text-sm text-gray-500"><span>{t("tax")} {SHOP.taxPct}%</span><span>+ {formatPKR(tax)}</span></div>}
        <div className="num flex justify-between text-lg font-bold text-gray-900 dark:text-white"><span>{t("payable")}</span><span>{formatPKR(payable)}</span></div>
        <Button className="min-h-12 w-full text-base" disabled={!lines.length || discountTooHigh} onClick={openPay}>{t("charge")} {formatPKR(payable)}</Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Customer + booking pickers */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <button type="button" onClick={() => { setQ(""); setSheet("customer"); }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 text-start shadow-soft dark:border-gray-800 dark:bg-gray-900">
          {customer ? <Avatar name={customer.name} size={36} /> : <span className="grid size-9 place-items-center rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800"><UserRound className="size-5" /></span>}
          <span className="min-w-0 flex-1"><span className="block text-xs text-gray-500">{t("customer")}</span><span className="block truncate font-medium text-gray-900 dark:text-white">{customer?.name ?? t("walkInCustomer")}</span></span>
          {customer ? <span role="button" aria-label="Clear" onClick={(e) => { e.stopPropagation(); setCustomerId(undefined); }} className="grid size-9 place-items-center rounded-full hover:bg-gray-100 dark:hover:bg-white/5"><X className="size-4" /></span> : <ChevronRight className="size-4 text-gray-400 rtl:rotate-180" />}
        </button>
        <button type="button" onClick={() => setSheet("booking")} className="flex min-h-14 items-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 text-start shadow-soft dark:border-gray-800 dark:bg-gray-900">
          <span className="grid size-9 place-items-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15"><CalendarCheck className="size-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-xs text-gray-500">{t("fromBooking")}</span><span className="num block truncate font-medium text-gray-900 dark:text-white">{bookingId ? formatTime(db.bookings.find((b) => b.id === bookingId)!.start) : `${todaysBookings.length} ${t("bookings")}`}</span></span>
          <ChevronRight className="size-4 text-gray-400 rtl:rotate-180" />
        </button>
        <button type="button" onClick={() => setQuick(true)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 text-start shadow-soft sm:col-span-2 lg:col-span-1 dark:border-gray-800 dark:bg-gray-900">
          <span className="grid size-9 place-items-center rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200"><Zap className="size-5" /></span>
          <span className="min-w-0 flex-1"><span className="block font-medium text-gray-900 dark:text-white">{t("quickSale")}</span><span className="block text-xs text-gray-500">{t("quickSaleHint")}</span></span>
        </button>
      </div>
      <QuickSaleSheet open={quick} onOpenChange={setQuick} />

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">{TABS.map((x) => <Chip key={x} active={tab === x} onClick={() => setTab(x)}>{tabLabel(x)}</Chip>)}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {tab === "products"
              ? db.products.filter((p) => p.salePrice > 0).map((p) => (
                <Tile key={p.id} title={p.name} price={p.salePrice} sub={`${t("stock")}: ${p.stock}`} disabled={p.stock <= 0} icon={<Package className="size-5" />}
                  qty={lines.find((l) => l.productId === p.id)?.qty} onClick={() => add({ productId: p.id, name: p.name, price: p.salePrice })} />
              ))
              : db.services.filter((s) => s.category === tab).map((s) => (
                <Tile key={s.id} title={lang === "ur" ? s.nameUr || s.name : s.name} price={s.price} sub={`${s.durationMin} ${t("minutes")}`}
                  qty={lines.find((l) => l.serviceId === s.id)?.qty} onClick={() => add({ serviceId: s.id, name: s.name, price: s.price })} />
              ))}
          </div>
        </div>
        <Card className="sticky top-24 hidden h-[calc(100dvh-180px)] p-4 lg:block">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-900 dark:text-white"><ShoppingCart className="size-5" />{t("cart")} <span className="num text-sm text-gray-500">({count})</span></h2>
          {cart}
        </Card>
      </div>

      {/* Mobile checkout bar */}
      <AnimatePresence>
        {lines.length > 0 && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed inset-x-3 bottom-[76px] z-40 lg:hidden">
            <button type="button" onClick={() => setSheet("cart")} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-gray-900 px-4 text-white shadow-lift dark:bg-brand-500">
              <span className="num grid size-8 place-items-center rounded-full bg-white/20 text-sm font-bold">{count}</span>
              <span className="flex-1 text-start font-medium">{t("cart")}</span>
              <span className="num text-lg font-bold">{formatPKR(payable)}</span>
              <ChevronRight className="size-5 rtl:rotate-180" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomSheet open={sheet === "cart"} onOpenChange={(o) => setSheet(o ? "cart" : null)} title={`${t("cart")} (${count})`}><div className="min-h-[40dvh]">{cart}</div></BottomSheet>

      <BottomSheet open={sheet === "customer"} onOpenChange={(o) => setSheet(o ? "customer" : null)} title={t("selectCustomer")}>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <Input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="ps-9" />
        </div>
        <ul className="max-h-[55dvh] space-y-1 overflow-y-auto">
          <li><button type="button" onClick={() => { setCustomerId(undefined); setSheet(null); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 hover:bg-gray-50 dark:hover:bg-white/5"><UserRound className="size-5 text-gray-400" />{t("walkInCustomer")}</button></li>
          {db.customers.filter((c) => matchesSearch(c, q)).slice(0, 40).map((c) => (
            <li key={c.id}><button type="button" onClick={() => { setCustomerId(c.id); setSheet(null); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-start hover:bg-gray-50 dark:hover:bg-white/5">
              <Avatar name={c.name} size={32} /><span className="flex-1"><span className="block text-sm font-medium">{c.name}</span><span className="num block text-xs text-gray-500">{c.phone}</span></span>
            </button></li>
          ))}
        </ul>
      </BottomSheet>

      <BottomSheet open={sheet === "booking"} onOpenChange={(o) => setSheet(o ? "booking" : null)} title={t("fromBooking")}>
        {todaysBookings.length === 0 ? <EmptyState title={t("noBookings")} /> : (
          <ul className="space-y-2">
            {todaysBookings.map((b) => (
              <li key={b.id}><button type="button" onClick={() => loadBooking(b.id)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-gray-200 px-3 text-start dark:border-gray-700">
                <span className="num w-16 text-sm font-semibold">{formatTime(b.start)}</span>
                <span className="flex-1"><span className="block text-sm font-medium">{db.customers.find((c) => c.id === b.customerId)?.name}</span><span className="block text-xs text-gray-500">{db.services.filter((s) => b.serviceIds.includes(s.id)).map((s) => s.name).join(", ")} · {workerName(b.workerId)}</span></span>
              </button></li>
            ))}
          </ul>
        )}
      </BottomSheet>

      <PaymentSheet open={sheet === "pay"} onOpenChange={(o) => setSheet(o ? "pay" : null)} payable={payable} rows={rows} setRows={setRows} hasCustomer={!!customerId} onComplete={complete} />

      <BottomSheet open={!!viewSale} onOpenChange={(o) => { if (!o) { setDoneSale(null); setClosedReceipt(urlReceipt ?? undefined); } }} title={`${t("receipt")} ${viewSale?.receiptNo ?? ""}`}>
        {viewSale && <ReceiptActions sale={viewSale} customer={db.customers.find((c) => c.id === viewSale.customerId)} workerName={workerName} />}
        <Button variant="ghost" className="mt-2 w-full" onClick={() => { setDoneSale(null); setClosedReceipt(urlReceipt ?? undefined); }}>{t("newSaleAgain")}</Button>
      </BottomSheet>
    </div>
  );
}

function Tile({ title, price, sub, onClick, qty, disabled, icon }: { title: string; price: number; sub: string; onClick: () => void; qty?: number; disabled?: boolean; icon?: React.ReactNode }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={onClick} disabled={disabled}
      className={`relative flex min-h-[104px] flex-col justify-between rounded-2xl border p-3 text-start transition disabled:opacity-40 ${qty ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10" : "border-gray-200 bg-white hover:border-gray-300 dark:border-gray-800 dark:bg-gray-900"}`}>
      {qty ? <span className="num absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">{qty}</span> : icon && <span className="absolute end-2 top-2 text-gray-400">{icon}</span>}
      <span className="pe-6 text-sm font-medium text-gray-900 dark:text-white">{title}</span>
      <span><span className="num block text-base font-bold text-gray-900 dark:text-white">{formatPKR(price)}</span><span className="num block text-xs text-gray-500">{sub}</span></span>
    </motion.button>
  );
}
