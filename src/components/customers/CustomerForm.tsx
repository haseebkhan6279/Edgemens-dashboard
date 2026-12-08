"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input, Select, Textarea } from "@/components/ui/Form";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatPhone, PK_PHONE_REGEX } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Customer } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters"),
  phone: z.string().trim().regex(PK_PHONE_REGEX, "Use 03XX-XXXXXXX"),
  whatsapp: z.string().trim().regex(PK_PHONE_REGEX, "Use 03XX-XXXXXXX").or(z.literal("")),
  gender: z.enum(["male", "female"]),
  dob: z.string().optional(),
  preferredWorkerId: z.string().optional(),
  tag: z.enum(["vip", "regular", "new"]),
  notes: z.string().max(500).optional(),
});
type FormValues = z.infer<typeof schema>;

export function CustomerForm({ open, onOpenChange, customer, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; customer?: Customer; onSaved?: (c: Customer) => void }) {
  const t = useT();
  const { data: db } = useDb();
  const { saveCustomer } = useMutations();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: customer
      ? { name: customer.name, phone: customer.phone, whatsapp: customer.whatsapp === customer.phone ? "" : customer.whatsapp, gender: customer.gender, dob: customer.dob ?? "", preferredWorkerId: customer.preferredWorkerId ?? "", tag: customer.tag, notes: customer.notes ?? "" }
      : { name: "", phone: "", whatsapp: "", gender: "male", dob: "", preferredWorkerId: "", tag: "new", notes: "" },
  });

  const submit = (v: FormValues) => {
    const phone = formatPhone(v.phone);
    if (db?.customers.some((c) => c.id !== customer?.id && c.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""))) {
      toast.error("A customer with this phone already exists"); return;
    }
    const c: Customer = {
      id: customer?.id ?? uid("c"), loyaltyPoints: customer?.loyaltyPoints ?? 0, createdAt: customer?.createdAt ?? new Date().toISOString(),
      name: v.name, phone, whatsapp: v.whatsapp ? formatPhone(v.whatsapp) : phone, gender: v.gender, dob: v.dob || undefined,
      preferredWorkerId: v.preferredWorkerId || undefined, tag: v.tag, notes: v.notes || undefined,
    };
    saveCustomer(c); toast.success(`${t("saved")}: ${c.name}`);
    onSaved?.(c); onOpenChange(false); reset();
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={customer ? t("editCustomer") : t("addCustomer")}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2"><Field label={t("name")} error={errors.name?.message}><Input autoComplete="name" aria-invalid={!!errors.name} {...register("name")} /></Field></div>
        <Field label={t("phone")} error={errors.phone?.message}><Input inputMode="tel" placeholder="0300-1234567" aria-invalid={!!errors.phone} {...register("phone")} /></Field>
        <Field label={t("whatsapp")} error={errors.whatsapp?.message} hint={t("sameAsPhone")}><Input inputMode="tel" placeholder="0300-1234567" {...register("whatsapp")} /></Field>
        <Field label={t("gender")}><Select {...register("gender")}><option value="male">{t("male")}</option><option value="female">{t("female")}</option></Select></Field>
        <Field label={t("dob")}><Input type="date" {...register("dob")} /></Field>
        <Field label={t("preferredWorker")}>
          <Select {...register("preferredWorkerId")}><option value="">{t("none")}</option>{db?.workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
        </Field>
        <Field label={t("tag")}><Select {...register("tag")}><option value="new">{t("new")}</option><option value="regular">{t("regular")}</option><option value="vip">{t("vip")}</option></Select></Field>
        <div className="sm:col-span-2"><Field label={t("notes")}><Textarea placeholder="Hair type, style preferences…" {...register("notes")} /></Field></div>
        <div className="flex gap-3 sm:col-span-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1">{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
