"use client";
import { Banknote, Building2, CreditCard, ImagePlus, Plus, Smartphone, Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input } from "@/components/ui/Form";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { providers } from "@/lib/payments/provider";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/types";

export interface PayRow { method: PaymentMethod; amount: number; tid: string; proofUrl?: string }
export const METHOD_ICON: Record<PaymentMethod, typeof Wallet> = { cash: Banknote, jazzcash: Smartphone, easypaisa: Wallet, bank: Building2, card: CreditCard };

export function readImage(file: File): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
}

/** Method picker + amount + TID/proof for one payment line. Shared by POS and udhaar recovery. */
export function PaymentRowEditor({ row, onChange, onRemove }: { row: PayRow; onChange: (r: PayRow) => void; onRemove?: () => void }) {
  const t = useT();
  const needsTid = providers[row.method].requiresTid;
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="radiogroup" aria-label={t("method")}>
        {PAYMENT_METHODS.map((m) => {
          const Icon = METHOD_ICON[m]; const on = row.method === m;
          return (
            <button key={m} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...row, method: m })}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition ${on ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300"}`}>
              <Icon className="size-4" />{t(m)}
            </button>
          );
        })}
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1"><Field label={`${t("amount")} (Rs)`}><Input type="number" inputMode="numeric" min={0} value={row.amount || ""} onChange={(e) => onChange({ ...row, amount: Math.max(0, Math.round(+e.target.value)) })} className="num text-lg font-semibold" /></Field></div>
        {onRemove && <button type="button" aria-label="Remove" onClick={onRemove} className="flex min-h-12 items-center gap-1.5 px-3 text-sm font-medium rounded-xl text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Trash2 className="size-5" /><span>{t("remove")}</span></button>}
      </div>
      {needsTid && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("tid")}><Input value={row.tid} onChange={(e) => onChange({ ...row, tid: e.target.value.trim() })} placeholder="e.g. 0123456789" className="num" /></Field>
          <Field label={t("proof")}>
            <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 text-sm text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5">
              {row.proofUrl ? <img src={row.proofUrl} alt="" className="size-8 rounded object-cover" /> : <ImagePlus className="size-4" />}
              {row.proofUrl ? "✓" : t("upload")}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange({ ...row, proofUrl: await readImage(f) }); }} />
            </span>
          </Field>
        </div>
      )}
    </div>
  );
}

export function PaymentSheet({ open, onOpenChange, payable, rows, setRows, hasCustomer, onComplete }: {
  open: boolean; onOpenChange: (o: boolean) => void; payable: number; rows: PayRow[]; setRows: (r: PayRow[]) => void; hasCustomer: boolean; onComplete: () => void | Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const t = useT();
  const received = rows.reduce((a, r) => a + r.amount, 0);
  const cashIn = rows.filter((r) => r.method === "cash").reduce((a, r) => a + r.amount, 0);
  const change = Math.max(0, received - payable);
  const remaining = Math.max(0, payable - received);
  const overpaidNonCash = change > cashIn; // only cash can give change
  const missingTid = rows.find((r) => r.amount > 0 && providers[r.method].requiresTid && !r.tid);
  const udhaarNoCustomer = remaining > 0 && !hasCustomer;
  const error = overpaidNonCash ? t("overpaid") : missingTid ? t("tidRequired", { m: t(missingTid.method) }) : udhaarNoCustomer ? t("selectCustomer") : undefined;

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={`${t("payment")} · ${formatPKR(payable)}`}>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <PaymentRowEditor key={i} row={r} onChange={(nr) => setRows(rows.map((x, j) => (j === i ? nr : x)))} onRemove={rows.length > 1 ? () => setRows(rows.filter((_, j) => j !== i)) : undefined} />
        ))}
        {rows[0]?.method === "cash" && rows.length === 1 && (
          <div className="flex flex-wrap gap-2">
            {[payable, ...[500, 1000, 5000].filter((n) => n > payable)].slice(0, 4).map((n) => (
              <button key={n} type="button" onClick={() => setRows([{ ...rows[0], amount: n }])} className="num min-h-10 rounded-full border border-gray-200 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5">{formatPKR(n)}</button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setRows([...rows, { method: "jazzcash", amount: remaining, tid: "" }])}><Plus className="size-4" />{t("addSplit")}</Button>
          <Button variant="outline" className="flex-1" onClick={() => setRows([{ method: "cash", amount: 0, tid: "" }])} disabled={!hasCustomer}>{t("markUdhaar")}</Button>
        </div>

        <dl className="num space-y-1 rounded-2xl bg-gray-50 p-4 text-sm dark:bg-gray-800/60">
          <div className="flex justify-between"><dt className="text-gray-500">{t("payable")}</dt><dd className="font-semibold">{formatPKR(payable)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">{t("received")}</dt><dd className="font-semibold">{formatPKR(received)}</dd></div>
          {remaining > 0 && <div className="flex justify-between text-rose-600"><dt>{t("udhaar")}</dt><dd className="font-bold">{formatPKR(remaining)}</dd></div>}
          {change > 0 && !overpaidNonCash && <div className="flex justify-between text-emerald-600"><dt>{t("change")}</dt><dd className="font-bold">{formatPKR(change)}</dd></div>}
        </dl>
        {error && <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>}
        <Button className="min-h-14 w-full text-lg" disabled={!!error} loading={saving} onClick={async () => { setSaving(true); try { await onComplete(); } finally { setSaving(false); } }}>{t("completeSale")}</Button>
      </div>
    </BottomSheet>
  );
}
