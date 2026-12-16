"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { confirmAsk } from "@/components/ui/Confirm";
import { Button, DateInput, Field, Input } from "@/components/ui/Form";
import { readImage } from "@/components/pos/PaymentSheet";
import { uid, useMutations } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Expense } from "@/lib/types";
import { PaidFrom } from "@/components/simple/PaidFrom";
import { ymd } from "@/lib/workers";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { can } from "@/lib/permissions";
import { CAT_ICON, EXPENSE_CATEGORIES } from "./meta";

const schema = z.object({
  amount: z.coerce.number().int().positive("Enter an amount"),
  category: z.enum(["rent", "electricity", "gas", "water", "internet", "supplies", "salaries", "maintenance", "tea_misc", "other", "owner_took"]),
  date: z.string().min(1),
  method: z.enum(["cash", "jazzcash", "easypaisa", "bank", "card"]),
  note: z.string().max(200).optional(),
});
type In = z.input<typeof schema>; type Out = z.output<typeof schema>;

export function ExpenseForm({ open, onOpenChange, expense }: { open: boolean; onOpenChange: (o: boolean) => void; expense?: Expense }) {
  const t = useT();
  const { saveExpense, deleteExpense } = useMutations();
  const mayDelete = can.deleteEntries(useCurrentUser()?.role ?? "owner");
  const remove = async (e: Expense) => {
    if (!(await confirmAsk({ title: t("askDeleteExpense"), body: `${t(e.category as TKey)} · ${formatPKR(e.amount)}`, yes: t("yesDelete") }))) return;
    deleteExpense(e.id); onOpenChange(false);
    toast(t("deleted"), { action: { label: t("undo"), onClick: () => { saveExpense(e); toast.success(t("restoredOk")); } } });
  };
  const [photo, setPhoto] = useState<string | undefined>();
  const [photoFor, setPhotoFor] = useState<string | undefined>();
  // Reset the photo when a different expense is opened.
  const key = expense?.id ?? "new";
  if (photoFor !== key) { setPhotoFor(key); setPhoto(expense?.receiptUrl); }

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    values: expense
      ? { amount: expense.amount, category: expense.category, date: expense.date.slice(0, 10), method: expense.method, note: expense.note ?? "" }
      : { amount: "", category: "tea_misc", date: ymd(new Date()), method: "cash", note: "" },
  });
  const date = watch("date");
  const category = watch("category");
  const submit = (v: Out) => {
    const [y, m, d] = v.date.split("-").map(Number);
    saveExpense({ id: expense?.id ?? uid("e"), ...v, date: new Date(y, m - 1, d, 12).toISOString(), note: v.note || undefined, recurring: expense?.recurring ?? false, receiptUrl: photo });
    toast.success(`${t("saved")} · ${formatPKR(v.amount)}`); onOpenChange(false);
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={expense ? t("editExpense") : t("addExpense")}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {/* Every kind of spending as a big tile (rent, bills, daily chai/khana…): one tap, no dropdown. */}
        <div className="grid grid-cols-3 gap-2 sm:col-span-2 sm:grid-cols-5" role="radiogroup" aria-label={t("category")}>
          {EXPENSE_CATEGORIES.map((c) => {
            const Icon = CAT_ICON[c];
            return (
              <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => setValue("category", c)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-center text-xs font-medium transition active:scale-95 ${category === c ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
                <Icon className="size-5" />{t(c as TKey)}
              </button>
            );
          })}
        </div>
        <div className="sm:col-span-2"><Field label={`${t("amount")} (Rs)`} error={errors.amount?.message}><Input type="number" inputMode="numeric" min={1} placeholder="0" autoFocus className="num text-xl font-semibold" {...register("amount")} /></Field></div>
        <div className="sm:col-span-2"><PaidFrom value={watch("method") === "jazzcash" ? "jazzcash" : "cash"} onChange={(m) => setValue("method", m)} /></div>
        <Field label={t("date")}><DateInput display={date ? formatDate(`${date}T12:00:00`) : ""} {...register("date")} /></Field>
        <Field label={t("note")}><Input placeholder="e.g. LESCO bill, chai for staff" {...register("note")} /></Field>
        <div className="sm:col-span-2">
          <Field label={t("receiptPhoto")}>
            <span className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gray-300 px-3 text-sm text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5">
              {photo ? <img src={photo} alt="" className="size-10 rounded object-cover" /> : <ImagePlus className="size-5" />}
              {photo ? "✓" : t("upload")}
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await readImage(f)); }} />
            </span>
          </Field>
        </div>
        <div className="flex gap-3 sm:col-span-2">
          {expense && mayDelete && <Button variant="outline" className="text-rose-600" onClick={() => remove(expense)}><Trash2 className="size-5" />{t("delete")}</Button>}
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1">{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
