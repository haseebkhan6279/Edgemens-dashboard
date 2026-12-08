"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChartCard } from "@/components/ui/ChartCard";
import { Card, Skeleton } from "@/components/ui/Card";
import {
  computeKpis, dailyRevenue, methodSplit, monthlyPnl, peakHours, rangeFor, salesIn, topServices, workerPerformance,
  type Range, type RangeKey,
} from "@/lib/analytics";
import { useDb } from "@/lib/api";
import { todaySummary } from "@/lib/cash";
import { Plus } from "lucide-react";
import { TodayPanel } from "./TodayPanel";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useNow } from "@/lib/useNow";
import { DailyRevenueChart, PaymentDonut, PeakHeatmap, PnlChart, TopServicesChart, WorkerPerformance } from "./Charts";
import { DateFilter } from "./DateFilter";
import { KpiStrip } from "./KpiStrip";
import { RecentTransactions, TodaysBookings } from "./Lists";

export function Dashboard() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const [rangeKey, setRangeKey] = useState<RangeKey>("month");
  const [custom, setCustom] = useState<Range>();

  const v = useMemo(() => {
    if (!db || !now) return null;
    const range = rangeFor(rangeKey, now, custom);
    const ranged = salesIn(db, range);
    const monthRange = rangeFor("month", now);
    const todayStart = rangeFor("today", now).from.getTime();
    return {
      kpis: computeKpis(db, range),
      today: todaySummary(db, now),
      pnl: monthlyPnl(db, now),
      daily: dailyRevenue(salesIn(db, monthRange), monthRange),
      split: methodSplit(ranged),
      services: topServices(db, ranged),
      workers: workerPerformance(db, ranged),
      heat: peakHours(rangeKey === "today" ? salesIn(db, rangeFor("month", now)) : ranged),
      bookings: db.bookings.filter((b) => { const t = new Date(b.start).getTime(); return t >= todayStart && t < todayStart + 86400000; }).sort((a, b) => a.start.localeCompare(b.start)),
      recent: [...db.sales].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    };
  }, [db, now, rangeKey, custom]);

  const loading = !v;
  const rangeLabel = t(rangeKey === "custom" ? "custom" : rangeKey);

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 md:text-2xl dark:text-white">{t("dashboard")}</h1>
          <p className="num text-sm text-gray-500">{now ? formatDate(now) : <Skeleton className="mt-1 h-4 w-24" />}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pos" className="hidden min-h-11 items-center gap-2 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white transition hover:bg-gray-800 lg:inline-flex dark:bg-white dark:text-gray-900"><Plus className="size-4" />{t("newSale")}</Link>
        </div>
      </div>

      <TodayPanel db={db} s={v?.today} />

      {/* One Home page: everything shows, today first. */}
      <ListCard title={t("todaysBookings")} href="/bookings" loading={loading}>
        {v && db && <TodaysBookings db={db} bookings={v.bookings} />}
      </ListCard>


      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold text-gray-900 dark:text-white">{t("overview")}</h2>
        <DateFilter value={rangeKey} onChange={setRangeKey} custom={custom} onCustom={setCustom} />
      </div>

      <KpiStrip k={v?.kpis} rangeLabel={rangeLabel} />

      <div className="grid gap-4 md:gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <ChartCard className="lg:col-span-2" title={t("revExpProfit")} subtitle={t("last12")} loading={loading}>
          {v && <PnlChart data={v.pnl} />}
        </ChartCard>
        <ChartCard title={t("paymentSplit")} subtitle={rangeLabel} loading={loading}>
          {v && <PaymentDonut split={v.split} />}
        </ChartCard>

        <ChartCard className="lg:col-span-2" title={t("dailyRevenue")} subtitle={t("month")} loading={loading}>
          {v && <DailyRevenueChart data={v.daily} />}
        </ChartCard>
        <ChartCard title={t("workerPerf")} subtitle={rangeLabel} loading={loading}>
          {v && <WorkerPerformance data={v.workers} />}
        </ChartCard>

        <ChartCard title={t("topServices")} subtitle={rangeLabel} loading={loading}>
          {v && <TopServicesChart data={v.services} />}
        </ChartCard>
        <ChartCard className="lg:col-span-2" title={t("peakHours")} subtitle={rangeKey === "today" ? t("month") : rangeLabel} loading={loading}>
          {v && <PeakHeatmap grid={v.heat} />}
        </ChartCard>

        <ListCard className="lg:col-span-3" title={t("recentTx")} href="/payments" loading={loading}>
          {v && db && <RecentTransactions db={db} sales={v.recent} />}
        </ListCard>
      </div>
    </div>
  );
}

function ListCard({ title, href, loading, children, className = "" }: { title: string; href: string; loading: boolean; children: React.ReactNode; className?: string }) {
  const t = useT();
  return (
    <Card className={`p-4 sm:p-6 ${className}`}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900 dark:text-white">{title}</h2>
        <Link href={href} className="rounded-lg px-2 py-1 text-sm font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">{t("viewAll")}</Link>
      </div>
      {loading ? <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div> : children}
    </Card>
  );
}
