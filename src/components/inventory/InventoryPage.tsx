"use client";
import { useMainAction } from "@/store/mainAction";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, History, Package, Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card, Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip, Field, Input, Select } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { PAYMENT_METHODS, type Db, type PaymentMethod, type Product, type StockMoveType } from "@/lib/types";

type Filter = "all" | "low";
const isLow = (p: Product) => p.stock <= p.lowStockAt;

export function InventoryPage() {
  const t = useT();
  const { data: db } = useDb();
  const [filter, setFilter] = useState<Filter>("all");
  const [form, setForm] = useState<{ open: boolean; product?: Product }>({ open: false });
  const [move, setMove] = useState<{ product: Product; dir: "in" | "out" }>();
  const [hist, setHist] = useState<Product>();

  const stats = useMemo(() => db && {
    value: db.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0),
    low: db.products.filter(isLow),
  }, [db]);

  useMainAction(t("addProduct"), Plus, () => setForm({ open: true }));
  if (!db || !stats) return <div className="space-y-4"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div>;
  const list = (filter === "low" ? stats.low : db.products).slice().sort((a, b) => Number(isLow(b)) - Number(isLow(a)) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      <PageHeader title={t("inventory")} actions={<span className="hidden lg:block"><Button onClick={() => setForm({ open: true })}><Plus className="size-5" />{t("addProduct")}</Button></span>} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-5"><p className="text-[13px] font-medium text-gray-500">{t("stockValue")}</p><p className="num mt-1 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">{formatPKR(stats.value)}</p></Card>
        <Card className="p-5"><p className="text-sm text-gray-500">{t("products")}</p><p className="num mt-1 text-2xl font-bold text-gray-900 dark:text-white">{db.products.length}</p></Card>
        <Card className="p-5"><p className="text-sm text-gray-500">{t("lowStock")}</p><p className={`num mt-1 text-2xl font-bold ${stats.low.length ? "text-rose-600" : "text-gray-900 dark:text-white"}`}>{stats.low.length}</p></Card>
      </div>

      {stats.low.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div><p className="font-semibold">{t("lowStockAlert", { n: stats.low.length })}</p><p className="num">{stats.low.map((p) => `${p.name} (${p.stock})`).join(" · ")}</p></div>
        </div>
      )}

      <div className="flex gap-2">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>{t("all")}</Chip>
        <Chip active={filter === "low"} onClick={() => setFilter("low")}>{t("lowStock")}</Chip>
      </div>

      {list.length === 0 ? <Card><EmptyState title={t("noData")} /></Card> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const low = isLow(p); const out = p.stock <= 0;
            const fill = Math.min(100, (p.stock / Math.max(p.lowStockAt * 3, 1)) * 100);
            const margin = p.salePrice ? Math.round(((p.salePrice - p.purchasePrice) / p.salePrice) * 100) : null;
            return (
              <li key={p.id}>
                <Card className={`p-4 ${low ? "ring-1 ring-rose-200 dark:ring-rose-500/30" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${low ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10" : "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10"}`}><Package className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900 dark:text-white">{p.name}</p>
                      <p className="num text-xs text-gray-500">{p.sku} · {t("purchasePrice")} {formatPKR(p.purchasePrice)}{p.salePrice ? ` · ${t("salePrice")} ${formatPKR(p.salePrice)}` : ` · ${t("internalUse")}`}</p>
                    </div>
                    <button type="button" aria-label={`${t("editProduct")} ${p.name}`} onClick={() => setForm({ open: true, product: p })} className="flex min-h-11 items-center gap-1.5 px-3 text-sm font-medium rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"><Pencil className="size-5" /><span>{t("edit")}</span></button>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className={`num text-2xl font-bold ${low ? "text-rose-600" : "text-gray-900 dark:text-white"}`}>{p.stock}</span>
                      <span className={`text-xs font-medium ${out ? "text-rose-600" : low ? "text-amber-600" : "text-gray-500"}`}>{out ? t("outOfStock") : low ? `⚠ ${t("lowStock")} (≤ ${p.lowStockAt})` : margin !== null ? `${t("margin")} ${margin}%` : ""}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className={`h-full rounded-full ${low ? "bg-rose-500" : "bg-cyan-500"}`} style={{ width: `${fill}%` }} /></div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Button variant="outline" className="!px-2 text-sm whitespace-nowrap text-emerald-700 dark:text-emerald-300" onClick={() => setMove({ product: p, dir: "in" })}><ArrowDownToLine className="size-4" />{t("stockIn")}</Button>
                    <Button variant="outline" className="!px-2 text-sm whitespace-nowrap" disabled={out} onClick={() => setMove({ product: p, dir: "out" })}><ArrowUpFromLine className="size-4" />{t("stockOut")}</Button>
                    <Button variant="ghost" className="!px-2 text-sm whitespace-nowrap" onClick={() => setHist(p)}><History className="size-4" />{t("history")}</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <ProductForm open={form.open} product={form.product} onOpenChange={(o) => setForm({ open: o, product: o ? form.product : undefined })} />
      {move && <StockMoveSheet key={`${move.product.id}-${move.dir}`} product={move.product} dir={move.dir} onClose={() => setMove(undefined)} />}
      <BottomSheet open={!!hist} onOpenChange={(o) => !o && setHist(undefined)} title={`${t("history")} · ${hist?.name ?? ""}`}>{hist && <MoveHistory db={db} product={hist} />}</BottomSheet>
    </div>
  );
}

function MoveHistory({ db, product }: { db: Db; product: Product }) {
  const t = useT();
  const moves = db.stockMoves.filter((m) => m.productId === product.id).sort((a, b) => b.date.localeCompare(a.date));
  if (!moves.length) return <EmptyState title={t("noData")} />;
  return (
    <ul className="divide-y divide-gray-100 dark:divide-gray-800">
      {moves.map((m) => (
        <li key={m.id} className="flex items-center gap-3 py-3 text-sm">
          <span className={`grid size-9 place-items-center rounded-lg ${m.qty > 0 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-gray-100 text-gray-500 dark:bg-gray-800"}`}>{m.qty > 0 ? <ArrowDownToLine className="size-4" /> : <ArrowUpFromLine className="size-4" />}</span>
          <div className="min-w-0 flex-1"><p className="font-medium">{t((m.type === "sale" ? "sale_move" : m.type) as TKey)}</p><p className="num truncate text-xs text-gray-500">{formatDate(m.date)}{m.note ? ` · ${m.note}` : ""}{m.unitCost ? ` · @ ${formatPKR(m.unitCost)}` : ""}</p></div>
          <span className={`num font-semibold ${m.qty > 0 ? "text-emerald-600" : "text-gray-700 dark:text-gray-300"}`}>{m.qty > 0 ? "+" : ""}{m.qty}</span>
        </li>
      ))}
    </ul>
  );
}

function StockMoveSheet({ product, dir, onClose }: { product: Product; dir: "in" | "out"; onClose: () => void }) {
  const t = useT();
  const { moveStock } = useMutations();
  const [qty, setQty] = useState(1);
  const [type, setType] = useState<StockMoveType>(dir === "in" ? "purchase" : "use");
  const [cost, setCost] = useState(product.purchasePrice);
  const [note, setNote] = useState("");
  const [asExpense, setAsExpense] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const types: StockMoveType[] = dir === "in" ? ["purchase", "adjust"] : ["use", "adjust"];
  const tooMany = dir === "out" && qty > product.stock;
  const save = () => {
    moveStock({ id: uid("sm"), productId: product.id, type, qty: dir === "in" ? qty : -qty, unitCost: type === "purchase" ? cost : undefined, date: new Date().toISOString(), note: note || undefined },
      type === "purchase" && asExpense ? { method } : undefined);
    toast.success(`${product.name}: ${dir === "in" ? "+" : "−"}${qty}`); onClose();
  };
  return (
    <BottomSheet open onOpenChange={(o) => !o && onClose()} title={`${dir === "in" ? t("stockIn") : t("stockOut")} · ${product.name}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("type")}><Select value={type} onChange={(e) => setType(e.target.value as StockMoveType)}>{types.map((x) => <option key={x} value={x}>{t(x as TKey)}</option>)}</Select></Field>
        <Field label={t("qty")} error={tooMany ? `${t("stock")}: ${product.stock}` : undefined}>
          <div className="flex items-center gap-2">
            <Button variant="outline" aria-label="Decrease" onClick={() => setQty(Math.max(1, qty - 1))}>−</Button>
            <Input type="number" inputMode="numeric" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Math.round(+e.target.value)))} className="num text-center text-lg font-semibold" />
            <Button variant="outline" aria-label="Increase" onClick={() => setQty(qty + 1)}>+</Button>
          </div>
        </Field>
        {type === "purchase" && <>
          <Field label={`${t("unitCost")} (Rs)`}><Input type="number" inputMode="numeric" value={cost} onChange={(e) => setCost(Math.max(0, +e.target.value))} /></Field>
          <Field label={t("method")}><Select value={method} disabled={!asExpense} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}</Select></Field>
          <label className="flex min-h-11 items-center gap-3 sm:col-span-2"><input type="checkbox" checked={asExpense} onChange={(e) => setAsExpense(e.target.checked)} className="size-5 accent-brand-500" /><span className="text-sm">{t("recordAsExpense")} <span className="num font-semibold">({formatPKR(cost * qty)})</span></span></label>
        </>}
        <div className="sm:col-span-2"><Field label={t("note")}><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={dir === "in" ? "Supplier, bill no." : ""} /></Field></div>
        <Button className="sm:col-span-2" disabled={tooMany} onClick={save}>{t("save")}</Button>
      </div>
    </BottomSheet>
  );
}

const schema = z.object({
  name: z.string().trim().min(2), sku: z.string().trim().min(1),
  purchasePrice: z.coerce.number().int().min(0), salePrice: z.coerce.number().int().min(0),
  lowStockAt: z.coerce.number().int().min(0), stock: z.coerce.number().int().min(0),
});
type In = z.input<typeof schema>; type Out = z.output<typeof schema>;

function ProductForm({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product?: Product }) {
  const t = useT();
  const { saveProduct } = useMutations();
  const { register, handleSubmit, formState: { errors } } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    values: product ? { ...product } : { name: "", sku: "", purchasePrice: 0, salePrice: 0, lowStockAt: 3, stock: 0 },
  });
  const submit = (v: Out) => { saveProduct({ id: product?.id ?? uid("pr"), ...v }); toast.success(`${t("saved")}: ${v.name}`); onOpenChange(false); };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={product ? t("editProduct") : t("addProduct")}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label={t("name")} error={errors.name?.message}><Input {...register("name")} /></Field>
        <Field label={t("sku")} error={errors.sku?.message}><Input {...register("sku")} /></Field>
        <Field label={`${t("purchasePrice")} (Rs)`}><Input type="number" inputMode="numeric" {...register("purchasePrice")} /></Field>
        <Field label={`${t("salePrice")} (Rs)`} hint={`0 = ${t("internalUse")}`}><Input type="number" inputMode="numeric" {...register("salePrice")} /></Field>
        <Field label={t("lowStockAt")}><Input type="number" inputMode="numeric" {...register("lowStockAt")} /></Field>
        <Field label={t("stock")} hint={product ? `${t("stockIn")} / ${t("stockOut")}` : undefined}><Input type="number" inputMode="numeric" readOnly={!!product} className={product ? "opacity-60" : ""} {...register("stock")} /></Field>
        <div className="flex gap-3 sm:col-span-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1">{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
