"use client";
import { BLUE_RAMP, Chart, useChartTheme } from "@/components/ui/Chart";
import { EmptyState } from "@/components/ui/EmptyState";
import { OPEN_HOURS, WEEKDAYS, type dailyRevenue, type monthlyPnl, type topServices, type workerPerformance, type SplitKey } from "@/lib/analytics";
import { formatPKR, formatPKRShort } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useUi } from "@/store/ui";
import { PAYMENT_METHODS } from "@/lib/types";

export function PnlChart({ data }: { data: ReturnType<typeof monthlyPnl> }) {
  const t = useT();
  const { base, colors } = useChartTheme();
  return (
    <Chart type="area" height={300}
      series={[
        { name: t("revenue"), data: data.map((d) => d.revenue) },
        { name: t("costs"), data: data.map((d) => d.expense) },
        { name: t("profit"), data: data.map((d) => d.profit) },
      ]}
      options={{
        ...base, colors: [colors[0], colors[1], colors[2]],
        stroke: { curve: "smooth", width: 2 },
        fill: { type: "gradient", gradient: { opacityFrom: 0.28, opacityTo: 0.02 } },
        markers: { size: 0, hover: { size: 5 } },
        xaxis: { ...base.xaxis, categories: data.map((d) => d.label) },
        yaxis: { ...base.yaxis, labels: { formatter: formatPKRShort } },
        tooltip: { ...base.tooltip, shared: true, y: { formatter: (v: number) => formatPKR(v) } },
      }}
    />
  );
}

export function DailyRevenueChart({ data }: { data: ReturnType<typeof dailyRevenue> }) {
  const t = useT();
  const { base, colors } = useChartTheme();
  return (
    <Chart type="bar" height={260}
      series={[{ name: t("revenue"), data: data.map((d) => d.value) }]}
      options={{
        ...base, colors: [colors[0]],
        plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: "end", columnWidth: "60%" } },
        states: { hover: { filter: { type: "darken" } } },
        xaxis: { ...base.xaxis, categories: data.map((d) => +d.day.slice(8)), tickAmount: Math.min(data.length, 10) },
        yaxis: { ...base.yaxis, labels: { formatter: formatPKRShort } },
        tooltip: { ...base.tooltip, x: { formatter: (_: number, o?: { dataPointIndex: number }) => { const d = data[o?.dataPointIndex ?? 0]?.day; return d ? new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : ""; } }, y: { formatter: (v: number) => formatPKR(v) } },
      }}
    />
  );
}

const SPLIT_KEYS: SplitKey[] = [...PAYMENT_METHODS, "udhaar"];
/** Slices add up to revenue: what was paid by each method plus what is still owed (udhaar). */
export function PaymentDonut({ split }: { split: Record<SplitKey, number> }) {
  const t = useT();
  const { base, colors, dark } = useChartTheme();
  const total = Object.values(split).reduce((a, b) => a + b, 0);
  if (!total) return <EmptyState title={t("noData")} />;
  return (
    <div>
      <Chart type="donut" height={240}
        series={SPLIT_KEYS.map((m) => split[m])}
        options={{
          ...base, labels: SPLIT_KEYS.map((m) => t(m)), colors: colors.slice(0, 6),
          legend: { show: false },
          stroke: { width: 2, colors: [dark ? "#101828" : "#ffffff"] },
          plotOptions: { pie: { donut: { size: "72%", labels: { show: true, value: { formatter: (v: string) => formatPKRShort(+v) }, total: { show: true, label: "Total", formatter: () => formatPKRShort(total) } } } } },
          tooltip: { ...base.tooltip, y: { formatter: (v: number) => `${formatPKR(v)} (${((v / total) * 100).toFixed(1)}%)` } },
        }}
      />
      <ul className="mt-3 space-y-2">
        {SPLIT_KEYS.filter((m) => split[m] > 0).map((m) => (
          <li key={m} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 rounded-full" style={{ background: colors[SPLIT_KEYS.indexOf(m)] }} aria-hidden />
            <span className="text-gray-600 dark:text-gray-300">{t(m)}</span>
            <span className="num ms-auto font-medium text-gray-900 dark:text-white">{formatPKR(split[m])}</span>
            <span className="num w-12 text-end text-xs text-gray-500">{((split[m] / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TopServicesChart({ data }: { data: ReturnType<typeof topServices> }) {
  const t = useT();
  const lang = useUi((s) => s.lang);
  const { base, colors } = useChartTheme();
  if (!data.length) return <EmptyState title={t("noData")} />;
  return (
    <Chart type="bar" height={Math.max(220, data.length * 44)}
      series={[{ name: t("revenue"), data: data.map((d) => d.revenue) }]}
      options={{
        ...base, colors: [colors[2]],
        plotOptions: { bar: { horizontal: true, borderRadius: 4, borderRadiusApplication: "end", barHeight: "55%" } },
        xaxis: { ...base.xaxis, categories: data.map((d) => (lang === "ur" ? d.service.nameUr : d.service.name)), labels: { formatter: (v: string) => formatPKRShort(+v) }, tickAmount: 3 },
        tooltip: { ...base.tooltip, y: { formatter: (v: number, o?: { dataPointIndex: number }) => `${formatPKR(v)} · ${data[o?.dataPointIndex ?? 0]?.count} ×` } },
      }}
    />
  );
}

/** Ranked list rather than a dual-axis chart: earnings and customer counts have different scales. */
export function WorkerPerformance({ data }: { data: ReturnType<typeof workerPerformance> }) {
  const t = useT();
  if (!data.length) return <EmptyState title={t("noData")} />;
  const max = data[0].revenue;
  return (
    <ol className="space-y-4">
      {data.map((w, i) => (
        <li key={w.worker.id} className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: w.worker.color }}>
            {w.worker.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{i === 0 && "🏆 "}{w.worker.name}</p>
              <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(w.revenue)}</p>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(w.revenue / max) * 100}%`, background: w.worker.color }} />
            </div>
            <p className="mt-1 text-xs text-gray-500"><span className="num">{w.customers}</span> {t("customersServed")} · <span className="num">{formatPKR(w.commission)}</span> {t("commission")}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PeakHeatmap({ grid }: { grid: number[][] }) {
  const { base, dark } = useChartTheme();
  const max = Math.max(1, ...grid.flat());
  const ramp = dark ? BLUE_RAMP.slice(1) : BLUE_RAMP.slice(0, 6);
  const step = max / ramp.length;
  const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  return (
    <Chart type="heatmap" height={300}
      series={[...WEEKDAYS].reverse().map((d) => ({ name: d, data: OPEN_HOURS.map((h, j) => ({ x: hourLabel(h), y: grid[WEEKDAYS.indexOf(d)][j] })) }))}
      options={{
        ...base, legend: { show: false },
        stroke: { width: 2, colors: [dark ? "#101828" : "#ffffff"] },
        plotOptions: { heatmap: { radius: 4, enableShades: false, colorScale: { ranges: [
          { from: 0, to: 0, color: dark ? "#1d2939" : "#f2f4f7" },
          ...ramp.map((c, i) => ({ from: i * step + 0.001, to: (i + 1) * step, color: c })),
        ] } } },
        xaxis: { ...base.xaxis, labels: { style: { fontSize: "10px" }, rotate: -45 } },
        tooltip: { ...base.tooltip, y: { formatter: (v: number) => `${v} sales` } },
      }}
    />
  );
}
