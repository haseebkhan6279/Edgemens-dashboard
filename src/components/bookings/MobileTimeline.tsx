"use client";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Booking, Db } from "@/lib/types";
import { addDays, bookingsOn, sameDay } from "./utils";

export function DateStrip({ day, now, onPick, db }: { day: Date; now: Date; onPick: (d: Date) => void; db: Db }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(now, i - 3));
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {days.map((d) => {
        const sel = sameDay(d, day), today = sameDay(d, now);
        const count = bookingsOn(db, d).filter((b) => b.status !== "cancelled").length;
        return (
          <button key={d.toISOString()} type="button" onClick={() => onPick(d)} aria-pressed={sel}
            className={`flex min-h-[72px] w-14 shrink-0 flex-col items-center justify-center rounded-2xl border transition ${sel ? "border-brand-500 bg-brand-500 text-white shadow-lift" : "border-gray-200 bg-white text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>
            <span className={`text-[11px] ${sel ? "text-white/80" : "text-gray-500"}`}>{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
            <span className="num text-lg font-semibold">{d.getDate()}</span>
            <span className={`num mt-0.5 h-1.5 ${count ? "" : "invisible"} text-[10px] leading-none ${sel ? "text-white/90" : today ? "text-brand-600" : "text-gray-400"}`}>{count}•</span>
          </button>
        );
      })}
    </div>
  );
}

export function MobileTimeline({ db, day, onSelect }: { db: Db; day: Date; onSelect: (b: Booking) => void }) {
  const t = useT();
  const list = bookingsOn(db, day);
  if (!list.length) return <Card><EmptyState title={t("noBookings")} /></Card>;
  return (
    <ol className="relative space-y-3 border-s-2 border-dashed border-gray-200 ps-4 dark:border-gray-800">
      {list.map((b, i) => {
        const w = db.workers.find((x) => x.id === b.workerId)!;
        const c = db.customers.find((x) => x.id === b.customerId);
        const svcs = db.services.filter((x) => b.serviceIds.includes(x.id));
        return (
          <motion.li key={b.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="relative">
            <span className="absolute -start-[23px] top-5 size-3 rounded-full ring-4 ring-gray-50 dark:ring-gray-950" style={{ background: w.color }} aria-hidden />
            <button type="button" onClick={() => onSelect(b)} className="w-full rounded-2xl border border-gray-200/80 bg-white p-4 text-start shadow-soft active:scale-[.99] dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between gap-2">
                <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatTime(b.start)} – {formatTime(b.end)}</p>
                <StatusBadge status={b.status} />
              </div>
              <p className="mt-1 font-medium text-gray-900 dark:text-white">{c?.name ?? t("walkIn")}</p>
              <p className="text-sm text-gray-500">{svcs.map((s) => s.name).join(", ")}</p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300"><span className="size-2 rounded-full" style={{ background: w.color }} />{w.name}</span>
                <span className="num font-medium text-gray-700 dark:text-gray-200">{formatPKR(svcs.reduce((a, s) => a + s.price, 0))}</span>
              </div>
            </button>
          </motion.li>
        );
      })}
    </ol>
  );
}
