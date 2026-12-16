"use client";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useMutations } from "@/lib/api";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";
import { ymd } from "@/lib/workers";
import { PaidFrom, type OutMethod } from "./PaidFrom";

/** A worker takes money early (e.g. Rs 3,000 urgent). It is cut from what the shop pays them next. */
export function MoneyTakenForm({ db, open, onOpenChange, workerId: preset }: { db: Db; open: boolean; onOpenChange: (o: boolean) => void; workerId?: string }) {
  const t = useT();
  const { addAdvance } = useMutations();
  const [picked, setPicked] = useState<string>();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<OutMethod>("cash");
  const workers = db.workers.filter((w) => w.active);
  const workerId = picked ?? preset;
  const worker = workers.find((w) => w.id === workerId);
  const value = Number(amount) || 0;

  const close = (o: boolean) => { onOpenChange(o); if (!o) { setPicked(undefined); setAmount(""); setNote(""); setMethod("cash"); } };
  const save = () => {
    if (!worker || !value) return;
    addAdvance({ id: uid("ad"), workerId: worker.id, amount: value, date: ymd(new Date()), note: note.trim() || undefined, method });
    toast.success(`${worker.name} · ${formatPKR(value)}`);
    close(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={close} title={t("workerTookMoney")}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {workers.map((w) => (
            <button key={w.id} type="button" aria-pressed={workerId === w.id} onClick={() => setPicked(w.id)}
              className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${workerId === w.id ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
              <Avatar name={w.name} color={w.color} size={28} /><span className="truncate">{w.name}</span>
            </button>
          ))}
        </div>
        <Field label={t("amount")}>
          <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))} inputMode="numeric" placeholder="3000" className="num text-lg font-semibold" />
        </Field>
        <PaidFrom value={method} onChange={setMethod} />
        <Field label={t("reasonOpt")}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button className="min-h-14 w-full" disabled={!worker || !value} onClick={save}>{t("save")} · {formatPKR(value)}</Button>
      </div>
    </BottomSheet>
  );
}
