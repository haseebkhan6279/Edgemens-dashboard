"use client";
import { ArrowDownLeft, Banknote, CalendarCheck, HandCoins, LogOut, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Chip, DateInput } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { useMutations } from "@/lib/api";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { saleWorkerIds, workerPart } from "@/lib/simple";
import type { Db } from "@/lib/types";
import { ymd } from "@/lib/workers";
import { usePerms } from "@/lib/useCurrentUser";

const chosenCls = (on: boolean) => on
  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
  : "border-dashed border-gray-300 text-gray-600 dark:border-gray-700 dark:text-gray-300";

/** Mark who came on any day, and see each worker's present / absent days for that month. */
export function AttendanceTab({ db, now, readOnly }: { db: Db; now: Date; readOnly?: boolean }) {
  const t = useT();
  const { mayChange } = usePerms();
  const today = ymd(now);
  const [day, setDay] = useState(today);
  const month = day.slice(0, 7);
  // Days of the month that have passed so far (whole month for past months).
  const daysSoFar = month === today.slice(0, 7) ? now.getDate() : new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate();
  const workers = db.workers.filter((w) => w.active);

  return (
    <div className="space-y-4">
      <div className="w-48"><DateInput display={formatDate(`${day}T12:00:00`)} value={day} max={today} onChange={(e) => setDay(e.target.value || today)} aria-label={t("date")} /></div>
      <Card className="divide-y divide-gray-100 dark:divide-gray-800">
        {workers.map((w) => {
          const mine = db.attendance.filter((a) => a.workerId === w.id && a.checkIn);
          const days = mine.filter((a) => a.date.startsWith(month)).length;
          return (
            <div key={w.id} className="flex flex-wrap items-center gap-3 p-3 md:p-4">
              <Avatar name={w.name} color={w.color} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-gray-900 dark:text-white">{w.name}</p>
                <p className="text-xs text-gray-500">{t("presentAbsent", { p: days, a: Math.max(0, daysSoFar - days) })}</p>
              </div>
              <AttendanceTimes db={db} workerId={w.id} date={day} today={today} canEdit={!readOnly && mayChange(`${day}T12:00:00`)} className="w-full sm:w-auto sm:min-w-72" />
            </div>
          );
        })}
      </Card>
    </div>
  );
}

type Item = { id: string; at: string; workerId: string; kind: "work" | "taken" | "paid"; title: string; sub?: string; amount: number; share?: number; tip?: number };

/** Everything for a month, per worker: each customer (share + tip), money taken, and payments. */
export function HistoryTab({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const [which, setWhich] = useState<"this" | "last">("this");
  const [workerId, setWorkerId] = useState<string>("all");
  const ref = which === "this" ? now : new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const month = ymd(ref).slice(0, 7);
  const workers = db.workers.filter((w) => w.active || db.sales.some((s) => saleWorkerIds(s).includes(w.id)));

  const { items, sum } = useMemo(() => {
    const inMonth = (iso: string) => ymd(new Date(iso)).startsWith(month);
    // Only the workers this login may see (a worker login sees just themselves), then the chosen one.
    const allowed = new Set(workers.map((w) => w.id));
    const mine = (id?: string) => !!id && allowed.has(id) && (workerId === "all" || id === workerId);
    const items: Item[] = [];
    for (const s of db.sales) {
      if (!inMonth(s.createdAt)) continue;
      const c = db.customers.find((x) => x.id === s.customerId);
      const ids = saleWorkerIds(s);
      for (const wid of ids) {
        if (!mine(wid)) continue;
        const part = workerPart(s, wid);
        items.push({ id: `${s.id}-${wid}`, at: s.createdAt, workerId: wid, kind: "work", title: c?.name ?? t("walkIn"), sub: s.payments.map((p) => t(p.method)).join(" + "), amount: ids.length > 1 ? part.work : s.paid, share: part.commission, tip: part.tip });
      }
    }
    for (const a of db.advances) if (mine(a.workerId) && a.date.startsWith(month)) items.push({ id: a.id, at: `${a.date}T12:00:00`, workerId: a.workerId, kind: "taken", title: t("moneyTaken"), sub: a.note, amount: a.amount });
    for (const p of db.payouts) if (mine(p.workerId) && inMonth(p.paidAt)) items.push({ id: p.id, at: p.paidAt, workerId: p.workerId, kind: "paid", title: t("payouts"), amount: p.net });
    items.sort((a, b) => b.at.localeCompare(a.at));
    const sum = items.reduce((acc, i) => {
      if (i.kind === "work") { acc.customers++; acc.share += i.share ?? 0; acc.tips += i.tip ?? 0; }
      else if (i.kind === "taken") acc.taken += i.amount; else acc.paid += i.amount;
      return acc;
    }, { customers: 0, share: 0, tips: 0, taken: 0, paid: 0 });
    return { items, sum };
  }, [db, month, workerId, workers, t]);
  const name = (id: string) => db.workers.find((w) => w.id === id)?.name ?? "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Chip active={which === "this"} onClick={() => setWhich("this")}>{t("month")}</Chip>
        <Chip active={which === "last"} onClick={() => setWhich("last")}>{t("lastMonth")}</Chip>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {workers.length > 1 && <Chip active={workerId === "all"} onClick={() => setWorkerId("all")}>{t("all")}</Chip>}
        {workers.map((w) => <Chip key={w.id} active={workerId === w.id} onClick={() => setWorkerId(w.id)}>{w.name}</Chip>)}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t("customersN", { n: sum.customers })} value={formatPKR(sum.share)} hint={t("workerShare")} />
        <Stat label={t("tips")} value={formatPKR(sum.tips)} />
        <Stat label={t("moneyTaken")} value={formatPKR(sum.taken)} />
        <Stat label={t("payouts")} value={formatPKR(sum.paid)} />
      </div>

      <Card className="p-2 md:p-3">
        {items.length === 0 ? <p className="py-10 text-center text-sm text-gray-500">{t("noData")}</p> : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {items.map((i) => {
              const Icon = i.kind === "work" ? ArrowDownLeft : i.kind === "taken" ? HandCoins : Banknote;
              const tone = i.kind === "work" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300" : i.kind === "taken" ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300" : "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300";
              return (
                <li key={i.id} className="flex items-center gap-3 px-2 py-2.5">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}><Icon className="size-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{i.title}</p>
                    <p className="num truncate text-xs text-gray-500">{formatDate(i.at)}{i.kind === "work" ? ` · ${formatTime(i.at)}` : ""}{workerId === "all" ? ` · ${name(i.workerId)}` : ""}{i.sub ? ` · ${i.sub}` : ""}</p>
                  </div>
                  <div className="text-end">
                    {i.kind === "work" ? (
                      <>
                        <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(i.share ?? 0)}{i.tip ? ` + ${formatPKR(i.tip)}` : ""}</p>
                        <p className="num text-xs text-gray-500">{t("workDone")} {formatPKR(i.amount)}</p>
                      </>
                    ) : <p className={`num text-sm font-semibold ${i.kind === "taken" ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}>{i.kind === "taken" ? "−" : ""}{formatPKR(i.amount)}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-3 md:p-4">
      <p className="truncate text-xs text-gray-500">{label}</p>
      <p className="num mt-1 text-lg font-semibold text-gray-900 dark:text-white">{value}</p>
      {hint && <p className="truncate text-xs text-gray-400">{hint}</p>}
    </Card>
  );
}

const hhmm = (iso?: string) => { if (!iso) return ""; const d = new Date(iso); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const nowHm = () => hhmm(new Date().toISOString());

/**
 * A worker's attendance for one day: Check in / Check out buttons that note the time now, and the noted
 * times, which can be corrected by whoever may change that day (today: staff; older days: the main owner).
 */
export function AttendanceTimes({ db, workerId, date, today, canEdit, className = "" }: { db: Db; workerId: string; date: string; today: string; canEdit: boolean; className?: string }) {
  const t = useT();
  const { setAttendanceTime } = useMutations();
  const a = db.attendance.find((x) => x.workerId === workerId && x.date === date && x.checkIn);
  // On today the button stamps the time now; on an older day it starts at shop opening time, then the time is corrected.
  const stamp = (field: "checkIn" | "checkOut") => setAttendanceTime(workerId, date, field, date === today ? nowHm() : field === "checkIn" ? "10:00" : "22:00");
  const timeBox = (field: "checkIn" | "checkOut", label: string, value: string) => (
    <label className="flex min-h-11 flex-1 items-center justify-between gap-2 rounded-xl border border-gray-200 px-3 text-sm dark:border-gray-700">
      <span className="text-gray-500">{label}</span>
      {canEdit
        ? <input type="time" value={value} onChange={(e) => setAttendanceTime(workerId, date, field, e.target.value || null)} aria-label={label} className="num bg-transparent font-semibold text-gray-900 outline-none dark:text-white" />
        : <span className="num font-semibold text-gray-900 dark:text-white">{value ? formatTime(new Date(`${date}T${value}:00`).toISOString()) : "—"}</span>}
    </label>
  );

  if (!a) return (
    <button type="button" disabled={!canEdit} onClick={() => stamp("checkIn")}
      className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition disabled:cursor-default ${chosenCls(false)} ${className}`}>
      <CalendarCheck className="size-5" />{canEdit ? t("checkIn") : t("notPresent")}
    </button>
  );
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {timeBox("checkIn", t("checkIn"), hhmm(a.checkIn))}
      {a.checkOut || !canEdit ? timeBox("checkOut", t("checkOut"), hhmm(a.checkOut)) : (
        <button type="button" onClick={() => stamp("checkOut")}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gray-900 px-3 text-sm font-semibold text-white dark:bg-white dark:text-gray-900">
          <LogOut className="size-4" />{t("checkOut")}
        </button>
      )}
      {canEdit && (
        <button type="button" onClick={() => setAttendanceTime(workerId, date, "checkIn", null)} aria-label={t("markAbsent")} title={t("markAbsent")}
          className="grid min-h-11 w-11 place-items-center rounded-xl text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><X className="size-4" /></button>
      )}
    </div>
  );
}
