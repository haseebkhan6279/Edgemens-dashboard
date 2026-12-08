"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, Field, Input, Select } from "@/components/ui/Form";
import { ClashError, findClash, uid, useDb, useMutations } from "@/lib/api";
import { formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Booking, BookingStatus } from "@/lib/types";
import { durationOf, fromInputs, promptCharge, SLOTS, toDateInput, toTimeInput } from "./utils";
import { useRouter } from "next/navigation";
import { useUi } from "@/store/ui";

const STATUSES: BookingStatus[] = ["booked", "in_progress", "completed", "cancelled", "no_show"];
const schema = z.object({
  customerId: z.string().min(1, "Select a customer"),
  serviceIds: z.array(z.string()).min(1, "Select at least one service"),
  workerId: z.string().min(1, "Select a worker"),
  date: z.string().min(1), time: z.string().min(1),
  status: z.enum(["booked", "in_progress", "completed", "cancelled", "no_show"]),
});
type V = z.infer<typeof schema>;

export function BookingForm({ open, onOpenChange, booking, defaults }: {
  open: boolean; onOpenChange: (o: boolean) => void; booking?: Booking; defaults?: { date?: Date; customerId?: string; workerId?: string };
}) {
  const t = useT();
  const { data: db } = useDb();
  const router = useRouter();
  const lastWorker = useUi((s) => s.lastWorkerId);
  const setLastWorker = useUi((s) => s.setLastWorker);
  const { saveBooking } = useMutations();
  const { register, handleSubmit, control, watch, reset, formState: { errors } } = useForm<V>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!open) return;
    const d = booking ? new Date(booking.start) : defaults?.date ?? new Date();
    const c = db?.customers.find((x) => x.id === (booking?.customerId ?? defaults?.customerId));
    reset({
      customerId: c?.id ?? "", serviceIds: booking?.serviceIds ?? [],
      workerId: booking?.workerId ?? defaults?.workerId ?? c?.preferredWorkerId ?? lastWorker ?? "",
      date: toDateInput(d), time: booking ? toTimeInput(d) : SLOTS.find((s) => s >= toTimeInput(d)) ?? SLOTS[0],
      status: booking?.status ?? "booked",
    });
  }, [open, booking, defaults, db, reset, lastWorker]);

  const v = watch();
  const live = useMemo(() => {
    if (!db || !v.workerId || !v.date || !v.time || !v.serviceIds?.length) return null;
    const start = fromInputs(v.date, v.time);
    const mins = durationOf(db, v.serviceIds);
    const end = new Date(start.getTime() + mins * 60000);
    const price = v.serviceIds.reduce((a, id) => a + (db.services.find((s) => s.id === id)?.price ?? 0), 0);
    const clash = ["booked", "in_progress", "completed"].includes(v.status) ? findClash(db, { id: booking?.id, workerId: v.workerId, start: start.toISOString(), end: end.toISOString() }) : undefined;
    return { start, end, mins, price, clash };
  }, [db, v.workerId, v.date, v.time, v.serviceIds, v.status, booking?.id]);

  if (!db) return null;
  const workerName = (id: string) => db.workers.find((w) => w.id === id)?.name ?? "";

  const submit = (val: V) => {
    const start = fromInputs(val.date, val.time);
    const end = new Date(start.getTime() + durationOf(db, val.serviceIds) * 60000);
    try {
      const id = booking?.id ?? uid("b");
      setLastWorker(val.workerId);
      saveBooking({ id, customerId: val.customerId, workerId: val.workerId, serviceIds: val.serviceIds, start: start.toISOString(), end: end.toISOString(), status: val.status, walkIn: booking?.walkIn ?? false, saleId: booking?.saleId });
      onOpenChange(false);
      if (val.status === "completed" && !booking?.saleId && db) promptCharge(db, { id, serviceIds: val.serviceIds }, (h) => router.push(h), t("completed"), t("charge"));
      else toast.success(t("saved"));
    } catch (e) {
      if (e instanceof ClashError) toast.error(t("doubleBooked", { w: workerName(val.workerId), t: formatTime(e.clash.start) }));
      else throw e;
    }
  };

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={booking ? t("bookings") : t("newBooking")}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Field label={t("customer")} error={errors.customerId?.message}>
          <Select aria-invalid={!!errors.customerId} {...register("customerId")}>
            <option value="">—</option>
            {[...db.customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
          </Select>
        </Field>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">{t("services")}</legend>
          <Controller control={control} name="serviceIds" render={({ field }) => (
            <div className="flex flex-wrap gap-2">
              {db.services.map((s) => {
                const on = field.value?.includes(s.id);
                return (
                  <button key={s.id} type="button" aria-pressed={on}
                    onClick={() => field.onChange(on ? field.value.filter((x) => x !== s.id) : [...(field.value ?? []), s.id])}
                    className={`min-h-11 rounded-xl border px-3 text-sm transition ${on ? "border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-300"}`}>
                    {s.name} <span className="num text-xs opacity-70">{formatPKR(s.price)}</span>
                  </button>
                );
              })}
            </div>
          )} />
          {errors.serviceIds && <p role="alert" className="mt-1 text-xs text-rose-600">{errors.serviceIds.message}</p>}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label={t("worker")} error={errors.workerId?.message}>
              <Select {...register("workerId")}><option value="">—</option>{db.workers.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name} · {w.role}</option>)}</Select>
            </Field>
          </div>
          <Field label={t("date")}><Input type="date" {...register("date")} /></Field>
          <Field label={t("time")}><Select {...register("time")}>{SLOTS.map((s) => <option key={s} value={s}>{formatTime(fromInputs("2026-01-01", s))}</option>)}</Select></Field>
          {booking && (
            <div className="col-span-2"><Field label={t("status")}><Select {...register("status")}>{STATUSES.map((s) => <option key={s} value={s}>{t(s as TKey)}</option>)}</Select></Field></div>
          )}
        </div>

        {live && (
          <div className={`flex items-start gap-2 rounded-xl p-3 text-sm ${live.clash ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"}`} role="status">
            {live.clash ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
            <p className="num">
              {live.clash
                ? t("doubleBooked", { w: workerName(v.workerId), t: `${formatTime(live.clash.start)}–${formatTime(live.clash.end)}` })
                : `${formatTime(live.start)} – ${formatTime(live.end)} · ${live.mins} ${t("minutes")} · ${formatPKR(live.price)}`}
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" className="flex-1" disabled={!!live?.clash}>{t("save")}</Button>
        </div>
      </form>
    </BottomSheet>
  );
}
