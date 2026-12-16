"use client";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input } from "@/components/ui/Form";
import { uid, useMutations } from "@/lib/api";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { PaidFrom, type OutMethod } from "./PaidFrom";

/** The owner takes money out of the shop for themselves: from the cash drawer or JazzCash. Not a shop expense. */
export function OwnerTookForm({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const { saveExpense } = useMutations();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<OutMethod>("cash");
  const value = Number(amount) || 0;

  const close = (o: boolean) => { onOpenChange(o); if (!o) { setAmount(""); setNote(""); setMethod("cash"); } };
  const save = () => {
    if (!value) return;
    saveExpense({ id: uid("e"), category: "owner_took", amount: value, date: new Date().toISOString(), method, note: note.trim() || undefined, recurring: false });
    toast.success(t("ownerTookHint", { a: formatPKR(value) }));
    close(false);
  };

  return (
    <BottomSheet open={open} onOpenChange={close} title={t("ownerTookMoney")}>
      <div className="space-y-4">
        <Field label={t("amount")}>
          <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))} inputMode="numeric" placeholder="0" autoFocus className="num text-lg font-semibold" />
        </Field>
        <PaidFrom value={method} onChange={setMethod} />
        <Field label={t("reasonOpt")}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button className="min-h-14 w-full" disabled={!value} onClick={save}>{t("save")} · {formatPKR(value)}</Button>
      </div>
    </BottomSheet>
  );
}
