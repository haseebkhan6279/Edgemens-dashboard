"use client";
import { Delete } from "lucide-react";
import { useState } from "react";
import { saleSavedToast } from "./saleToast";
import { useUi } from "@/store/ui";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { PaymentMethod, Sale } from "@/lib/types";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"] as const;
const METHODS: PaymentMethod[] = ["cash", "jazzcash", "easypaisa"];

/**
 * Fastest way to record income on a busy day: type the amount, tap the worker, save.
 * Recorded as one "Quick sale" line so it still counts toward revenue and the worker's commission.
 * JazzCash/Easypaisa quick sales are saved without a TID, so they land in Payments → Verification.
 */
export function QuickSaleSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const { data: db } = useDb();
  const { addSale, voidSale } = useMutations();
  const [amount, setAmount] = useState("");
  const lastWorker = useUi((s) => s.lastWorkerId);
  const setLastWorker = useUi((s) => s.setLastWorker);
  const [picked, setWorkerId] = useState<string>();
  const workerId = picked ?? (db?.workers.some((w) => w.id === lastWorker && w.active) ? lastWorker : undefined);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const workers = db?.workers.filter((w) => w.active) ?? [];
  const value = Number(amount) || 0;

  const press = (k: (typeof KEYS)[number]) => {
    if (navigator.vibrate) navigator.vibrate(8);
    setAmount((a) => (k === "del" ? a.slice(0, -1) : (a + k).replace(/^0+/, "").slice(0, 6)));
  };

  const save = () => {
    if (!db || !workerId || !value) return;
    const w = db.workers.find((x) => x.id === workerId)!;
    const lastNo = Math.max(1000, ...db.sales.map((s) => +s.receiptNo.slice(2) || 0));
    const at = new Date().toISOString();
    const sale: Sale = {
      id: uid("sale"), receiptNo: `R-${lastNo + 1}`,
      items: [{ name: t("quickSale"), qty: 1, price: value, workerId, commission: Math.round((value * w.commissionPct) / 100) }],
      subtotal: value, discount: 0, total: value, paid: value,
      payments: [{ method, amount: value, at, verification: method === "cash" ? "not_required" : "pending" }],
      status: "paid", createdAt: at,
    };
    addSale(sale);
    setLastWorker(workerId);
    saleSavedToast(t, sale, voidSale, w.name);
    setAmount(""); onOpenChange(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("quickSale")}>
      <div className="space-y-4">
        <output aria-live="polite" className="num block rounded-2xl bg-gray-50 px-4 py-3 text-end text-4xl font-semibold tracking-tight text-gray-900 dark:bg-gray-800/60 dark:text-white">
          {formatPKR(value)}
        </output>
        <div className="grid grid-cols-3 gap-2">
          {KEYS.map((k) => (
            <button key={k} type="button" onClick={() => press(k)} aria-label={k === "del" ? t("delete") : k}
              className="num grid min-h-14 place-items-center rounded-xl border border-gray-200 text-xl font-semibold text-gray-900 transition active:scale-95 active:bg-gray-100 dark:border-gray-700 dark:text-white dark:active:bg-gray-800">
              {k === "del" ? <Delete className="size-5" /> : k}
            </button>
          ))}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">{t("worker")}</p>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
            {workers.map((w) => (
              <button key={w.id} type="button" aria-pressed={workerId === w.id} onClick={() => setWorkerId(w.id)}
                className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${workerId === w.id ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
                <Avatar name={w.name} color={w.color} size={28} />{w.name.split(" ").slice(-1)[0]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("method")}>
          {METHODS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
              className={`min-h-11 rounded-xl border text-sm font-medium transition ${method === m ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
              {t(m)}
            </button>
          ))}
        </div>
        <Button className="min-h-14 w-full text-base" disabled={!value || !workerId} onClick={save}>
          {t("save")} · {formatPKR(value)}
        </Button>
      </div>
    </BottomSheet>
  );
}
