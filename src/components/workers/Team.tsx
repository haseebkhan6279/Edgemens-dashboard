"use client";
import { Pencil, Phone } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/PageHeader";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Db, Worker } from "@/lib/types";
import { monthBounds, workerPeriod, ymd } from "@/lib/workers";
import { WorkerForm } from "./WorkerForm";

export function Team({ db, now, formOpen, setFormOpen }: { db: Db; now: Date; formOpen: boolean; setFormOpen: (o: boolean) => void }) {
  const t = useT();
  const [editing, setEditing] = useState<Worker>();
  const m = monthBounds(now);
  const today = ymd(now);
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.workers.map((w) => {
          const p = workerPeriod(db, w, m.start, m.end);
          const att = db.attendance.find((a) => a.workerId === w.id && a.date === today);
          const leave = db.leaves.some((l) => l.workerId === w.id && today >= l.from && today <= l.to);
          const state = leave ? { k: "onLeave", c: "bg-amber-500" } : att?.checkIn && !att.checkOut ? { k: "present", c: "bg-emerald-500" } : att?.checkOut ? { k: "done", c: "bg-gray-400" } : { k: "notIn", c: "bg-gray-300" };
          return (
            <li key={w.id}>
              <Card className={`p-4 ${w.active ? "" : "opacity-60"}`}>
                <div className="flex items-start gap-3">
                  <span className="relative"><Avatar name={w.name} color={w.color} size={52} /><span className={`absolute end-0 bottom-0 size-3.5 rounded-full ring-2 ring-white dark:ring-gray-900 ${state.c}`} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">{w.name}</p>
                    <p className="text-sm text-gray-500">{w.role} · {t(`salary_${w.salaryType}` as TKey)}</p>
                    <p className="num text-xs text-gray-500">{t(state.k as TKey)}{att?.checkIn && !leave ? ` · ${formatTime(att.checkIn)}` : ""}</p>
                  </div>
                  <button type="button" aria-label={`${t("editWorker")} ${w.name}`} onClick={() => { setEditing(w); setFormOpen(true); }} className="flex min-h-12 items-center gap-1.5 px-3 text-sm font-medium rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"><Pencil className="size-5" /><span>{t("edit")}</span></button>
                </div>
                <dl className="num mt-4 grid grid-cols-3 gap-2 rounded-xl bg-gray-50 p-3 text-center dark:bg-gray-800/60">
                  <div><dt className="text-[11px] text-gray-500">{t("servicesDone")}</dt><dd className="font-semibold text-gray-900 dark:text-white">{p.services}</dd></div>
                  <div><dt className="text-[11px] text-gray-500">{t("revenue")}</dt><dd className="font-semibold text-gray-900 dark:text-white">{formatPKR(p.revenue)}</dd></div>
                  <div><dt className="text-[11px] text-gray-500">{t("netPayable")}</dt><dd className="font-semibold text-brand-600 dark:text-brand-300">{formatPKR(p.net)}</dd></div>
                </dl>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                  <span className="num">{t("since")} {formatDate(w.joinedAt)} · {w.cnic}</span>
                  <a href={`tel:${w.phone.replace(/\D/g, "")}`} aria-label={`${t("call")} ${w.name}`} className="grid size-11 place-items-center rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"><Phone className="size-4" /></a>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <WorkerForm open={formOpen} onOpenChange={(o) => { setFormOpen(o); if (!o) setEditing(undefined); }} worker={editing} />
    </>
  );
}
