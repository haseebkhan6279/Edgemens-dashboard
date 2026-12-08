"use client";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useUi } from "@/store/ui";
import { Skeleton } from "./Card";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false, loading: () => <Skeleton className="h-[260px] w-full" /> });

/** Validated categorical palette (dataviz reference, fixed order). Light / dark steps. */
export const SERIES = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
};
/** Sequential blue ramp (light → dark) for magnitude. */
export const BLUE_RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

export function useChartTheme() {
  const dark = useUi((s) => s.theme === "dark");
  const rtl = useUi((s) => s.lang === "ur");
  const ink2 = dark ? "#9c9c9c" : "#666666";
  const grid = dark ? "#2a2f3a" : "#eef0f3";
  const base: ApexOptions = {
    chart: { fontFamily: "var(--font-poppins), sans-serif", toolbar: { show: false }, zoom: { enabled: false }, background: "transparent", foreColor: ink2, animations: { enabled: true, speed: 500 } },
    theme: { mode: dark ? "dark" : "light" },
    grid: { borderColor: grid, strokeDashArray: 4, xaxis: { lines: { show: false } }, padding: { left: 4, right: 4 } },
    dataLabels: { enabled: false },
    legend: { position: "top", horizontalAlign: rtl ? "right" : "left", fontSize: "12px", markers: { size: 5, offsetX: rtl ? 4 : -2 }, itemMargin: { horizontal: 8 } },
    tooltip: { theme: dark ? "dark" : "light" },
    xaxis: { axisBorder: { show: false }, axisTicks: { show: false }, labels: { style: { fontSize: "11px" } } },
    yaxis: { opposite: rtl, labels: { style: { fontSize: "11px" } } },
  };
  return { dark, rtl, colors: dark ? SERIES.dark : SERIES.light, base };
}

export function Chart(props: { type: "area" | "bar" | "donut" | "heatmap" | "line"; series: ApexOptions["series"]; options: ApexOptions; height?: number }) {
  return <ReactApexChart type={props.type} series={props.series} options={props.options} height={props.height ?? 280} width="100%" />;
}
