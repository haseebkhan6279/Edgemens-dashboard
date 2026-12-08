"use client";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Form";
import { exportExcel, exportPdf, formatCell, type Report } from "@/lib/export";
import { useT } from "@/lib/i18n";

export function ExportButtons({ screen, english }: { screen: Report; english: () => Report }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast.error(String(e)); } finally { setBusy(false); } };
  return (
    <div className="flex gap-2">
      <Button variant="outline" disabled={busy || !screen.rows.length} onClick={() => run(() => exportExcel([screen]))}><FileSpreadsheet className="size-4 text-emerald-600" />{t("exportExcel")}</Button>
      <Button variant="outline" disabled={busy || !screen.rows.length} onClick={() => run(() => exportPdf(english()))}><FileDown className="size-4 text-rose-600" />{t("exportPdf")}</Button>
    </div>
  );
}

/** Table on desktop, stacked cards on mobile. Numbers right-aligned; totals row bold. */
export function ReportTable({ report, highlight }: { report: Report; highlight?: (key: string, v: string | number) => string | undefined }) {
  const t = useT();
  if (!report.rows.length) return <Card><EmptyState title={t("noData")} /></Card>;
  const [first, ...rest] = report.columns;
  const cls = (k: string, v: string | number) => highlight?.(k, v) ?? "";
  return (
    <>
      <ul className="space-y-2 md:hidden">
        {[...report.rows, ...(report.totals ? [report.totals] : [])].map((row, i) => (
          <li key={i} className={`rounded-2xl border p-4 ${report.totals && i === report.rows.length ? "border-brand-200 bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10" : "border-gray-200/80 bg-white shadow-soft dark:border-gray-800 dark:bg-gray-900"}`}>
            <p className="font-semibold text-gray-900 dark:text-white">{formatCell(row[first.key], first.type)}</p>
            <dl className="num mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {rest.map((c) => <div key={c.key} className="contents"><dt className="text-gray-500">{c.label}</dt><dd className={`text-end font-medium ${cls(c.key, row[c.key])}`}>{formatCell(row[c.key], c.type)}</dd></div>)}
            </dl>
          </li>
        ))}
      </ul>
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-gray-100 dark:border-gray-800">{report.columns.map((c) => <th key={c.key} scope="col" className={`px-4 py-3 text-xs font-medium tracking-wide text-gray-500 uppercase ${c.type && c.type !== "text" ? "text-end" : "text-start"}`}>{c.label}</th>)}</tr></thead>
          <tbody>
            {report.rows.map((row, i) => (
              <tr key={i} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5">
                {report.columns.map((c) => <td key={c.key} className={`px-4 py-3 ${c.type && c.type !== "text" ? "num text-end" : "text-gray-700 dark:text-gray-300"} ${cls(c.key, row[c.key])}`}>{formatCell(row[c.key], c.type)}</td>)}
              </tr>
            ))}
          </tbody>
          {report.totals && (
            <tfoot><tr className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900 dark:border-gray-700 dark:bg-gray-800/60 dark:text-white">
              {report.columns.map((c) => <td key={c.key} className={`px-4 py-3 ${c.type && c.type !== "text" ? "num text-end" : ""} ${cls(c.key, report.totals![c.key])}`}>{formatCell(report.totals![c.key], c.type)}</td>)}
            </tr></tfoot>
          )}
        </table>
      </Card>
    </>
  );
}
