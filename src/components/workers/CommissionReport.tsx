"use client";
import { CheckCircle2, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card } from "@/components/ui/Card";
import { DataTable, type Col } from "@/components/ui/DataTable";
import { Button, Field, Segmented, Select } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useMutations } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { PAYMENT_METHODS, type Db, type PaymentMethod } from "@/lib/types";
import { monthBounds, workerPeriod, ymd, type WorkerPeriod } from "@/lib/workers";

const MEDAL = [
  { card: "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10", badge: "from-amber-300 to-yellow-500" },
  { card: "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/60", badge: "from-gray-300 to-gray-500" },
  { card: "border-orange-200 bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/10", badge: "from-orange-300 to-amber-700" },
];

export function CommissionReport({ db, now, readOnly }: { db: Db; now: Date; readOnly?: boolean }) {
  const t = useT();
  const { payWorker } = useMutations();
  const [period, setPeriod] = useState<"this" | "last">("this");
  const [paying, setPaying] = useState<WorkerPeriod>();
  const [method, setMethod] = useState<PaymentMethod>("cash");

  const b = monthBounds(period === "this" ? now : new Date(now.getFullYear(), now.getMonth() - 1, 15));
  const end = period === "this" ? now : b.end;
  const rows = useMemo(() => db.workers.map((w) => workerPeriod(db, w, b.start, end)).sort((x, y) => y.revenue - x.revenue), [db, b.start, end]);
  const ranked = rows.filter((r) => r.services > 0);
  const totals = rows.reduce((a, r) => ({ commission: a.commission + r.commission, fixed: a.fixed + r.fixed, advances: a.advances + r.advances, net: a.net + (r.paid ? 0 : r.net) }), { commission: 0, fixed: 0, advances: 0, net: 0 });
  const payoutOf = (r: WorkerPeriod) => db.payouts.find((p) => p.workerId === r.worker.id && p.periodStart === ymd(b.start));

  const columns = useMemo<Col<WorkerPeriod>[]>(() => [
    { id: "name", accessorFn: (r) => r.worker.name, header: t("worker"), cell: ({ row: { original: r } }) => <span className="flex items-center gap-2"><Avatar name={r.worker.name} color={r.worker.color} size={30} /><span className="font-medium text-gray-900 dark:text-white">{r.worker.name}</span></span> },
    { accessorKey: "services", header: t("servicesDone"), cell: ({ getValue }) => <span className="num">{getValue() as number}</span> },
    { accessorKey: "revenue", header: t("revenue"), cell: ({ getValue }) => <span className="num">{formatPKR(getValue() as number)}</span> },
    { accessorKey: "commission", header: t("commissionReport"), cell: ({ getValue }) => <span className="num">{formatPKR(getValue() as number)}</span> },
    { accessorKey: "fixed", header: t("fixedPay"), cell: ({ getValue }) => <span className="num">{formatPKR(getValue() as number)}</span> },
    { accessorKey: "advances", header: t("advances"), cell: ({ getValue }) => { const v = getValue() as number; return <span className={`num ${v ? "text-rose-600" : ""}`}>{v ? `- ${formatPKR(v)}` : "—"}</span>; } },
    { accessorKey: "net", header: t("netPayable"), cell: ({ getValue }) => <span className="num font-bold text-gray-900 dark:text-white">{formatPKR(getValue() as number)}</span> },
    { id: "pay", header: "", enableSorting: false, cell: ({ row: { original: r } }) => <PayCell r={r} paidAt={payoutOf(r)?.paidAt} onPay={readOnly ? undefined : () => setPaying(r)} /> },
  ], [t, db.payouts, b.start]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = () => {
    if (!paying) return;
    const r = paying;
    payWorker({ id: uid("po"), workerId: r.worker.id, periodStart: ymd(b.start), periodEnd: ymd(b.end), fixed: r.fixed, commission: r.commission, advances: r.advances, net: r.net, paidAt: new Date().toISOString(), method }, r.advanceItems.map((a) => a.id));
    toast.success(`${t("payoutDone")} · ${r.worker.name} · ${formatPKR(r.net)}`); setPaying(undefined);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Period" value={period} onChange={setPeriod} options={[{ value: "this", label: t("thisMonthShort") }, { value: "last", label: t("lastMonth") }]} />
        <p className="num text-sm text-gray-500">{formatDate(b.start)} – {formatDate(end)}</p>
      </div>

      {/* Leaderboard */}
      <Card className="p-4 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900 dark:text-white"><Trophy className="size-5 text-amber-500" />{t("leaderboard")}</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {ranked.slice(0, 3).map((r, i) => (
            <motion.li key={r.worker.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              className={`relative overflow-hidden rounded-2xl border p-4 ${MEDAL[i].card}`}>
              <span className={`num absolute end-3 top-3 grid size-9 place-items-center rounded-full bg-gradient-to-br text-sm font-black text-white shadow ${MEDAL[i].badge}`}>{i + 1}</span>
              <div className="flex items-center gap-3"><Avatar name={r.worker.name} color={r.worker.color} size={44} /><p className="font-semibold text-gray-900 dark:text-white">{r.worker.name}</p></div>
              <p className="num mt-3 text-2xl font-bold text-gray-900 dark:text-white">{formatPKR(r.revenue)}</p>
              <p className="num text-xs text-gray-600 dark:text-gray-300">{r.services} {t("servicesDone")} · {r.customers} {t("customersServed")}</p>
            </motion.li>
          ))}
        </ol>
        {ranked.slice(3).map((r, i) => (
          <p key={r.worker.id} className="num mt-3 flex items-center gap-3 text-sm"><span className="w-6 text-gray-400">#{i + 4}</span><Avatar name={r.worker.name} color={r.worker.color} size={28} /><span className="flex-1">{r.worker.name}</span><span className="font-semibold">{formatPKR(r.revenue)}</span></p>
        ))}
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[t("commissionReport"), totals.commission], [t("fixedPay"), totals.fixed], [t("advances"), totals.advances], [t("netPayable"), totals.net]].map(([l, v]) => (
          <Card key={l as string} className="p-4"><p className="text-xs text-gray-500">{l}</p><p className="num mt-1 text-lg font-semibold text-gray-900 dark:text-white">{formatPKR(v as number)}</p></Card>
        ))}
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 lg:hidden">
        {rows.map((r) => (
          <li key={r.worker.id}>
            <Card className="p-4">
              <div className="flex items-center gap-3"><Avatar name={r.worker.name} color={r.worker.color} size={40} /><p className="flex-1 font-semibold text-gray-900 dark:text-white">{r.worker.name}</p><PayCell r={r} paidAt={payoutOf(r)?.paidAt} onPay={readOnly ? undefined : () => setPaying(r)} /></div>
              <dl className="num mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-gray-500">{t("servicesDone")}</dt><dd className="text-end">{r.services}</dd>
                <dt className="text-gray-500">{t("commissionReport")}</dt><dd className="text-end">{formatPKR(r.commission)}</dd>
                <dt className="text-gray-500">{t("fixedPay")}</dt><dd className="text-end">{formatPKR(r.fixed)}</dd>
                <dt className="text-gray-500">{t("advances")}</dt><dd className="text-end text-rose-600">{r.advances ? `- ${formatPKR(r.advances)}` : "—"}</dd>
                <dt className="font-semibold">{t("netPayable")}</dt><dd className="text-end font-bold">{formatPKR(r.net)}</dd>
              </dl>
            </Card>
          </li>
        ))}
      </ul>
      <Card className="hidden lg:block"><DataTable data={rows} columns={columns} /></Card>

      <BottomSheet open={!!paying} onOpenChange={(o) => !o && setPaying(undefined)} title={`${t("markPaid")} · ${paying?.worker.name ?? ""}`}>
        {paying && (
          <div className="space-y-4">
            <dl className="num space-y-1 rounded-2xl bg-gray-50 p-4 text-sm dark:bg-gray-800/60">
              <div className="flex justify-between"><dt>{t("fixedPay")}</dt><dd>{formatPKR(paying.fixed)}</dd></div>
              <div className="flex justify-between"><dt>{t("commissionReport")} ({paying.services} {t("servicesDone")})</dt><dd>{formatPKR(paying.commission)}</dd></div>
              {paying.advanceItems.map((a) => <div key={a.id} className="flex justify-between text-rose-600"><dt>{t("advances")} · {formatDate(a.date)}{a.note ? ` · ${a.note}` : ""}</dt><dd>- {formatPKR(a.amount)}</dd></div>)}
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold dark:border-gray-700"><dt>{t("netPayable")}</dt><dd>{formatPKR(paying.net)}</dd></div>
            </dl>
            <Field label={t("method")}><Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}</Select></Field>
            <Button className="min-h-12 w-full" onClick={confirm}>{t("markPaid")} · {formatPKR(paying.net)}</Button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

function PayCell({ r, paidAt, onPay }: { r: WorkerPeriod; paidAt?: string; onPay?: () => void }) {
  const t = useT();
  if (r.paid) return <span className="num inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 className="size-4" />{t("paidOn", { d: paidAt ? formatDate(paidAt) : "" })}</span>;
  if (!onPay) return null;
  return <Button className="px-3 text-sm" onClick={onPay} disabled={r.net <= 0}>{t("markPaid")}</Button>;
}
