"use client";
import { LogIn, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { useMutations } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";
import { ymd } from "@/lib/workers";

type Cell = "present" | "onLeave" | "absent" | "future";
const CELL: Record<Cell, string> = {
  present: "bg-emerald-500", onLeave: "bg-amber-400", absent: "bg-gray-200 dark:bg-gray-700", future: "bg-transparent ring-1 ring-inset ring-gray-200 dark:ring-gray-800",
};

export function AttendanceBoard({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { checkIn, checkOut } = useMutations();
  const today = ymd(now);
  const workers = db.workers.filter((w) => w.active);
  const days = Array.from({ length: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() }, (_, i) => new Date(now.getFullYear(), now.getMonth(), i + 1));
  const cell = (wid: string, d: Date): Cell => {
    const k = ymd(d);
    if (db.leaves.some((l) => l.workerId === wid && k >= l.from && k <= l.to)) return "onLeave";
    if (k > today) return "future";
    return db.attendance.some((a) => a.workerId === wid && a.date === k && a.checkIn) ? "present" : "absent";
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("today")} · <span className="num">{formatDate(now)}</span></h2>
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {workers.map((w) => {
            const a = db.attendance.find((x) => x.workerId === w.id && x.date === today);
            const leave = cell(w.id, now) === "onLeave";
            const hours = a?.checkIn ? ((a.checkOut ? new Date(a.checkOut) : now).getTime() - new Date(a.checkIn).getTime()) / 3600000 : 0;
            return (
              <li key={w.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar name={w.name} color={w.color} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900 dark:text-white">{w.name}</p>
                  <p className="num text-xs text-gray-500">
                    {leave ? t("onLeave") : a?.checkIn ? `${formatTime(a.checkIn)} → ${a.checkOut ? formatTime(a.checkOut) : "…"} · ${t("workedHours", { h: hours.toFixed(1) })}` : t("notIn")}
                  </p>
                </div>
                {!leave && (!a ? (
                  <Button className="!bg-emerald-500 hover:!bg-emerald-600" onClick={() => { checkIn(w.id); toast.success(`${w.name} · ${t("checkIn")}`); }}><LogIn className="size-4" />{t("checkIn")}</Button>
                ) : !a.checkOut ? (
                  <Button variant="outline" onClick={() => { checkOut(w.id); toast(`${w.name} · ${t("checkOut")}`); }}><LogOut className="size-4" />{t("checkOut")}</Button>
                ) : <span className="text-sm text-gray-400">{t("done")}</span>)}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900 dark:text-white">{now.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2>
          <ul className="flex flex-wrap gap-3 text-xs text-gray-500">
            {(["present", "onLeave", "absent"] as const).map((k) => <li key={k} className="flex items-center gap-1.5"><span className={`size-3 rounded ${CELL[k]}`} />{t(k)}</li>)}
          </ul>
        </div>
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1 text-xs">
            <thead><tr><th className="sticky start-0 bg-white dark:bg-gray-900" />{days.map((d) => <th key={d.getDate()} className={`num w-6 font-medium ${ymd(d) === today ? "text-brand-600" : "text-gray-400"}`}>{d.getDate()}</th>)}<th className="ps-2 text-gray-500">{t("present")}</th></tr></thead>
            <tbody>
              {workers.map((w) => {
                const cells = days.map((d) => cell(w.id, d));
                return (
                  <tr key={w.id}>
                    <th scope="row" className="sticky start-0 bg-white pe-2 text-start font-medium whitespace-nowrap text-gray-700 dark:bg-gray-900 dark:text-gray-300">{w.name}</th>
                    {cells.map((c, i) => <td key={i}><span title={`${formatDate(days[i])}: ${c === "future" ? "" : t(c)}`} className={`block size-6 rounded-md ${CELL[c]}`} /></td>)}
                    <td className="num ps-2 font-semibold text-gray-900 dark:text-white">{cells.filter((c) => c === "present").length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
