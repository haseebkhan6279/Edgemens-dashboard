"use client";
import { UserCheck, X } from "lucide-react";
import { useMemo, useState } from "react";
import { saleSavedToast } from "@/components/pos/saleToast";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useMutations } from "@/lib/api";
import { earlierVisits, matchesSearch } from "@/lib/customers";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { COMMISSION_PCT, commissionFor } from "@/lib/simple";
import type { Customer, Db, Sale, VisitType } from "@/lib/types";
import { useUi } from "@/store/ui";
import { toast } from "sonner";
import { usePerms } from "@/lib/useCurrentUser";

import { PaidFrom, type OutMethod } from "./PaidFrom";
import { VisitPicker } from "./VisitType";
const digits = (s: string) => s.replace(/\D/g, "");
type Row = { workerId: string; amount: string; tip: string };

/**
 * One customer visit: name + number (or pick an old customer), amount, Cash or JazzCash, the worker who did
 * the work, and a tip if there was one. Saved as a sale, so the customer's history and the worker's share follow.
 */
export function EntryForm({ db, open, onOpenChange, sale: editing }: { db: Db; open: boolean; onOpenChange: (o: boolean) => void; sale?: Sale }) {
  const t = useT();
  const { addSale, updateSale, saveCustomer, voidSale } = useMutations();
  // Editing a saved entry: the form starts filled in with it (the parent remounts the form per entry).
  const old = editing ? db.customers.find((c) => c.id === editing.customerId) : undefined;
  // A new entry is today's, so whoever may change today's entries gets Undo.
  const mayDelete = usePerms().mayChange(new Date().toISOString());
  const setLastWorker = useUi((s) => s.setLastWorker);
  const [name, setName] = useState(old?.name ?? "");
  const [phone, setPhone] = useState(old?.phone ?? "");
  const [picked, setPicked] = useState<Customer | undefined>(old);
  const [method, setMethod] = useState<OutMethod>(editing?.payments[0]?.method === "jazzcash" ? "jazzcash" : "cash");
  // One row per worker who worked on this customer: their own amount and tip. No worker is picked in advance.
  const [rows, setRows] = useState<Row[]>(() => editing ? editing.items.filter((i) => i.workerId).map((i, n) => ({ workerId: i.workerId!, amount: String(i.price * i.qty), tip: String((i.tip ?? (n === 0 ? editing.tip ?? 0 : 0)) || "") })) : []);
  const [answer, setAnswer] = useState<VisitType>(editing?.visit ?? "new");
  const [tried, setTried] = useState(false);

  const workers = db.workers.filter((w) => w.active);
  const lines = rows.map((r) => ({ ...r, worker: workers.find((w) => w.id === r.workerId)!, value: Number(r.amount) || 0, tipValue: Number(r.tip) || 0 })).filter((r) => r.worker);
  const value = lines.reduce((a, r) => a + r.value, 0), tipValue = lines.reduce((a, r) => a + r.tipValue, 0);
  const missingAmount = lines.some((r) => !r.value);
  // Same number as an old customer = the same person, so their visits stay together.
  const known = picked ?? (digits(phone).length >= 10 ? db.customers.find((c) => digits(c.phone) === digits(phone)) : undefined);
  // Earlier visits on record decide New / Repeated; only without any does the manager's answer count.
  const earlier = known ? earlierVisits(db, known.id, editing) : 0;
  const q = (picked ? "" : name.trim() || digits(phone));
  const matches = q.length >= 2 ? db.customers.filter((c) => matchesSearch(c, q)).slice(0, 4) : [];
  // Repeat customers: the most recent ones first, so a regular is one tap instead of typing the name again.
  const recent = useMemo(() => {
    const last = new Map<string, string>();
    for (const s of db.sales) if (s.customerId && (last.get(s.customerId) ?? "") < s.createdAt) last.set(s.customerId, s.createdAt);
    return [...last.entries()].sort((a, b) => b[1].localeCompare(a[1])).map(([id]) => db.customers.find((c) => c.id === id)).filter((c): c is Customer => !!c).slice(0, 8);
  }, [db]);
  const visits = (id: string) => db.sales.filter((s) => s.customerId === id).length;
  const toggle = (id: string) => setRows((rs) => rs.some((r) => r.workerId === id) ? rs.filter((r) => r.workerId !== id) : [...rs, { workerId: id, amount: "", tip: "" }]);
  const edit = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.workerId === id ? { ...r, ...patch } : r)));

  const reset = () => { setName(""); setPhone(""); setPicked(undefined); setMethod("cash"); setRows([]); setAnswer("new"); setTried(false); };
  const pick = (c: Customer) => { setPicked(c); setName(c.name); setPhone(c.phone); setAnswer("new"); };
  const unpick = () => { setPicked(undefined); setName(""); setPhone(""); setAnswer("new"); };

  const save = () => {
    setTried(true);
    if (!name.trim() || !lines.length || missingAmount) return;
    let customer = known;
    if (!customer) {
      customer = { id: uid("c"), name: name.trim(), phone: phone.trim(), whatsapp: phone.trim(), gender: "male", tag: "new", createdAt: new Date().toISOString(), loyaltyPoints: 0, openingPoints: 0 };
      saveCustomer(customer);
    }
    const lastNo = Math.max(1000, ...db.sales.map((s) => +s.receiptNo.slice(2) || 0));
    const now = new Date().toISOString();
    const at = editing?.createdAt ?? now;
    const sale: Sale = {
      id: editing?.id ?? uid("sale"), receiptNo: editing?.receiptNo ?? `R-${lastNo + 1}`, customerId: customer.id,
      items: lines.map((r) => ({ name: t("workDone"), qty: 1, price: r.value, workerId: r.worker.id, commission: commissionFor(r.value), tip: r.tipValue })),
      subtotal: value, discount: 0, total: value, paid: value,
      // The owner sees JazzCash land in their own account, so it is not sent to a separate checking queue.
      payments: [{ method, amount: value, at: editing?.payments[0]?.at ?? at, verification: method === "cash" ? "not_required" : "verified" }],
      status: "paid", createdAt: at, tip: tipValue || undefined,
      visit: earlier ? undefined : answer,
    };
    if (editing) { updateSale(sale); toast.success(t("saved"), { description: `${customer.name} · ${formatPKR(value + tipValue)}` }); onOpenChange(false); return; }
    addSale(sale);
    setLastWorker(lines[0].worker.id);
    const who = `${customer.name} · ${lines.map((r) => r.worker.name).join(" + ")}`;
    // Undo removes the entry, so only those allowed to delete get it.
    if (mayDelete) saleSavedToast(t, sale, voidSale, who);
    else toast.success(t("entrySaved", { a: formatPKR(sale.total) }), { description: who });
    reset(); onOpenChange(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTried(false); }} title={editing ? t("editEntry") : t("newEntry")}>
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
            {!editing && !q && recent.length > 0 && (
              <div className="sm:col-span-2">
                <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("repeatCustomers")}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {recent.map((c) => (
                    <button key={c.id} type="button" onClick={() => pick(c)}
                      className="flex min-h-12 flex-col items-start justify-center rounded-xl border border-gray-200 px-3 py-1.5 text-start hover:border-brand-300 dark:border-gray-700">
                      <span className="w-full truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</span>
                      <span className="num w-full truncate text-xs text-gray-500">{c.phone || `${visits(c.id)}×`}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-gray-500">{t("searchOld")}</p>
              </div>
            )}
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

        <VisitPicker value={earlier ? "repeat" : answer} onChange={setAnswer} earlier={earlier} />

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("whichWorkers")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {workers.map((w) => {
              const on = rows.some((r) => r.workerId === w.id);
              return (
                <button key={w.id} type="button" aria-pressed={on} onClick={() => toggle(w.id)}
                  className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${on ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
                  <Avatar name={w.name} color={w.color} size={28} /><span className="truncate">{w.name}</span>
                </button>
              );
            })}
          </div>
          {tried && !lines.length && <p role="alert" className="mt-1 text-xs text-rose-600">{t("needWorker")}</p>}
        </div>

        {/* Each chosen worker: what they did (amount) and their own tip. */}
        {lines.map((r) => (
          <div key={r.worker.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
            <div className="mb-2 flex items-center gap-2">
              <Avatar name={r.worker.name} color={r.worker.color} size={24} />
              <span className="flex-1 truncate text-sm font-semibold text-gray-900 dark:text-white">{r.worker.name}</span>
              {lines.length > 1 && <button type="button" aria-label={t("cancel")} onClick={() => toggle(r.worker.id)} className="grid size-9 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"><X className="size-4" /></button>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("amount")} error={tried && !r.value ? t("needAmount") : undefined}>
                <Input value={r.amount} onChange={(e) => edit(r.worker.id, { amount: digits(e.target.value).slice(0, 7) })} inputMode="numeric" placeholder="0" className="num text-lg font-semibold" aria-invalid={tried && !r.value} />
              </Field>
              <Field label={t("tipOptional")}>
                <Input value={r.tip} onChange={(e) => edit(r.worker.id, { tip: digits(e.target.value).slice(0, 6) })} inputMode="numeric" placeholder="0" className="num" />
              </Field>
            </div>
            {r.value > 0 && <p className="mt-2 text-xs text-gray-500">{t("workerGets", { w: r.worker.name, c: formatPKR(commissionFor(r.value)), p: COMMISSION_PCT, t: formatPKR(r.tipValue) })}</p>}
          </div>
        ))}

        <PaidFrom incoming value={method} onChange={setMethod} />

        <Button className="min-h-14 w-full" onClick={save}>{t("save")} · {formatPKR(value + tipValue)}</Button>
      </div>
    </BottomSheet>
  );
}
