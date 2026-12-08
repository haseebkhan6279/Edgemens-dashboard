"use client";
import { formatPKR } from "./format";
import { SHOP } from "./shop";

export type ColType = "text" | "money" | "num" | "pct";
export interface ReportCol { key: string; label: string; type?: ColType }
export type ReportRow = Record<string, string | number>;
export interface Report { title: string; subtitle: string; columns: ReportCol[]; rows: ReportRow[]; totals?: ReportRow }

export function formatCell(v: string | number | undefined, type: ColType = "text") {
  if (v === undefined || v === "") return "—";
  if (typeof v !== "number") return v;
  if (type === "money") return formatPKR(v);
  if (type === "pct") return `${v.toFixed(1)}%`;
  return v.toLocaleString("en-PK");
}
const fileName = (r: Report, ext: string) => `${r.title} ${r.subtitle}`.replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-") + `.${ext}`;

/** Excel: real numbers (not formatted strings) so the owner can sum/filter; Rs number format on money columns. */
export async function exportExcel(reports: Report[], name?: string) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  for (const r of reports) {
    const aoa: (string | number)[][] = [[`${SHOP.name} – ${r.title}`], [r.subtitle], [], r.columns.map((c) => c.label)];
    for (const row of [...r.rows, ...(r.totals ? [r.totals] : [])]) aoa.push(r.columns.map((c) => row[c.key] ?? ""));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = r.columns.map((c) => ({ wch: Math.max(c.label.length + 2, c.type === "text" ? 22 : 14) }));
    r.columns.forEach((c, ci) => {
      if (c.type !== "money" && c.type !== "pct") return;
      for (let ri = 4; ri < aoa.length; ri++) {
        const cell = ws[XLSX.utils.encode_cell({ r: ri, c: ci })];
        if (cell && typeof cell.v === "number") cell.z = c.type === "money" ? '"Rs "#,##0' : '0.0"%"';
      }
    });
    XLSX.utils.book_append_sheet(wb, ws, r.title.slice(0, 31).replace(/[\/?*[\]:]/g, ""));
  }
  XLSX.writeFile(wb, name ?? fileName(reports[0], "xlsx"));
}

/** PDF: A4 table with header, zebra rows, totals row and page numbers. */
export async function exportPdf(r: Report) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: r.columns.length > 6 ? "landscape" : "portrait" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  const weights = r.columns.map((c) => (c.type === "text" || !c.type ? 2 : 1.2));
  const sum = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => ((W - 2 * M) * w) / sum);
  const rowH = 7;
  let y = 0;

  const header = () => {
    doc.setFillColor(70, 95, 255); doc.rect(0, 0, W, 22, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(`${SHOP.name} – ${r.title}`, M, 10);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(r.subtitle, M, 16);
    y = 30;
    doc.setFillColor(242, 244, 247); doc.rect(M, y - 5, W - 2 * M, rowH, "F");
    doc.setTextColor(71, 84, 103); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
    let x = M; r.columns.forEach((c, i) => { const right = c.type && c.type !== "text"; doc.text(c.label.toUpperCase(), right ? x + widths[i] - 2 : x + 2, y, { align: right ? "right" : "left" }); x += widths[i]; });
    y += rowH;
  };
  const line = (row: ReportRow, bold = false, zebra = false) => {
    if (y > H - 16) { doc.addPage(); header(); }
    if (zebra) { doc.setFillColor(249, 250, 251); doc.rect(M, y - 5, W - 2 * M, rowH, "F"); }
    if (bold) { doc.setDrawColor(208, 213, 221); doc.line(M, y - 5, W - M, y - 5); }
    doc.setTextColor(16, 24, 40); doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(9);
    let x = M;
    r.columns.forEach((c, i) => {
      const right = c.type && c.type !== "text";
      const txt = doc.splitTextToSize(String(formatCell(row[c.key], c.type)), widths[i] - 4)[0] as string;
      doc.text(txt, right ? x + widths[i] - 2 : x + 2, y, { align: right ? "right" : "left" }); x += widths[i];
    });
    y += rowH;
  };

  header();
  r.rows.forEach((row, i) => line(row, false, i % 2 === 1));
  if (r.totals) line(r.totals, true);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(152, 162, 179);
    doc.text(`Generated ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} PKT`, M, H - 6);
    doc.text(`Page ${i} / ${pages}`, W - M, H - 6, { align: "right" });
  }
  doc.save(fileName(r, "pdf"));
}
