"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Play, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Field, Select } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { uid, useMutations } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";
import { durationOf, nextFree, promptCharge, sameDay } from "./utils";
import { useRouter } from "next/navigation";

/** Live walk-in waiting list for today. Each walk-in is a booking with walkIn = true. */
export function WalkInQueue({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { setBookingStatus, saveBooking } = useMutations();
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ customerId: "", serviceId: "s1", workerId: "any" });

  const queue = db.bookings
    .filter((b) => b.walkIn && sameDay(new Date(b.start), now) && (b.status === "booked" || b.status === "in_progress"))
    .sort((a, b) => (a.status === b.status ? a.start.localeCompare(b.start) : a.status === "in_progress" ? -1 : 1));
  const servedToday = db.bookings.filter((b) => b.walkIn && sameDay(new Date(b.start), now) && b.status === "completed").length;

  const add = () => {
    const mins = durationOf(db, [form.serviceId]);
    const candidates = form.workerId === "any" ? db.workers.filter((w) => w.active && w.commissionPct > 0) : db.workers.filter((w) => w.id === form.workerId);
    const best = candidates.map((w) => ({ w, at: nextFree(db, w.id, now, mins) })).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
    if (!best) return;
    saveBooking({ id: uid("b"), customerId: form.customerId || db.customers[0].id, workerId: best.w.id, serviceIds: [form.serviceId], start: best.at.toISOString(), end: new Date(best.at.getTime() + mins * 60000).toISOString(), status: "booked", walkIn: true });
    toast.success(`${best.w.name} · ${formatTime(best.at)}`); setAddOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t("waiting")} value={queue.filter((b) => b.status === "booked").length} tone="text-amber-600" />
        <Stat label={t("in_progress")} value={queue.filter((b) => b.status === "in_progress").length} tone="text-brand-600" />
        <Stat label={t("completed")} value={servedToday} tone="text-emerald-600" />
      </div>
      <Button className="w-full sm:w-auto" onClick={() => setAddOpen(true)}><UserPlus className="size-4" />{t("addWalkIn")}</Button>

      {queue.length === 0 ? <Card><EmptyState title={t("noData")} /></Card> : (
        <ol className="space-y-3">
          <AnimatePresence initial={false}>
            {queue.map((b, i) => {
              const c = db.customers.find((x) => x.id === b.customerId);
              const w = db.workers.find((x) => x.id === b.workerId)!;
              const wait = Math.max(0, Math.round((new Date(b.start).getTime() - now.getTime()) / 60000));
              return (
                <motion.li key={b.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}>
                  <Card className="flex flex-wrap items-center gap-3 p-4">
                    <span className="num grid size-11 place-items-center rounded-xl bg-gray-100 text-lg font-bold text-gray-700 dark:bg-gray-800 dark:text-gray-200">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900 dark:text-white">{c?.name ?? t("walkIn")}</p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-gray-500">
                        <Avatar name={w.name} color={w.color} size={18} />{w.name} · {db.services.find((s) => s.id === b.serviceIds[0])?.name}
                      </p>
                    </div>
                    <div className="text-end">
                      <StatusBadge status={b.status} />
                      {b.status === "booked" && <p className="num mt-1 text-xs text-gray-500">{wait ? t("estWait", { n: wait }) : formatTime(b.start)}</p>}
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      {b.status === "booked"
                        ? <Button className="flex-1" onClick={() => setBookingStatus(b.id, "in_progress")}><Play className="size-4" />{t("start")}</Button>
                        : <Button className="flex-1 !bg-emerald-500 hover:!bg-emerald-600" onClick={() => { setBookingStatus(b.id, "completed"); promptCharge(db, b, (h) => router.push(h), t("completed"), t("charge")); }}><Check className="size-4" />{t("done")}</Button>}
                      <Button variant="outline" aria-label={t("cancel")} onClick={() => setBookingStatus(b.id, "cancelled")}><X className="size-5" /><span>{t("cancel")}</span></Button>
                    </div>
                  </Card>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}

      <BottomSheet open={addOpen} onOpenChange={setAddOpen} title={t("addWalkIn")}>
        <div className="space-y-4">
          <Field label={t("customer")}>
            <Select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
              <option value="">{t("walkIn")}</option>
              {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label={t("service")}>
            <Select value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })}>
              {db.services.filter((s) => s.category !== "package").map((s) => <option key={s.id} value={s.id}>{s.name} · {s.durationMin} {t("minutes")}</option>)}
            </Select>
          </Field>
          <Field label={t("worker")}>
            <Select value={form.workerId} onChange={(e) => setForm({ ...form, workerId: e.target.value })}>
              <option value="any">{t("anyWorker")}</option>
              {db.workers.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name} · free {formatTime(nextFree(db, w.id, now, durationOf(db, [form.serviceId])))}</option>)}
            </Select>
          </Field>
          <Button className="w-full" onClick={add}>{t("addWalkIn")}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <Card className="p-3 text-center sm:p-4"><p className={`num text-2xl font-bold ${tone}`}>{value}</p><p className="text-xs text-gray-500">{label}</p></Card>;
}
