"use client";
import { CalendarCheck, Check, HandCoins, History, Wallet, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { WorkerForm } from "@/components/workers/WorkerForm";
import { Card, Skeleton } from "@/components/ui/Card";
import { confirmAsk } from "@/components/ui/Confirm";
import { Button, Segmented } from "@/components/ui/Form";
import { Avatar, PageHeader } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { COMMISSION_PCT, workerBalance, type WorkerBalance } from "@/lib/simple";
import type { Worker } from "@/lib/types";
import { scopeDb, useCurrentUser } from "@/lib/useCurrentUser";
import { useNow } from "@/lib/useNow";
import { ymd } from "@/lib/workers";
import { useMainAction } from "@/store/mainAction";
import { can } from "@/lib/permissions";
import { MoneyTakenForm } from "./MoneyTakenForm";
import { PaidFrom, type OutMethod } from "./PaidFrom";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { AttendanceTab, HistoryTab } from "./WorkerTabs";

/**
 * One card per worker: present today, what they earned since they were last paid ({COMMISSION_PCT}% share + tips),
 * money they already took, and what the shop still has to pay them. Paying settles it all and starts again from zero.
 */
export function SimpleWorkers() {
  const t = useT();
  const user = useCurrentUser();
  const isWorker = user?.role === "worker";
  const role = user?.role ?? "owner";
  const mayAdvance = can.giveAdvance(role), mayDelete = can.deleteEntries(role);
  const db = scopeDb(useDb().data, isWorker ? user?.workerId : null);
  const now = useNow();
  const { setPresent, payWorker, deleteAdvance } = useMutations();
  const [moneyFor, setMoneyFor] = useState<string | null>(null);
  const initialTab = useSearchParams().get("tab");
  const [tab, setTab] = useState<"pay" | "attendance" | "history">(() => { const q = initialTab; return q === "attendance" || q === "history" ? q : "pay"; });
  const [form, setForm] = useState<{ open: boolean; worker?: Worker }>({ open: false });
  useMainAction(mayAdvance ? t("workerTookMoney") : null, HandCoins, () => setMoneyFor(""));

  const rows = useMemo(() => (db && now ? db.workers.filter((w) => w.active).map((w) => workerBalance(db, w, now)) : null), [db, now]);
  const today = now ? ymd(now) : "";

  const [paying, setPaying] = useState<WorkerBalance | null>(null);
  const [payFrom, setPayFrom] = useState<OutMethod>("cash");
  const pay = (r: WorkerBalance) => {
    if (r.toPay <= 0) { toast(t("nothingToPay")); return; }
    setPayFrom("cash"); setPaying(r);
  };
  const confirmPay = () => {
    const r = paying; if (!r) return;
    const at = new Date().toISOString();
    payWorker({ id: uid("po"), workerId: r.worker.id, periodStart: r.lastPaidAt ? ymd(new Date(r.lastPaidAt)) : r.worker.joinedAt.slice(0, 10), periodEnd: today, fixed: 0, commission: r.commission + r.tips, advances: r.advances, net: r.toPay, paidAt: at, method: payFrom }, r.advanceIds);
    toast.success(t("workerPaid", { w: r.worker.name, a: formatPKR(r.toPay) }));
    setPaying(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader title={t("workers")} subtitle={t("shareRule", { p: COMMISSION_PCT })}
        actions={isWorker ? undefined : <span className="hidden lg:block"><Button variant="outline" onClick={() => setForm({ open: true })}><UserPlus className="size-5" />{t("addWorker")}</Button></span>} />

      <Segmented label={t("workers")} value={tab} onChange={setTab} options={[
        { value: "pay", label: t("payTab"), icon: Wallet },
        { value: "attendance", label: t("attendance"), icon: CalendarCheck },
        { value: "history", label: t("history"), icon: History },
      ]} />

      {!rows || !db || !now ? <Skeleton className="h-96 rounded-2xl" />
        : tab === "attendance" ? <AttendanceTab db={db} now={now} readOnly={isWorker} />
        : tab === "history" ? <HistoryTab db={db} now={now} />
        : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => {
            const open = db.advances.filter((a) => r.advanceIds.includes(a.id));
            return (
              <Card key={r.worker.id} className="flex flex-col p-4 md:p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={r.worker.name} color={r.worker.color} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">{r.worker.name}</p>
                    <p className="text-xs text-gray-500">{t("daysThisMonth", { n: r.daysPresent })}</p>
                  </div>
                  {!isWorker && (
                    <button type="button" aria-label={t("edit")} onClick={() => setForm({ open: true, worker: r.worker })} className="grid size-10 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"><Pencil className="size-4" /></button>
                  )}
                </div>

                <button type="button" disabled={isWorker} aria-pressed={r.presentToday} onClick={() => setPresent(r.worker.id, today, !r.presentToday)}
                  className={`mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition disabled:cursor-default ${r.presentToday ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-dashed border-gray-300 text-gray-600 dark:border-gray-700 dark:text-gray-300"}`}>
                  {r.presentToday ? <Check className="size-5" /> : <CalendarCheck className="size-5" />}{r.presentToday ? t("presentToday") : t("notPresent")}
                </button>

                <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600 dark:bg-gray-800/60 dark:text-gray-300">
                  {t("todayN", { n: r.todayCustomers, a: formatPKR(r.todayEarned) })}
                </p>

                <p className="mt-4 text-xs font-medium tracking-wide text-gray-500 uppercase">
                  {t("sinceLastPay")}{r.lastPaidAt && <> · <span dir="ltr" className="num normal-case">{formatDate(r.lastPaidAt)}</span></>}
                </p>
                <dl className="mt-2 space-y-1.5 text-sm">
                  <Row label={t("customersN", { n: r.customers })} value={formatPKR(r.work)} muted />
                  <Row label={t("workerShare")} value={formatPKR(r.commission)} />
                  <Row label={t("tips")} value={`+ ${formatPKR(r.tips)}`} />
                  <Row label={t("moneyTaken")} value={`− ${formatPKR(r.advances)}`} tone="text-rose-600 dark:text-rose-400" />
                </dl>
                <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-800">
                  <span className="font-semibold text-gray-900 dark:text-white">{t("toPay")}</span>
                  <span className={`num text-xl font-semibold ${r.toPay < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}>{r.toPay < 0 ? "−" : ""}{formatPKR(Math.abs(r.toPay))}</span>
                </div>

                {open.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {open.map((a) => (
                      <li key={a.id} className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="num">{formatDate(`${a.date}T12:00:00`)}</span>
                        <span className="min-w-0 flex-1 truncate">{a.note ?? ""}</span>
                        <span className="num font-medium text-gray-700 dark:text-gray-200">{formatPKR(a.amount)}</span>
                        {mayDelete && (
                          <button type="button" aria-label={t("delete")} className="grid size-8 place-items-center rounded-md hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                            onClick={async () => { if (await confirmAsk({ title: t("askDeleteMoney"), body: `${r.worker.name} · ${formatPKR(a.amount)}`, yes: t("yesDelete"), danger: true })) deleteAdvance(a.id); }}>
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {!isWorker && (
                  <div className={`mt-4 grid gap-2 ${mayAdvance ? "grid-cols-2" : "grid-cols-1"}`}>
                    {mayAdvance && <Button variant="outline" onClick={() => setMoneyFor(r.worker.id)}><Plus className="size-4" />{t("moneyTaken")}</Button>}
                    <Button disabled={r.toPay <= 0} onClick={() => pay(r)}>{t("payNow", { n: formatPKR(Math.max(0, r.toPay)) })}</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!isWorker && (
        <div className="lg:hidden"><Button variant="outline" className="w-full" onClick={() => setForm({ open: true })}><UserPlus className="size-5" />{t("addWorker")}</Button></div>
      )}

      {db && mayAdvance && <MoneyTakenForm key={moneyFor ?? "x"} db={db} open={moneyFor !== null} workerId={moneyFor || undefined} onOpenChange={(o) => { if (!o) setMoneyFor(null); }} />}
      <BottomSheet open={!!paying} onOpenChange={(o) => { if (!o) setPaying(null); }} title={paying ? t("payWorkerTitle", { w: paying.worker.name }) : ""}>
        {paying && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">{t("workerShare")} {formatPKR(paying.commission)} + {t("tips")} {formatPKR(paying.tips)} − {t("moneyTaken")} {formatPKR(paying.advances)}</p>
            <PaidFrom value={payFrom} onChange={setPayFrom} />
            <Button className="min-h-14 w-full" onClick={confirmPay}>{t("payNow", { n: formatPKR(paying.toPay) })}</Button>
          </div>
        )}
      </BottomSheet>
      <WorkerForm open={form.open} worker={form.worker} onOpenChange={(o) => setForm(o ? form : { open: false })} />
    </div>
  );
}

function Row({ label, value, tone, muted }: { label: string; value: string; tone?: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={muted ? "text-gray-400" : "text-gray-600 dark:text-gray-300"}>{label}</dt>
      <dd className={`num font-medium ${tone ?? (muted ? "text-gray-400" : "text-gray-900 dark:text-white")}`}>{value}</dd>
    </div>
  );
}
