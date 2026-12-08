"use client";
import { BellRing, HandCoins } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { useMutations } from "@/lib/api";
import { formatDate, formatPKR, waLink } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { providers } from "@/lib/payments/provider";
import { SHOP } from "@/lib/shop";
import type { Customer, Db } from "@/lib/types";
import { PaymentRowEditor, type PayRow } from "@/components/pos/PaymentSheet";

export function udhaarBalances(db: Db) {
  const m = new Map<string, { balance: number; oldest: string; bills: number }>();
  for (const s of db.sales) {
    if (!s.customerId || s.paid >= s.total) continue;
    const v = m.get(s.customerId) ?? { balance: 0, oldest: s.createdAt, bills: 0 };
    v.balance += s.total - s.paid; v.bills++; if (s.createdAt < v.oldest) v.oldest = s.createdAt;
    m.set(s.customerId, v);
  }
  return [...m.entries()].map(([id, v]) => ({ c: db.customers.find((x) => x.id === id)!, ...v })).filter((x) => x.c).sort((a, b) => b.balance - a.balance);
}

export function reminderText(c: Customer, balance: number) {
  return `Assalam-o-Alaikum ${c.name.split(" ")[0]} sahab,\n${SHOP.name} mein aap ka ${formatPKR(balance)} baqaya hai. Meharbani farma kar jab mauqa mile ada kar dein. JazzCash/Easypaisa: ${SHOP.phone}\nShukriya!`;
}

export function UdhaarLedger({ db }: { db: Db }) {
  const t = useT();
  const { recordRecovery } = useMutations();
  const list = useMemo(() => udhaarBalances(db), [db]);
  const [target, setTarget] = useState<(typeof list)[number]>();
  const [row, setRow] = useState<PayRow>({ method: "cash", amount: 0, tid: "" });
  const total = list.reduce((a, x) => a + x.balance, 0);

  const save = async () => {
    if (!target) return;
    await recordRecovery(target.c.id, Math.min(row.amount, target.balance), row.method, row.tid || undefined, row.proofUrl);
    toast.success(`${formatPKR(Math.min(row.amount, target.balance))} ${t("receivedOk")}`, { description: target.c.name });
    setTarget(undefined);
  };
  const invalid = !row.amount || (providers[row.method].requiresTid && !row.tid);

  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 p-5">
        <span className="grid size-11 place-items-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-100 ring-inset dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20"><HandCoins className="size-5" strokeWidth={1.75} /></span>
        <div><p className="text-[13px] font-medium text-gray-500">{t("pendingUdhaar")}</p><p className="num text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">{formatPKR(total)}</p></div>
        <p className="num ms-auto text-sm text-gray-500">{list.length} {t("customers")}</p>
      </Card>
      {list.length === 0 ? <Card><EmptyState title={t("noData")} /></Card> : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => (
            <li key={x.c.id}>
              <Card className="p-4">
                <Link href={`/customers/${x.c.id}`} className="flex items-center gap-3">
                  <Avatar name={x.c.name} />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium text-gray-900 dark:text-white">{x.c.name}</p><p className="num text-xs text-gray-500">{x.c.phone} · {t("oldestDue")} {formatDate(x.oldest)}</p></div>
                  <p className="num text-lg font-bold text-rose-600">{formatPKR(x.balance)}</p>
                </Link>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a href={waLink(x.c.whatsapp, reminderText(x.c, x.balance))} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5"><BellRing className="size-4" />{t("sendReminder")}</a>
                  <Button onClick={() => { setTarget(x); setRow({ method: "cash", amount: x.balance, tid: "" }); }}>{t("recordPayment")}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <BottomSheet open={!!target} onOpenChange={(o) => !o && setTarget(undefined)} title={`${t("recordPayment")} · ${target?.c.name ?? ""}`}>
        {target && (
          <div className="space-y-3">
            <p className="num text-sm text-gray-500">{t("balance")}: <span className="font-semibold text-rose-600">{formatPKR(target.balance)}</span></p>
            <PaymentRowEditor row={row} onChange={setRow} />
            {row.amount > target.balance && <p className="text-xs text-amber-600">{t("overpaid")} → {formatPKR(target.balance)}</p>}
            <Button className="min-h-12 w-full" disabled={invalid} onClick={save}>{t("save")}</Button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
