"use client";
import { UserCheck, X } from "lucide-react";
import { useState } from "react";
import { saleSavedToast } from "@/components/pos/saleToast";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useMutations } from "@/lib/api";
import { matchesSearch } from "@/lib/customers";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { COMMISSION_PCT, commissionFor } from "@/lib/simple";
import type { Customer, Db, Sale } from "@/lib/types";
import { useUi } from "@/store/ui";
import { toast } from "sonner";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { can } from "@/lib/permissions";

const METHODS = ["cash", "jazzcash"] as const;
const digits = (s: string) => s.replace(/\D/g, "");

/**
 * One customer visit: name + number (or pick an old customer), amount, Cash or JazzCash, the worker who did
 * the work, and a tip if there was one. Saved as a sale, so the customer's history and the worker's share follow.
 */
export function EntryForm({ db, open, onOpenChange }: { db: Db; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const { addSale, saveCustomer, voidSale } = useMutations();
  const mayDelete = can.deleteEntries(useCurrentUser()?.role ?? "owner");
  const setLastWorker = useUi((s) => s.setLastWorker);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [picked, setPicked] = useState<Customer>();
  const [amount, setAmount] = useState("");
  const [tip, setTip] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("cash");
  const [workerId, setWorkerId] = useState<string>();
  const [tried, setTried] = useState(false);

  const workers = db.workers.filter((w) => w.active);
  // No worker is picked in advance: the person entering must choose who did the work.
  const chosen = workerId;
  const worker = workers.find((w) => w.id === chosen);
  const value = Number(amount) || 0, tipValue = Number(tip) || 0;
  const q = (picked ? "" : name.trim() || digits(phone));
  const matches = q.length >= 2 ? db.customers.filter((c) => matchesSearch(c, q)).slice(0, 4) : [];

  const reset = () => { setName(""); setPhone(""); setPicked(undefined); setAmount(""); setTip(""); setMethod("cash"); setWorkerId(undefined); setTried(false); };
  const pick = (c: Customer) => { setPicked(c); setName(c.name); setPhone(c.phone); };
  const unpick = () => { setPicked(undefined); setName(""); setPhone(""); };

  const save = () => {
    setTried(true);
    if (!name.trim() || !value || !worker) return;
    // Same number as an old customer = the same person, so their visits stay together.
    let customer = picked ?? (digits(phone).length >= 10 ? db.customers.find((c) => digits(c.phone) === digits(phone)) : undefined);
    if (!customer) {
      customer = { id: uid("c"), name: name.trim(), phone: phone.trim(), whatsapp: phone.trim(), gender: "male", tag: "new", createdAt: new Date().toISOString(), loyaltyPoints: 0, openingPoints: 0 };
      saveCustomer(customer);
    }
    const lastNo = Math.max(1000, ...db.sales.map((s) => +s.receiptNo.slice(2) || 0));
    const at = new Date().toISOString();
    const sale: Sale = {
      id: uid("sale"), receiptNo: `R-${lastNo + 1}`, customerId: customer.id,
      items: [{ name: t("workDone"), qty: 1, price: value, workerId: worker.id, commission: commissionFor(value) }],
      subtotal: value, discount: 0, total: value, paid: value,
      // The owner sees JazzCash land in their own account, so it is not sent to a separate checking queue.
      payments: [{ method, amount: value, at, verification: method === "cash" ? "not_required" : "verified" }],
      status: "paid", createdAt: at, tip: tipValue || undefined,
    };
    addSale(sale);
    setLastWorker(worker.id);
    // Undo removes the entry, so only those allowed to delete get it.
    if (mayDelete) saleSavedToast(t, sale, voidSale, `${customer.name} · ${worker.name}`);
    else toast.success(t("entrySaved", { a: formatPKR(sale.total) }), { description: `${customer.name} · ${worker.name}` });
    reset(); onOpenChange(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTried(false); }} title={t("newEntry")}>
      <div className="space-y-4">
        {picked ? (
          <div className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2.5 dark:border-brand-500/30 dark:bg-brand-500/10">
            <UserCheck className="size-5 shrink-0 text-brand-600 dark:text-brand-300" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-gray-900 dark:text-white">{picked.name}</p>
              <p className="num text-xs text-gray-500">{picked.phone} · {t("oldCustomer")}</p>
            </div>
            <button type="button" onClick={unpick} aria-label={t("cancel")} className="grid size-10 place-items-center rounded-lg text-gray-500 hover:bg-white/60 dark:hover:bg-white/5"><X className="size-5" /></button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("customerName")} error={tried && !name.trim() ? t("needName") : undefined}>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" aria-invalid={tried && !name.trim()} />
            </Field>
            <Field label={t("phone")}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="03xx-xxxxxxx" autoComplete="off" />
            </Field>
            {matches.length > 0 && (
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-xs font-medium text-gray-500">{t("oldCustomer")}</p>
                {matches.map((c) => (
                  <button key={c.id} type="button" onClick={() => pick(c)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 text-start text-sm hover:border-brand-300 dark:border-gray-700">
                    <span className="truncate font-medium text-gray-900 dark:text-white">{c.name}</span>
                    <span className="num shrink-0 text-gray-500">{c.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t("amount")} error={tried && !value ? t("needAmount") : undefined}>
            <Input value={amount} onChange={(e) => setAmount(digits(e.target.value).slice(0, 7))} inputMode="numeric" placeholder="0" className="num text-lg font-semibold" aria-invalid={tried && !value} />
          </Field>
          <Field label={t("tipOptional")}>
            <Input value={tip} onChange={(e) => setTip(digits(e.target.value).slice(0, 6))} inputMode="numeric" placeholder="0" className="num" />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("paidBy")}</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("paidBy")}>
            {METHODS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                className={`min-h-12 rounded-xl border text-sm font-semibold transition ${method === m ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
                {t(m)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("whichWorker")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {workers.map((w) => (
              <button key={w.id} type="button" aria-pressed={chosen === w.id} onClick={() => setWorkerId(w.id)}
                className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${chosen === w.id ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
                <Avatar name={w.name} color={w.color} size={28} /><span className="truncate">{w.name}</span>
              </button>
            ))}
          </div>
          {tried && !worker && <p role="alert" className="mt-1 text-xs text-rose-600">{t("needWorker")}</p>}
        </div>

        {worker && value > 0 && (
          <p className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
            {t("workerGets", { w: worker.name, c: formatPKR(commissionFor(value)), p: COMMISSION_PCT, t: formatPKR(tipValue) })}
          </p>
        )}

        <Button className="min-h-14 w-full" onClick={save}>{t("save")} · {formatPKR(value + tipValue)}</Button>
      </div>
    </BottomSheet>
  );
}
