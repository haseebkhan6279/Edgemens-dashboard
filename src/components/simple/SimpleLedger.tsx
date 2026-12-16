"use client";
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { Button, Segmented } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDb } from "@/lib/api";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { ledger, periodBounds, periodSummary, type LedgerLine } from "@/lib/simple";
import { useNow } from "@/lib/useNow";
import { ymd } from "@/lib/workers";

const money = (n: number) => `${n < 0 ? "−" : ""}${formatPKR(Math.abs(n))}`;
const noon = (d: string) => `${d}T12:00:00`;

/**
 * The shop's statement. Daily: every rupee in and out, in order, with the cash drawer and JazzCash balance after
 * each line. Monthly: one line per day (customers, money in, expenses, workers, owner took, left) with totals.
 */
export function SimpleLedger() {
  const t = useT();
  const db = useDb().data;
  const now = useNow();
  const [mode, setMode] = useState<"day" | "month">("day");
  const [offset, setOffset] = useState(0);
  const today = now ? ymd(now) : "";

  // The day or month shown: today / this month, moved back with the arrows.
  const day = now ? ymd(mode === "day" ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset) : new Date(now.getFullYear(), now.getMonth() + offset, 1)) : "";
  const { from, to } = day ? periodBounds(day, mode) : { from: "", to: "" };
  const title = !day ? "" : mode === "day" ? formatDate(noon(day)) : new Date(noon(day)).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const daily = useMemo(() => (db && from && mode === "day" ? ledger(db, from, to) : null), [db, from, to, mode]);
  const monthly = useMemo(() => {
    if (!db || !from || mode !== "month") return null;
    const days: string[] = [];
    for (let d = new Date(noon(from)); ymd(d) <= to && ymd(d) <= today; d.setDate(d.getDate() + 1)) days.push(ymd(d));
    const rows = days.map((d) => ({ d, s: periodSummary(db, d, d) })).filter((r) => r.s.customers || r.s.moneyIn || r.s.moneyOut || r.s.ownerTotal).reverse();
    return { rows, total: periodSummary(db, from, to), balance: ledger(db, from, to) };
  }, [db, from, to, mode, today]);

  const workerName = (id: string) => db?.workers.find((w) => w.id === id)?.name ?? "";
  const describe = (l: LedgerLine) => {
    const names = l.workerIds.map(workerName).filter(Boolean).join(" + ");
    switch (l.kind) {
      case "entry": return { title: l.title || t("walkIn"), sub: names };
      case "expense": return { title: t(l.title as TKey), sub: l.note };
      case "owner": return { title: t("owner_took"), sub: l.note };
      case "advance": return { title: `${t("moneyTaken")} · ${names}`, sub: l.note };
      case "payout": return { title: `${t("payouts")} · ${names}`, sub: undefined };
    }
  };

  return (
    <div className="space-y-4 print:space-y-2">
      <PageHeader title={t("ledger")} subtitle={t("ledgerHint")}
        actions={<span className="print:hidden"><Button variant="outline" onClick={() => window.print()}><Printer className="size-5" />{t("print")}</Button></span>} />

      <div className="print:hidden">
        <Segmented label={t("ledger")} value={mode} onChange={(m) => { setMode(m); setOffset(0); }} options={[
          { value: "day", label: t("lg_daily"), icon: CalendarDays },
          { value: "month", label: t("lg_monthly"), icon: CalendarRange },
        ]} />
      </div>

      <div className="flex items-center justify-between gap-2 rounded-2xl border border-gray-200/80 bg-white px-2 py-2 dark:border-white/[0.06] dark:bg-gray-900">
        <button type="button" aria-label={t("lg_prev")} onClick={() => setOffset(offset - 1)} className="grid size-11 place-items-center rounded-xl text-gray-600 hover:bg-gray-100 print:hidden dark:text-gray-300 dark:hover:bg-white/5"><ChevronLeft className="size-5 rtl:rotate-180" /></button>
        <p className="num text-center font-semibold text-gray-900 dark:text-white">{title}</p>
        <button type="button" aria-label={t("lg_next")} disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="grid size-11 place-items-center rounded-xl text-gray-600 hover:bg-gray-100 disabled:opacity-30 print:hidden dark:text-gray-300 dark:hover:bg-white/5"><ChevronRight className="size-5 rtl:rotate-180" /></button>
      </div>

      {!db || !now ? <Skeleton className="h-96 rounded-2xl" /> : mode === "day" && daily ? (
        <>
          <Balances t={t} openCash={daily.openCash} openAccount={daily.openAccount} totalIn={daily.totalIn} totalOut={daily.totalOut} closeCash={daily.closeCash} closeAccount={daily.closeAccount} />
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 dark:bg-gray-800/60">
                  <tr>
                    <th className="px-3 py-2.5 text-start font-medium">{t("lg_time")}</th>
                    <th className="px-3 py-2.5 text-start font-medium">{t("lg_details")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("cashIn")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("moneyOut")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("cash")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("jazzcash")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  <tr className="bg-gray-50/60 font-medium dark:bg-gray-800/30">
                    <td className="px-3 py-2.5" colSpan={4}>{t("lg_opening")}{daily.openCounted ? ` · ${t("openingCash")}` : ""}</td>
                    <td className="num px-3 py-2.5 text-end">{money(daily.openCash)}</td>
                    <td className="num px-3 py-2.5 text-end">{money(daily.openAccount)}</td>
                  </tr>
                  {daily.rows.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-gray-500">{t("noEntries")}</td></tr>}
                  {daily.rows.map((r) => {
                    const d = describe(r);
                    return (
                      <tr key={r.id}>
                        <td className="num px-3 py-2.5 whitespace-nowrap text-gray-500">{formatTime(r.at)}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-gray-900 dark:text-white">{d.title}</p>
                          <p className="text-xs text-gray-500">{t(r.method as TKey)}{d.sub ? ` · ${d.sub}` : ""}{r.note?.startsWith("tip:") ? ` · ${t("tips")} ${formatPKR(Number(r.note.slice(4)))}` : ""}</p>
                        </td>
                        <td className="num px-3 py-2.5 text-end font-medium text-emerald-700 dark:text-emerald-400">{r.amountIn ? formatPKR(r.amountIn) : ""}</td>
                        <td className="num px-3 py-2.5 text-end font-medium text-rose-600 dark:text-rose-400">{r.amountOut ? formatPKR(r.amountOut) : ""}</td>
                        <td className={`num px-3 py-2.5 text-end ${r.cash ? "text-gray-900 dark:text-white" : "text-gray-400"}`}>{money(r.cashBalance)}</td>
                        <td className={`num px-3 py-2.5 text-end ${r.cash ? "text-gray-400" : "text-gray-900 dark:text-white"}`}>{money(r.accountBalance)}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-gray-50/60 font-semibold dark:bg-gray-800/30">
                    <td className="px-3 py-2.5" colSpan={2}>{t("lg_closing")}</td>
                    <td className="num px-3 py-2.5 text-end text-emerald-700 dark:text-emerald-400">{formatPKR(daily.totalIn)}</td>
                    <td className="num px-3 py-2.5 text-end text-rose-600 dark:text-rose-400">{formatPKR(daily.totalOut)}</td>
                    <td className="num px-3 py-2.5 text-end">{money(daily.closeCash)}</td>
                    <td className="num px-3 py-2.5 text-end">{money(daily.closeAccount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : monthly ? (
        <>
          <Balances t={t} openCash={monthly.balance.openCash} openAccount={monthly.balance.openAccount} totalIn={monthly.balance.totalIn} totalOut={monthly.balance.totalOut} closeCash={monthly.balance.closeCash} closeAccount={monthly.balance.closeAccount} />
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 dark:bg-gray-800/60">
                  <tr>
                    <th className="px-3 py-2.5 text-start font-medium">{t("date")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("todayEntries")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("cashIn")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("expenses")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("payouts")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("owner_took")}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t("lg_left")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {monthly.rows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-500">{t("noEntries")}</td></tr>}
                  {monthly.rows.map(({ d, s }) => (
                    <tr key={d} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5" onClick={() => { setMode("day"); setOffset(Math.round((new Date(noon(d)).getTime() - new Date(noon(today)).getTime()) / 86400000)); }}>
                      <td className="num px-3 py-2.5 whitespace-nowrap font-medium text-gray-900 dark:text-white">{formatDate(noon(d))}</td>
                      <Num v={s.customers} plain />
                      <Num v={s.moneyIn} tone="text-emerald-700 dark:text-emerald-400" />
                      <Num v={s.expenseTotal} />
                      <Num v={s.advanceTotal + s.payoutTotal} />
                      <Num v={s.ownerTotal} />
                      <td className={`num px-3 py-2.5 text-end font-semibold ${s.net < 0 ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}>{money(s.net)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50/60 font-semibold dark:bg-gray-800/30">
                    <td className="px-3 py-2.5">{t("lg_total")}</td>
                    <Num v={monthly.total.customers} plain />
                    <Num v={monthly.total.moneyIn} tone="text-emerald-700 dark:text-emerald-400" />
                    <Num v={monthly.total.expenseTotal} />
                    <Num v={monthly.total.advanceTotal + monthly.total.payoutTotal} />
                    <Num v={monthly.total.ownerTotal} />
                    <td className="num px-3 py-2.5 text-end">{money(monthly.total.net)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
          <p className="text-xs text-gray-500 print:hidden">{t("lg_tapDay")}</p>
          <MonthReport t={t} s={monthly.total} workerName={workerName} />
        </>
      ) : null}
    </div>
  );
}

function Num({ v, tone, plain }: { v: number; tone?: string; plain?: boolean }) {
  return <td className={`num px-3 py-2.5 text-end ${v ? tone ?? "text-gray-700 dark:text-gray-200" : "text-gray-300 dark:text-gray-600"}`}>{v ? (plain ? v : formatPKR(v)) : "–"}</td>;
}

/** Opening → in / out → closing, for the cash drawer and JazzCash. */
function Balances({ t, openCash, openAccount, totalIn, totalOut, closeCash, closeAccount }: { t: ReturnType<typeof useT>; openCash: number; openAccount: number; totalIn: number; totalOut: number; closeCash: number; closeAccount: number }) {
  const box = "rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-white/[0.06] dark:bg-gray-900";
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className={box}><p className="text-xs text-gray-500">{t("lg_opening")}</p><p className="num mt-1 font-semibold text-gray-900 dark:text-white">{money(openCash + openAccount)}</p><p className="num mt-0.5 text-xs text-gray-500">{t("cash")} {money(openCash)} · {t("jazzcash")} {money(openAccount)}</p></div>
      <div className={box}><p className="text-xs text-gray-500">{t("cashIn")}</p><p className="num mt-1 font-semibold text-emerald-700 dark:text-emerald-400">+ {formatPKR(totalIn)}</p></div>
      <div className={box}><p className="text-xs text-gray-500">{t("moneyOut")}</p><p className="num mt-1 font-semibold text-rose-600 dark:text-rose-400">− {formatPKR(totalOut)}</p></div>
      <div className="rounded-2xl bg-gray-900 p-4 text-white dark:bg-white dark:text-gray-900"><p className="text-xs opacity-70">{t("lg_closing")}</p><p className="num mt-1 font-semibold">{money(closeCash + closeAccount)}</p><p className="num mt-0.5 text-xs opacity-70">{t("cash")} {money(closeCash)} · {t("jazzcash")} {money(closeAccount)}</p></div>
    </section>
  );
}

type Summary = ReturnType<typeof periodSummary>;

/**
 * Month-end report: money in by how it was paid, every expense grouped by type (rent, bills, salaries…),
 * what each worker was given (paid + taken early), and the month's profit. Owner took is shown apart:
 * it is the owner's own money, not a shop cost.
 */
function MonthReport({ t, s, workerName }: { t: ReturnType<typeof useT>; s: Summary; workerName: (id: string) => string }) {
  const shopExpenses = s.expenses.filter((e) => e.category !== "owner_took").sort((a, b) => a.date.localeCompare(b.date));
  const groups = [...new Set(shopExpenses.map((e) => e.category))]
    .map((c) => ({ c, items: shopExpenses.filter((e) => e.category === c) }))
    .map((g) => ({ ...g, total: g.items.reduce((a, e) => a + e.amount, 0) }))
    .sort((a, b) => b.total - a.total);
  const workerIds = [...new Set([...s.payouts.map((p) => p.workerId), ...s.advances.map((a) => a.workerId)])];
  const workers = workerIds.map((id) => {
    const paid = s.payouts.filter((p) => p.workerId === id).reduce((a, p) => a + p.net, 0);
    const taken = s.advances.filter((a) => a.workerId === id).reduce((a, x) => a + x.amount, 0);
    return { id, name: workerName(id), paid, taken, total: paid + taken };
  }).sort((a, b) => b.total - a.total);
  const workerTotal = s.advanceTotal + s.payoutTotal;
  const head = "flex items-center justify-between gap-3 border-b border-gray-100 pb-2 font-semibold text-gray-900 dark:border-gray-800 dark:text-white";
  const line = "flex items-center justify-between gap-3 py-1.5 text-sm";

  return (
    <Card className="space-y-6 p-4 md:p-6 print:break-before-page">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t("mr_title")}</h2>

      <section>
        <p className={head}><span>{t("cashIn")}</span><span className="num text-emerald-700 dark:text-emerald-400">{formatPKR(s.moneyIn)}</span></p>
        <div className="divide-y divide-gray-50 dark:divide-gray-800/60">
          <p className={line}><span className="text-gray-600 dark:text-gray-300">{t("mr_customers", { n: s.customers })} · {t("cash")}</span><span className="num">{formatPKR(s.cash)}</span></p>
          <p className={line}><span className="text-gray-600 dark:text-gray-300">{t("jazzcash")}</span><span className="num">{formatPKR(s.jazzcash)}</span></p>
          {s.other > 0 && <p className={line}><span className="text-gray-600 dark:text-gray-300">{t("otherMethods")}</span><span className="num">{formatPKR(s.other)}</span></p>}
          <p className={line}><span className="text-gray-600 dark:text-gray-300">{t("tips")}</span><span className="num">{formatPKR(s.tips)}</span></p>
        </div>
      </section>

      <section>
        <p className={head}><span>{t("mr_expenses")}</span><span className="num text-rose-600 dark:text-rose-400">− {formatPKR(s.expenseTotal)}</span></p>
        {groups.length === 0 ? <p className="py-3 text-sm text-gray-500">{t("noData")}</p> : groups.map((g) => (
          <div key={g.c} className="mt-3">
            <p className="flex justify-between text-sm font-medium text-gray-800 dark:text-gray-100"><span>{t(g.c as TKey)}</span><span className="num">{formatPKR(g.total)}</span></p>
            <ul className="mt-1 border-s-2 border-gray-100 ps-3 dark:border-gray-800">
              {g.items.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-1 text-xs text-gray-500">
                  <span className="min-w-0 truncate"><span className="num">{formatDate(e.date)}</span>{e.note ? ` · ${e.note}` : ""} · {t(e.method as TKey)}</span>
                  <span className="num shrink-0">{formatPKR(e.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section>
        <p className={head}><span>{t("mr_workers")}</span><span className="num text-rose-600 dark:text-rose-400">− {formatPKR(workerTotal)}</span></p>
        {workers.length === 0 ? <p className="py-3 text-sm text-gray-500">{t("noData")}</p> : (
          <div className="divide-y divide-gray-50 dark:divide-gray-800/60">
            {workers.map((w) => (
              <div key={w.id} className={line}>
                <span className="min-w-0">
                  <span className="font-medium text-gray-800 dark:text-gray-100">{w.name}</span>
                  <span className="num block text-xs text-gray-500">{t("mr_paid")} {formatPKR(w.paid)} · {t("moneyTaken")} {formatPKR(w.taken)}</span>
                </span>
                <span className="num">{formatPKR(w.total)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={`rounded-2xl p-4 ${s.net < 0 ? "bg-rose-50 dark:bg-rose-500/10" : "bg-emerald-50 dark:bg-emerald-500/10"}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-gray-900 dark:text-white">{s.net < 0 ? t("mr_loss") : t("mr_profit")}</p>
            <p className="text-xs text-gray-600 dark:text-gray-300">{t("mr_profitHint")}</p>
          </div>
          <p className={`num text-2xl font-semibold ${s.net < 0 ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}>{money(s.net)}</p>
        </div>
        <p className="num mt-2 text-xs text-gray-600 dark:text-gray-300">{formatPKR(s.moneyIn)} − {formatPKR(s.expenseTotal)} − {formatPKR(workerTotal)}</p>
        {s.ownerTotal > 0 && <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">{t("mr_ownerNote", { a: formatPKR(s.ownerTotal), b: money(s.net - s.ownerTotal) })}</p>}
      </section>
    </Card>
  );
}
