"use client";
import { Check, ImageIcon, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Form";
import { useMutations } from "@/lib/api";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";
import { METHOD_ICON } from "@/components/pos/PaymentSheet";

export const pendingPayments = (db: Db) =>
  db.sales.flatMap((s) => s.payments.map((p, index) => ({ s, p, index }))).filter((x) => x.p.verification === "pending")
    .sort((a, b) => (b.p.at ?? b.s.createdAt).localeCompare(a.p.at ?? a.s.createdAt));

export function Verification({ db }: { db: Db }) {
  const t = useT();
  const { setVerification } = useMutations();
  const [proof, setProof] = useState<string>();
  const list = pendingPayments(db);
  if (!list.length) return <Card><EmptyState title={t("noPending")} /></Card>;
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map(({ s, p, index }) => {
          const Icon = METHOD_ICON[p.method];
          const c = db.customers.find((x) => x.id === s.customerId);
          return (
            <li key={`${s.id}-${index}`}>
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15"><Icon className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="num text-lg font-bold text-gray-900 dark:text-white">{formatPKR(p.amount)}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">{t(p.method)} · {c?.name ?? t("walkIn")}</p>
                    <p className="num text-xs text-gray-500">{s.receiptNo} · {formatDate(p.at ?? s.createdAt)} {formatTime(p.at ?? s.createdAt)}</p>
                  </div>
                  {p.proofUrl
                    ? <button type="button" onClick={() => setProof(p.proofUrl)} aria-label={t("viewProof")} className="overflow-hidden rounded-lg ring-1 ring-gray-200 dark:ring-gray-700"><img src={p.proofUrl} alt="" className="size-12 object-cover" /></button>
                    : <span className="grid size-12 place-items-center rounded-lg bg-gray-100 text-gray-400 dark:bg-gray-800" title="No screenshot"><ImageIcon className="size-5" /></span>}
                </div>
                <p className="num mt-3 rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-gray-800/60"><span className="text-gray-500">TID </span><span className="font-semibold tracking-wide select-all">{p.tid ?? "—"}</span></p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" className="text-rose-600" onClick={() => { setVerification(s.id, index, "rejected"); toast.error(`${t("rejected")} · ${p.tid}`); }}><X className="size-4" />{t("reject")}</Button>
                  <Button className="!bg-emerald-500 hover:!bg-emerald-600" onClick={() => { setVerification(s.id, index, "verified"); toast.success(`${t("verified")} · ${p.tid}`); }}><Check className="size-4" />{t("verify")}</Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <BottomSheet open={!!proof} onOpenChange={(o) => !o && setProof(undefined)} title={t("proof")}>
        {proof && <img src={proof} alt={t("proof")} className="mx-auto max-h-[70dvh] rounded-xl" />}
      </BottomSheet>
    </>
  );
}
