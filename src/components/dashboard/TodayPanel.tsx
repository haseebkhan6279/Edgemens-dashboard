"use client";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Lock, Minus, Plus, Wallet, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { QuickSaleSheet } from "@/components/pos/QuickSale";
import type { todaySummary } from "@/lib/cash";
import { formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";

type Summary = ReturnType<typeof todaySummary>;

/**
 * The owner's daily answer in one card: money in, money out, cash that should be in the drawer,
 * plus the three actions he takes all day (sale, quick amount, expense) and closing the day.
 */
export function TodayPanel({ db, s }: { db?: Db; s?: Summary }) {
  const t = useT();
  const [quick, setQuick] = useState(false);
  const [expense, setExpense] = useState(false);
  if (!s || !db) return <Skeleton className="h-[260px] w-full rounded-2xl" />;
  const methods = (["cash", "jazzcash", "easypaisa", "bank", "card"] as const).filter((m) => s.byMethod[m] > 0);

  return (
    <Card className="overflow-hidden p-0">
      <div className="grid divide-y divide-gray-100 md:grid-cols-3 md:divide-x md:divide-y-0 rtl:md:divide-x-reverse dark:divide-gray-800">
        <Stat icon={ArrowDownRight} tone="text-emerald-600" label={t("cashIn")} value={s.received}>
          {methods.length ? methods.map((m) => <Row key={m} l={t(m)} v={s.byMethod[m]} />) : <p className="text-xs text-gray-400">—</p>}
          {s.udhaarGiven > 0 && <Row l={t("udhaarGiven")} v={s.udhaarGiven} muted />}
        </Stat>
        <Stat icon={ArrowUpRight} tone="text-rose-600" label={t("moneyOut")} value={s.expenses + s.flow.payouts + s.flow.advances}>
          <Row l={`${t("expenses")} (${s.expenseCount})`} v={s.expenses} />
          {s.flow.advances > 0 && <Row l={t("advances")} v={s.flow.advances} />}
          {s.flow.payouts > 0 && <Row l={t("payouts")} v={s.flow.payouts} />}
        </Stat>
        <Stat icon={Wallet} tone="text-gray-900 dark:text-white" label={t("cashInDrawer")} value={s.drawer} strong>
          <p className="num text-xs text-gray-500">{formatPKR(s.opening)} {t("openingShort")} {s.flow.net < 0 ? "−" : "+"} {formatPKR(Math.abs(s.flow.net))}</p>
          {s.closed
            ? <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><Lock className="size-3.5" />{t("dayClosed")} · {formatPKR(s.closed.counted)}</p>
            : <Link href="/reports?tab=closing" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"><Lock className="size-3.5" />{t("closeDay")} →</Link>}
        </Stat>
      </div>

      {s.unbilled.length > 0 && (
        <div className="border-t border-amber-200/70 bg-amber-50/60 px-5 py-3 dark:border-amber-500/20 dark:bg-amber-500/5">
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300"><AlertCircle className="size-4" />{t("notBilled")} ({s.unbilled.length})</p>
          <ul className="flex flex-wrap gap-2">
            {s.unbilled.map((b) => {
              const amt = db.services.filter((x) => b.serviceIds.includes(x.id)).reduce((a, x) => a + x.price, 0);
              const c = db.customers.find((x) => x.id === b.customerId);
              return (
                <li key={b.id}>
                  <Link href={`/pos?booking=${b.id}`} className="flex min-h-10 items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 text-sm dark:border-amber-500/30 dark:bg-gray-900">
                    <span className="num text-xs text-gray-500">{formatTime(b.start)}</span>
                    <span className="font-medium text-gray-900 dark:text-white">{c?.name.split(" ")[0]}</span>
                    <span className="num font-semibold text-amber-700 dark:text-amber-300">{t("charge")} {formatPKR(amt)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 border-t border-gray-100 p-3 dark:border-gray-800">
        <Link href="/pos" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gray-900 text-sm font-semibold text-white transition active:scale-[0.98] dark:bg-white dark:text-gray-900"><Plus className="size-4" />{t("addSale")}</Link>
        <button type="button" onClick={() => setQuick(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-900 transition active:scale-[0.98] dark:border-gray-700 dark:text-white"><Zap className="size-4" />{t("quickSale")}</button>
        <button type="button" onClick={() => setExpense(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-900 transition active:scale-[0.98] dark:border-gray-700 dark:text-white"><Minus className="size-4" />{t("addExpenseShort")}</button>
      </div>
      <QuickSaleSheet open={quick} onOpenChange={setQuick} />
      <ExpenseForm open={expense} onOpenChange={setExpense} />
    </Card>
  );
}

function Stat({ icon: Icon, tone, label, value, strong, children }: { icon: typeof Wallet; tone: string; label: string; value: number; strong?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`p-5 ${strong ? "bg-gray-50/70 dark:bg-white/[0.02]" : ""}`}>
      <p className="flex items-center gap-2 text-[13px] font-medium text-gray-500 dark:text-gray-400"><Icon className={`size-4 ${tone}`} />{label}</p>
      <p className="num mt-1 text-[28px] leading-tight font-semibold tracking-tight text-gray-900 dark:text-white">{formatPKR(value)}</p>
      <div className="mt-2 space-y-0.5">{children}</div>
    </div>
  );
}

function Row({ l, v, muted }: { l: string; v: number; muted?: boolean }) {
  return <p className={`num flex justify-between text-xs ${muted ? "text-amber-700 dark:text-amber-300" : "text-gray-500 dark:text-gray-400"}`}><span>{l}</span><span>{formatPKR(v)}</span></p>;
}
