"use client";
import { SHOP } from "@/lib/shop";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input, Select } from "@/components/ui/Form";
import { WORKER_COLORS } from "@/lib/mock/seed";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatPhone, PK_PHONE_REGEX } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Worker } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().regex(PK_PHONE_REGEX, "Use 03XX-XXXXXXX"),
  cnic: z.string().trim().regex(/^\d{5}-\d{7}-\d$/, "Use 35202-1234567-1"),
  role: z.string().trim().min(2),
  joinedAt: z.string().min(1),
  salaryType: z.enum(["fixed", "commission", "fixed_commission"]),
  fixedSalary: z.coerce.number().int().min(0),
  commissionPct: z.coerce.number().min(0).max(100),
  active: z.boolean(),
}).refine((v) => v.salaryType === "commission" || v.fixedSalary > 0, { path: ["fixedSalary"], message: "Enter the fixed salary" })
  .refine((v) => v.salaryType === "fixed" || v.commissionPct > 0, { path: ["commissionPct"], message: "Enter commission %" });
type In = z.input<typeof schema>; type Out = z.output<typeof schema>;

export function WorkerForm({ open, onOpenChange, worker }: { open: boolean; onOpenChange: (o: boolean) => void; worker?: Worker }) {
  const t = useT();
  const { data: db } = useDb();
  const { saveWorker } = useMutations();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    values: worker
      ? { name: worker.name, phone: worker.phone, cnic: worker.cnic, role: worker.role, joinedAt: worker.joinedAt, salaryType: worker.salaryType, fixedSalary: worker.fixedSalary, commissionPct: worker.commissionPct, active: worker.active }
      : { name: "", phone: "", cnic: "", role: "Barber", joinedAt: new Date().toISOString().slice(0, 10), salaryType: "commission", fixedSalary: 0, commissionPct: SHOP.defaultCommissionPct, active: true },
  });
  const st = watch("salaryType");
  const submit = (v: Out) => {
    const color = worker?.color ?? WORKER_COLORS[(db?.workers.length ?? 0) % WORKER_COLORS.length];
    saveWorker({ id: worker?.id ?? uid("w"), color, ...v, phone: formatPhone(v.phone), fixedSalary: v.salaryType === "commission" ? 0 : v.fixedSalary, commissionPct: v.salaryType === "fixed" ? 0 : v.commissionPct });
    toast.success(`${t("saved")}: ${v.name}`); onOpenChange(false);
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={worker ? t("editWorker") : t("addWorker")}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label={t("name")} error={errors.name?.message}><Input {...register("name")} /></Field>
        <Field label={t("role")} error={errors.role?.message}><Input {...register("role")} /></Field>
        <Field label={t("phone")} error={errors.phone?.message}><Input inputMode="tel" placeholder="0300-1234567" {...register("phone")} /></Field>
        <Field label={t("cnic")} error={errors.cnic?.message}><Input inputMode="numeric" placeholder="35202-1234567-1" {...register("cnic")} /></Field>
        <Field label={t("joiningDate")}><Input type="date" {...register("joinedAt")} /></Field>
        <Field label={t("salaryType")}>
          <Select {...register("salaryType")}>{(["fixed", "commission", "fixed_commission"] as const).map((s) => <option key={s} value={s}>{t(`salary_${s}` as TKey)}</option>)}</Select>
        </Field>
        {st !== "commission" && <Field label={`${t("fixedSalary")} (Rs / month)`} error={errors.fixedSalary?.message}><Input type="number" inputMode="numeric" {...register("fixedSalary")} /></Field>}
        {st !== "fixed" && <Field label={t("commissionPct")} error={errors.commissionPct?.message} hint="Default; each service can set its own"><Input type="number" inputMode="decimal" {...register("commissionPct")} /></Field>}
        <label className="flex min-h-11 items-center gap-3 sm:col-span-2"><input type="checkbox" className="size-5 accent-brand-500" {...register("active")} /><span className="text-sm font-medium">{t("active")}</span></label>
        <div className="flex gap-3 sm:col-span-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1">{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
