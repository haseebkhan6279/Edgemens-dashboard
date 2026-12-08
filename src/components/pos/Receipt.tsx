"use client";
import { Download, MessageCircle, Printer } from "lucide-react";
import { forwardRef, useRef, useState } from "react";
import { Button } from "@/components/ui/Form";
import { formatDate, formatPKR, formatTime, waLink } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { SHOP } from "@/lib/shop";
import type { Customer, Sale } from "@/lib/types";

/** Thermal-receipt style (80mm). Fixed light colours so print/PDF look the same in dark mode. */
export const ReceiptView = forwardRef<HTMLDivElement, { sale: Sale; customer?: Customer; workerName: (id: string) => string }>(function ReceiptView({ sale, customer, workerName }, ref) {
  const t = useT();
  const due = sale.total - sale.paid;
  return (
    <div ref={ref} dir="ltr" className="print-area mx-auto w-full max-w-[320px] rounded-xl bg-white p-5 font-mono text-[12px] leading-relaxed text-gray-900 shadow-soft" style={{ fontFamily: "ui-monospace, Menlo, Consolas, monospace" }}>
      <div className="text-center">
        {SHOP.logoUrl && <img src={SHOP.logoUrl} alt="" className="mx-auto mb-1 size-12 rounded-lg object-cover" />}
        <p className="text-base font-bold tracking-wide">{SHOP.logoUrl ? "" : "✂ "}{SHOP.name}</p>
        {SHOP.receiptShowAddress && <p className="text-[11px] text-gray-600">{SHOP.address}</p>}
        <p className="text-[11px] text-gray-600">{SHOP.phone}</p>
      </div>
      <hr className="my-3 border-dashed border-gray-400" />
      <div className="flex justify-between"><span>{sale.receiptNo}</span><span>{formatDate(sale.createdAt)} {formatTime(sale.createdAt)}</span></div>
      <p>{customer ? `${customer.name} · ${customer.phone}` : t("walkInCustomer")}</p>
      <hr className="my-3 border-dashed border-gray-400" />
      {sale.items.map((i, k) => (
        <div key={k} className="mb-1">
          <div className="flex justify-between gap-2"><span>{i.qty > 1 ? `${i.qty}× ` : ""}{i.name}</span><span>{formatPKR(i.price * i.qty)}</span></div>
          {i.serviceId && <p className="text-[10px] text-gray-500">  by {workerName(i.workerId)}</p>}
        </div>
      ))}
      <hr className="my-3 border-dashed border-gray-400" />
      <Row l={t("subtotal")} r={formatPKR(sale.subtotal)} />
      {sale.discount > 0 && <Row l={sale.couponCode ? `${t("discount")} (${sale.couponCode})` : t("discount")} r={`- ${formatPKR(sale.discount)}`} />}
      {!!sale.tax && <Row l={t("tax")} r={`+ ${formatPKR(sale.tax)}`} />}
      <Row l={t("total")} r={formatPKR(sale.total)} bold />
      {sale.payments.map((p, k) => <Row key={k} l={`${t(p.method)}${p.tid ? ` (${p.tid})` : ""}`} r={formatPKR(p.amount)} />)}
      {due > 0 && <Row l={t("udhaar")} r={formatPKR(due)} bold />}
      <hr className="my-3 border-dashed border-gray-400" />
      <p className="text-center text-[11px]">{SHOP.receiptFooter}</p>
    </div>
  );
});

function Row({ l, r, bold }: { l: string; r: string; bold?: boolean }) {
  return <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}><span>{l}</span><span>{r}</span></div>;
}

export function receiptText(sale: Sale, customer?: Customer) {
  const lines = [
    `*${SHOP.name}* – Receipt ${sale.receiptNo}`,
    `${formatDate(sale.createdAt)} ${formatTime(sale.createdAt)}`,
    "",
    ...sale.items.map((i) => `• ${i.qty > 1 ? `${i.qty}× ` : ""}${i.name} – ${formatPKR(i.price * i.qty)}`),
    sale.discount ? `Discount: -${formatPKR(sale.discount)}` : "",
    sale.tax ? `Tax: +${formatPKR(sale.tax)}` : "",
    `*Total: ${formatPKR(sale.total)}*`,
    `Paid: ${formatPKR(sale.paid)}${sale.total > sale.paid ? ` · Udhaar: ${formatPKR(sale.total - sale.paid)}` : ""}`,
    "",
    customer ? `Shukriya ${customer.name.split(" ")[0]}! ${SHOP.receiptFooter}` : SHOP.receiptFooter,
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n");
}

export function ReceiptActions({ sale, customer, workerName }: { sale: Sale; customer?: Customer; workerName: (id: string) => string }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const pdf = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
      const canvas = await html2canvas(ref.current, { scale: 2, backgroundColor: "#ffffff" });
      const w = 80, h = (canvas.height / canvas.width) * w;
      const doc = new jsPDF({ unit: "mm", format: [w, h + 4] });
      doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 2, w, h);
      doc.save(`${sale.receiptNo}.pdf`);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gray-100 p-3 dark:bg-gray-800"><ReceiptView ref={ref} sale={sale} customer={customer} workerName={workerName} /></div>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={() => window.print()}><Printer className="size-4" />{t("print")}</Button>
        <Button variant="outline" onClick={pdf} disabled={busy}><Download className="size-4" />{t("downloadPdf")}</Button>
        <a href={customer ? waLink(customer.whatsapp, receiptText(sale, customer)) : `https://wa.me/?text=${encodeURIComponent(receiptText(sale))}`} target="_blank" rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 text-sm font-semibold text-white hover:bg-emerald-600">
          <MessageCircle className="size-4" />WhatsApp
        </a>
      </div>
    </div>
  );
}
