"use client";
import { ContactRound, FileSpreadsheet, Lock, Scissors, TrendingUp, Users, Wallet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, Skeleton } from "@/components/ui/Card";
import { Chart, useChartTheme } from "@/components/ui/Chart";
import { ChartCard } from "@/components/ui/ChartCard";
import { Button, Chip, Input, Segmented } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDb } from "@/lib/api";
import { exportExcel } from "@/lib/export";
import { formatPKR, formatPKRShort } from "@/lib/format";
import { tEn, useT, type TKey, type Translator } from "@/lib/i18n";
import { closingReport, customerReport, methodReport, pnlReport, serviceReport, workerReport, type Range } from "@/lib/reports";
import type { Db } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { ymd } from "@/lib/workers";
import { CAT_ICON } from "@/components/expenses/meta";
import { CashClosingPanel } from "./CashClosingPanel";
import { ExportButtons, ReportTable } from "./ReportTable";

type Tab = "pnl" | "closing" | "workers" | "services" | "customers" | "methods";
const TABS: { k: Tab; l: TKey; icon: typeof Lock }[] = [
  { k: "pnl", l: "pnl", icon: TrendingUp }, { k: "closing", l: "cashClosing", icon: Lock }, { k: "workers", l: "workerReport", icon: Users },
  { k: "services", l: "serviceReport", icon: Scissors }, { k: "customers", l: "customerReport", icon: ContactRound }, { k: "methods", l: "methodReport", icon: Wallet },
];
type Preset = "month" | "last" | "year" | "custom";

const BUILDERS = { workers: workerReport, services: serviceReport, customers: customerReport, methods: methodReport } as const;
const parse = (s: string, end = false) => { const [y, m, d] = s.split("-").map(Number); return end ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d); };

export function ReportsPage() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const initial = useSearchParams().get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(initial && TABS.some((x) => x.k === initial) ? initial : "pnl");
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<{ from: string; to: string }>();

  const range = useMemo<Range | null>(() => {
    if (!now) return null;
    if (preset === "month") return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
    if (preset === "last") return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999) };
    if (preset === "year") return { from: new Date(now.getFullYear(), 0, 1), to: now };
    const c = custom ?? { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
    return { from: parse(c.from), to: parse(c.to, true) };
  }, [now, preset, custom]);

  if (!db || !now || !range) return <div className="space-y-4"><Skeleton className="h-12 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>;
  // P&L by month is most useful over a year; default it to "this year" unless the user picks otherwise.
  const pnlRange = preset === "month" && tab === "pnl" ? { from: new Date(now.getFullYear(), 0, 1), to: now } : range;

  const exportAll = async () => {
    try {
      await exportExcel([pnlReport(db, pnlRange, t), ...Object.values(BUILDERS).map((b) => b(db, range, t)), closingReport(db, t)], `Reports-${ymd(range.from)}-${ymd(range.to)}.xlsx`);
    } catch (e) { toast.error(String(e)); }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader title={t("reports")} actions={<Button variant="outline" onClick={exportAll}><FileSpreadsheet className="size-4 text-emerald-600" />{t("exportAll")}</Button>} />
      <Segmented label={t("reports")} value={tab} onChange={setTab} options={TABS.map((x) => ({ value: x.k, label: t(x.l), icon: x.icon }))} />

      {tab !== "closing" && (
        <div className="flex flex-wrap items-center gap-2">
          {(["month", "last", "year", "custom"] as const).map((p) => (
            <Chip key={p} active={(tab === "pnl" && preset === "month" ? "year" : preset) === p} onClick={() => setPreset(p)}>
              {t(p === "month" ? "thisMonthShort" : p === "last" ? "lastMonth" : p === "year" ? "thisYear" : "customRange")}
            </Chip>
          ))}
          {preset === "custom" && (
            <span className="flex items-center gap-2">
              <Input type="date" aria-label={t("from")} value={custom?.from ?? ymd(range.from)} max={ymd(now)} onChange={(e) => setCustom({ from: e.target.value, to: custom?.to ?? ymd(range.to) })} className="w-40" />
              <span className="text-gray-400">–</span>
              <Input type="date" aria-label={t("to")} value={custom?.to ?? ymd(range.to)} max={ymd(now)} onChange={(e) => setCustom({ from: custom?.from ?? ymd(range.from), to: e.target.value })} className="w-40" />
            </span>
          )}
        </div>
      )}

      {tab === "pnl" ? <Pnl db={db} range={pnlRange} t={t} />
        : tab === "closing" ? <Closing db={db} now={now} t={t} />
        : <Generic key={tab} db={db} range={range} t={t} build={BUILDERS[tab]} />}
    </div>
  );
}

function Generic({ db, range, t, build }: { db: Db; range: Range; t: Translator; build: (db: Db, r: Range, t: Translator) => ReturnType<typeof workerReport> }) {
  const report = useMemo(() => build(db, range, t), [build, db, range, t]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="num text-sm text-gray-500">{report.subtitle}</p>
        <ExportButtons screen={report} english={() => build(db, range, tEn)} />
      </div>
      <ReportTable report={report} />
    </div>
  );
}

function Pnl({ db, range, t }: { db: Db; range: Range; t: Translator }) {
  const { base, colors } = useChartTheme();
  const r = useMemo(() => pnlReport(db, range, t), [db, range, t]);
  const tot = r.totals!;
  const cards = [
    { l: t("revenue"), v: Number(tot.revenue), c: "bg-brand-500" },
    { l: t("expenses"), v: Number(tot.expenses), c: "bg-orange-500" },
    { l: t("commissionReport"), v: Number(tot.commission), c: "bg-gray-400" },
    { l: t("netProfit_"), v: Number(tot.net), c: Number(tot.net) >= 0 ? "bg-emerald-500" : "bg-rose-500" },
  ];
  return (
    <div className="space-y-4 md:space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c, i) => (
          <div key={c.l} className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-white/[0.06] dark:bg-gray-900">
            {i > 0 && <span aria-hidden className="absolute -start-2.5 top-1/2 hidden size-5 -translate-y-1/2 place-items-center rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-400 lg:grid dark:border-gray-700 dark:bg-gray-800">{i === 3 ? "=" : "−"}</span>}
            <p className="flex items-center gap-2 text-[13px] font-medium text-gray-500"><span aria-hidden className={`size-2 rounded-full ${c.c}`} />{c.l}</p>
            <p className={`num mt-1 text-xl font-semibold tracking-tight sm:text-2xl ${i === 3 && c.v < 0 ? "text-rose-600" : "text-gray-900 dark:text-white"}`}>{formatPKR(c.v)}</p>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-gray-500">{t("formula")} · <span className="num">{Number(tot.margin).toFixed(1)}% {t("marginPct")}</span></p>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        <ChartCard className="xl:col-span-2" title={t("pnl")} subtitle={r.subtitle}>
          <Chart type="bar" height={300}
            series={[{ name: t("revenue"), data: r.rows.map((x) => Number(x.revenue)) }, { name: `${t("expenses")} + ${t("commissionReport")}`, data: r.rows.map((x) => Number(x.expenses) + Number(x.commission)) }, { name: t("netProfit_"), data: r.rows.map((x) => Number(x.net)) }]}
            options={{
              ...base, chart: { ...base.chart, animations: { enabled: false } }, colors: [colors[0], colors[1], colors[2]],
              plotOptions: { bar: { borderRadius: 3, borderRadiusApplication: "end", columnWidth: "70%" } },
              stroke: { show: true, width: 2, colors: ["transparent"] },
              xaxis: { ...base.xaxis, categories: r.rows.map((x) => String(x.month).split(" ")[0]) },
              yaxis: { ...base.yaxis, labels: { formatter: formatPKRShort } },
              tooltip: { ...base.tooltip, shared: true, intersect: false, y: { formatter: (n: number) => formatPKR(n) } },
            }} />
        </ChartCard>
        <ChartCard title={t("byCategory")} subtitle={t("expenses")}>
          <ul className="space-y-2.5">
            {r.byCategory.map((x) => { const I = CAT_ICON[x.c]; return (
              <li key={x.c} className="flex items-center gap-2 text-sm"><I className="size-4 text-gray-400" /><span className="flex-1">{t(x.c as TKey)}</span><span className="num font-semibold">{formatPKR(x.v)}</span></li>
            ); })}
          </ul>
        </ChartCard>
      </div>

      <div className="flex justify-end"><ExportButtons screen={r} english={() => pnlReport(db, range, tEn)} /></div>
      <ReportTable report={r} highlight={(k, v) => (k === "net" && Number(v) < 0 ? "text-rose-600" : k === "net" ? "text-emerald-600 font-semibold" : undefined)} />
    </div>
  );
}

function Closing({ db, now, t }: { db: Db; now: Date; t: Translator }) {
  const r = useMemo(() => closingReport(db, t), [db, t]);
  return (
    <div className="space-y-4 md:space-y-6">
      <CashClosingPanel db={db} now={now} />
      <Card className="flex flex-wrap items-center justify-between gap-2 p-4"><h2 className="font-semibold text-gray-900 dark:text-white">{t("history")}</h2><ExportButtons screen={r} english={() => closingReport(db, tEn)} /></Card>
      <ReportTable report={r} highlight={(k, v) => (k === "diff" && Number(v) < 0 ? "text-rose-600 font-semibold" : k === "diff" && Number(v) > 0 ? "text-amber-600 font-semibold" : undefined)} />
    </div>
  );
}
