"use client";
import { useMainAction } from "@/store/mainAction";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { confirmAsk } from "@/components/ui/Confirm";
import { Card, Skeleton } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip, Field, Input, Select } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatPKR } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Service, ServiceCategory } from "@/lib/types";
import { useUi } from "@/store/ui";

const CATS: ServiceCategory[] = ["hair", "beard", "facial", "color", "package"];
const CAT_TONE: Record<ServiceCategory, string> = {
  hair: "from-brand-500 to-violet-500", beard: "from-slate-600 to-slate-800", facial: "from-pink-500 to-rose-500",
  color: "from-amber-500 to-orange-500", package: "from-emerald-500 to-teal-600",
};
export const commissionOf = (s: Service) => (s.commissionType === "percent" ? (s.price * s.commissionValue) / 100 : s.commissionValue);

export function ServicesPage() {
  const t = useT();
  const lang = useUi((s) => s.lang);
  const { data: db } = useDb();
  const { deleteService, saveService } = useMutations();
  const [cat, setCat] = useState<ServiceCategory | "all">("all");
  const [editing, setEditing] = useState<Service | null>(null);
  const [open, setOpen] = useState(false);

  const list = useMemo(() => db?.services.filter((s) => cat === "all" || s.category === cat) ?? [], [db, cat]);
  const name = (s: Service) => (lang === "ur" ? s.nameUr || s.name : s.name);
  const edit = (s: Service | null) => { setEditing(s); setOpen(true); };

  useMainAction(t("addService"), Plus, () => edit(null));
  return (
    <div className="space-y-4">
      <PageHeader title={t("services")} actions={<span className="hidden lg:block"><Button onClick={() => edit(null)}><Plus className="size-5" />{t("addService")}</Button></span>} />
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        <Chip active={cat === "all"} onClick={() => setCat("all")}>{t("all")}</Chip>
        {CATS.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(c as TKey)}</Chip>)}
      </div>

      {!db ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
        : list.length === 0 ? <Card><EmptyState title={t("noData")} /></Card> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((s, i) => {
              const inc = s.includes?.map((id) => db.services.find((x) => x.id === id)).filter(Boolean) as Service[] | undefined;
              const full = inc?.reduce((a, x) => a + x.price, 0) ?? 0;
              return (
                <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}>
                  <Card className="flex h-full flex-col p-4">
                    <div className="flex items-start gap-3">
                      <span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white ${CAT_TONE[s.category]}`}>{s.category === "package" ? <Gift className="size-5" /> : <span className="text-sm font-bold">{s.name[0]}</span>}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900 dark:text-white">{name(s)}</p>
                        <p className="text-xs text-gray-500">{t(s.category as TKey)} · <Clock className="inline size-3" /> <span className="num">{s.durationMin}</span> {t("minutes")}</p>
                      </div>
                      <p className="num text-lg font-bold text-gray-900 dark:text-white">{formatPKR(s.price)}</p>
                    </div>
                    {inc && (
                      <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs dark:bg-emerald-500/10">
                        <p className="text-emerald-800 dark:text-emerald-300">{t("includes")}: {inc.map(name).join(" + ")}</p>
                        {full > s.price && <p className="num mt-1 font-semibold text-emerald-700 dark:text-emerald-300"><s className="font-normal opacity-60">{formatPKR(full)}</s> · {t("saveOff", { n: formatPKR(full - s.price) })}</p>}
                      </div>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                      <p className="num text-xs text-gray-500">{t("commission")}: {s.commissionType === "percent" ? `${s.commissionValue}%` : formatPKR(s.commissionValue)} = {formatPKR(commissionOf(s))}</p>
                      <div className="flex">
                        <button type="button" aria-label={`${t("editService")} ${s.name}`} onClick={() => edit(s)} className="flex min-h-11 items-center gap-1.5 px-3 text-sm font-medium rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"><Pencil className="size-5" /><span>{t("edit")}</span></button>
                        <button type="button" aria-label={`${t("delete")} ${s.name}`} onClick={async () => { if (!(await confirmAsk({ title: t("askDeleteService"), body: `${s.name} · ${formatPKR(s.price)}`, yes: t("yesDelete") }))) return; deleteService(s.id); toast(`${s.name} · ${t("deleted")}`, { action: { label: t("undo"), onClick: () => { saveService(s); toast.success(t("restoredOk")); } } }); }} className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-gray-600 hover:bg-rose-50 hover:text-rose-600 dark:text-gray-300 dark:hover:bg-rose-500/10"><Trash2 className="size-5" /><span className="hidden sm:inline">{t("delete")}</span></button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      {db && <ServiceForm open={open} onOpenChange={setOpen} service={editing} all={db.services} />}
    </div>
  );
}

const schema = z.object({
  name: z.string().trim().min(2), nameUr: z.string().optional(),
  category: z.enum(["hair", "beard", "facial", "color", "package"]),
  price: z.coerce.number().int().min(0), durationMin: z.coerce.number().int().min(5).max(480),
  commissionType: z.enum(["percent", "fixed"]), commissionValue: z.coerce.number().min(0),
  includes: z.array(z.string()),
}).refine((v) => v.commissionType !== "percent" || v.commissionValue <= 100, { path: ["commissionValue"], message: "Max 100%" })
  .refine((v) => v.category !== "package" || v.includes.length >= 2, { path: ["includes"], message: "Pick at least 2 services" });
type FormIn = z.input<typeof schema>; type FormOut = z.output<typeof schema>;

function ServiceForm({ open, onOpenChange, service, all }: { open: boolean; onOpenChange: (o: boolean) => void; service: Service | null; all: Service[] }) {
  const t = useT();
  const { saveService } = useMutations();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    values: service
      ? { name: service.name, nameUr: service.nameUr, category: service.category, price: service.price, durationMin: service.durationMin, commissionType: service.commissionType, commissionValue: service.commissionValue, includes: service.includes ?? [] }
      : { name: "", nameUr: "", category: "hair", price: 500, durationMin: 30, commissionType: "percent", commissionValue: 40, includes: [] },
  });
  const isPkg = watch("category") === "package";
  const submit = (v: FormOut) => {
    saveService({ id: service?.id ?? uid("s"), name: v.name, nameUr: v.nameUr ?? "", category: v.category, price: v.price, durationMin: v.durationMin, commissionType: v.commissionType, commissionValue: v.commissionValue, includes: v.category === "package" ? v.includes : undefined });
    toast.success(`${t("saved")}: ${v.name}`); onOpenChange(false);
  };
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={service ? t("editService") : t("addService")}>
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label={t("name")} error={errors.name?.message}><Input {...register("name")} /></Field>
        <Field label={t("nameUrdu")}><Input dir="rtl" {...register("nameUr")} /></Field>
        <Field label={t("category")}><Select {...register("category")}>{CATS.map((c) => <option key={c} value={c}>{t(c as TKey)}</option>)}</Select></Field>
        <Field label={`${t("price")} (Rs)`} error={errors.price?.message}><Input type="number" inputMode="numeric" {...register("price")} /></Field>
        <Field label={`${t("duration")} (${t("minutes")})`} error={errors.durationMin?.message}><Input type="number" inputMode="numeric" {...register("durationMin")} /></Field>
        <Field label={t("commissionType")}><Select {...register("commissionType")}><option value="percent">{t("percent")} (%)</option><option value="fixed">{t("fixed")} (Rs)</option></Select></Field>
        <Field label={t("commission")} error={errors.commissionValue?.message}><Input type="number" inputMode="decimal" {...register("commissionValue")} /></Field>
        {isPkg && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">{t("includes")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {all.filter((s) => s.category !== "package").map((s) => (
                <label key={s.id} className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-gray-700">
                  <input type="checkbox" value={s.id} className="size-4 accent-brand-500" {...register("includes")} />{s.name}
                </label>
              ))}
            </div>
            {errors.includes && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.includes.message}</p>}
          </fieldset>
        )}
        <div className="flex gap-3 sm:col-span-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1">{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
