"use client";
import { HandCoins, ReceiptText, ShieldCheck, QrCode, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { DataTable, type Col } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Chip, Segmented } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useDb } from "@/lib/api";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { PAYMENT_METHODS, type PaymentMethod, type Sale, type SalePayment } from "@/lib/types";
import { METHOD_ICON } from "@/components/pos/PaymentSheet";
import { PayUsCard } from "./PayUsCard";
import { UdhaarLedger } from "./UdhaarLedger";
import { pendingPayments, Verification } from "./Verification";

type Tab = "transactions" | "verification" | "udhaar" | "payUs";
type Tx = { id: string; at: string; s: Sale; p: SalePayment; customer: string };

export function PaymentsPage() {
  const t = useT();
  const { data: db } = useDb();
  const initial = useSearchParams().get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(initial && ["transactions", "verification", "udhaar", "payUs"].includes(initial) ? initial : "udhaar");
  const [method, setMethod] = useState<PaymentMethod | "all">("all");

  const txs = useMemo<Tx[]>(() => {
    if (!db) return [];
    const name = new Map(db.customers.map((c) => [c.id, c.name]));
    return db.sales.slice(-400).flatMap((s) => s.payments.map((p, i) => ({ id: `${s.id}-${i}`, at: p.at ?? s.createdAt, s, p, customer: s.customerId ? name.get(s.customerId) ?? "" : t("walkIn") })))
      .filter((x) => method === "all" || x.p.method === method).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 150);
  }, [db, method, t]);

  const columns = useMemo<Col<Tx>[]>(() => [
    { id: "at", accessorFn: (r) => r.at, header: t("date"), cell: ({ row: { original: r } }) => <span className="num">{formatDate(r.at)} · {formatTime(r.at)}</span> },
    { id: "receipt", accessorFn: (r) => r.s.receiptNo, header: t("receiptNo"), cell: ({ row: { original: r } }) => <Link href={`/pos?receipt=${r.s.receiptNo}`} className="num font-medium text-brand-600 hover:underline dark:text-brand-300">{r.s.receiptNo}</Link> },
    { accessorKey: "customer", header: t("customer") },
    { id: "method", accessorFn: (r) => r.p.method, header: t("method"), cell: ({ row: { original: r } }) => { const I = METHOD_ICON[r.p.method]; return <span className="inline-flex items-center gap-2"><I className="size-4 text-gray-400" />{t(r.p.method)}</span>; } },
    { id: "tid", accessorFn: (r) => r.p.tid ?? "", header: "TID", cell: ({ getValue }) => <span className="num text-xs">{(getValue() as string) || "—"}</span> },
    { id: "status", accessorFn: (r) => r.p.verification, header: t("status"), cell: ({ row: { original: r } }) => r.p.verification === "not_required" ? <span className="text-gray-400">—</span> : <StatusBadge status={r.p.verification as TKey} /> },
    { id: "amount", accessorFn: (r) => r.p.amount, header: t("amount"), cell: ({ getValue }) => <span className="num font-semibold text-gray-900 dark:text-white">{formatPKR(getValue() as number)}</span> },
  ], [t]);

  const pending = db ? pendingPayments(db).length : 0;
  return (
    <div className="space-y-4">
      <PageHeader title={t("payments")} />
      {/* Payments waiting to be checked go first, so they are never hidden under More. */}
      <Segmented label={t("payments")} value={tab} onChange={setTab} options={[
        ...(pending ? [{ value: "verification" as Tab, label: `${t("verification")} (${pending})`, icon: ShieldCheck }] : []),
        { value: "udhaar", label: t("udhaarLedger"), icon: HandCoins },
        { value: "transactions", label: t("transactions"), icon: ReceiptText },
        ...(pending ? [] : [{ value: "verification" as Tab, label: t("verification"), icon: ShieldCheck }]),
        { value: "payUs", label: t("payUs"), icon: QrCode },
      ]} />
      {pending > 0 && tab !== "verification" && (
        <button type="button" onClick={() => setTab("verification")} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 text-start text-base font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldCheck className="size-5 shrink-0" /><span className="flex-1">{t("verification")} ({pending})</span><ChevronRight aria-hidden className="size-5 shrink-0 rtl:rotate-180" />
        </button>
      )}
      {!db ? <Skeleton className="h-96 rounded-2xl" /> : tab === "verification" ? <Verification db={db} /> : tab === "udhaar" ? <UdhaarLedger db={db} /> : tab === "payUs" ? <PayUsCard /> : (
        <>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            <Chip active={method === "all"} onClick={() => setMethod("all")}>{t("allMethods")}</Chip>
            {PAYMENT_METHODS.map((m) => <Chip key={m} active={method === m} onClick={() => setMethod(m)}>{t(m)}</Chip>)}
          </div>
          {txs.length === 0 ? <Card><EmptyState title={t("noData")} /></Card> : (
            <>
              <ul className="space-y-2 lg:hidden">
                {txs.map((x) => { const I = METHOD_ICON[x.p.method]; return (
                  <li key={x.id}><Link href={`/pos?receipt=${x.s.receiptNo}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-soft dark:border-gray-800 dark:bg-gray-900">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"><I className="size-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-gray-900 dark:text-white">{x.customer}</span><span className="num block truncate text-xs text-gray-500">{x.s.receiptNo} · {formatDate(x.at)} {formatTime(x.at)}{x.p.tid ? ` · ${x.p.tid}` : ""}</span></span>
                    <span className="text-end"><span className="num block text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(x.p.amount)}</span>{x.p.verification !== "not_required" && <StatusBadge status={x.p.verification as TKey} />}</span>
                  </Link></li>
                ); })}
              </ul>
              <Card className="hidden lg:block"><DataTable data={txs} columns={columns} /></Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
