"use client";
import { Crown, Sunrise, Wallet, Landmark, CalendarDays, CalendarRange, CalendarClock, ArrowDownLeft, ArrowUpRight, Banknote, HandCoins, PiggyBank, Receipt, Smartphone, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { Card, Skeleton } from "@/components/ui/Card";
import { confirmAsk } from "@/components/ui/Confirm";
import { Button, DateInput, Field, Input, Segmented } from "@/components/ui/Form";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { KpiCard } from "@/components/ui/KpiCard";
import { Avatar } from "@/components/ui/PageHeader";
import { useDb, useMutations } from "@/lib/api";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { useSettings } from "@/lib/shop";
import { periodBounds, periodSummary, saleWorkerId, saleWorkerIds } from "@/lib/simple";
import { useNow } from "@/lib/useNow";
import type { Expense, Sale } from "@/lib/types";
import { usePerms } from "@/lib/useCurrentUser";
import { can } from "@/lib/permissions";
import { ymd } from "@/lib/workers";
import { EntryForm } from "./EntryForm";
import { MoneyTakenForm } from "./MoneyTakenForm";
import { OwnerTookForm } from "./OwnerTookForm";

/** The owner's one screen: today's money in and out, every customer entry, and what went out. */
export function SimpleHome() {
  const t = useT();
  const { data: db, isError, refetch } = useDb();
  const now = useNow();
  const { voidSale, deleteExpense, deleteAdvance, setOpening } = useMutations();
  const [openingInput, setOpeningInput] = useState("");
  const shopName = useSettings((s) => s.shop.name);
  const [picked, setDay] = useState<string>();
  const [editSale, setEditSale] = useState<Sale>();
  const [editExpense, setEditExpense] = useState<Expense>();
  const [sheet, setSheet] = useState<"entry" | "expense" | "money" | "owner" | "opening" | null>(null);
  const today = now ? ymd(now) : "";
  const day = picked ?? today;
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const range = day ? periodBounds(day, period) : null;
  const v = useMemo(() => (db && range ? periodSummary(db, range.from, range.to) : null), [db, range?.from, range?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const many = period !== "day";
  const rangeText = range && many ? `${formatDate(`${range.from}T12:00:00`)} – ${formatDate(`${range.to}T12:00:00`)}` : "";

  const customer = (id?: string) => db?.customers.find((c) => c.id === id);
  const worker = (id?: string) => db?.workers.find((w) => w.id === id);
  const { role, boss, mayChange } = usePerms();
  // Owner and manager both record money the owner took (the manager often hands it over).
  const mayAdvance = can.giveAdvance(role), isOwner = role === "owner" || role === "manager";
  // Subhan may remove any entry; the manager only today's; a view-only owner none.
  const isToday = (iso: string) => mayChange(iso);

  const out = v ? [
    ...v.expenses.map((e) => ({ id: e.id, kind: "expense" as const, label: t(e.category as TKey), note: e.note, amount: e.amount, at: e.date })),
    ...v.advances.map((a) => ({ id: a.id, kind: "advance" as const, label: `${t("moneyTaken")} · ${worker(a.workerId)?.name ?? ""}`, note: a.note, amount: a.amount, locked: !!a.payoutId, at: `${a.date}T12:00:00` })),
    ...v.payouts.map((p) => ({ id: p.id, kind: "payout" as const, label: `${t("payouts")} · ${worker(p.workerId)?.name ?? ""}`, note: undefined, amount: p.net, locked: true, at: p.paidAt })),
  ] : [];

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="hero-grid flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-gray-200/80 bg-white p-5 shadow-soft md:p-7 dark:border-gray-800 dark:bg-gray-900">
        <div className="min-w-0">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/80 px-2.5 py-1 text-xs font-medium text-gray-600 dark:border-gray-700 dark:bg-gray-900/80 dark:text-gray-300">
            <span className="size-1.5 rounded-full bg-brand-500" />{shopName}
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 md:text-2xl dark:text-white">{period === "day" && day === today ? t("entryTitle") : t("periodTitle")}</h1>
          <p className="mt-1 text-sm text-gray-500">{rangeText ? <span className="num">{rangeText}</span> : t("entryHint")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label={t("period")} value={period} onChange={setPeriod} options={[
            { value: "day", label: t("dayView"), icon: CalendarClock },
            { value: "week", label: t("weekView"), icon: CalendarRange },
            { value: "month", label: t("monthOnly"), icon: CalendarDays },
          ]} />
          <div className="w-44">
          <DateInput display={day ? formatDate(`${day}T12:00:00`) : ""} value={day} max={today} onChange={(e) => setDay(e.target.value || undefined)} aria-label={t("date")} />
          </div>
        </div>
      </header>

      {isError && !db && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span className="flex-1">{t("loadFailed")}</span>
          <Button variant="outline" onClick={() => refetch()}>{t("acc_retry")}</Button>
        </div>
      )}

      <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${mayAdvance && isOwner ? "lg:grid-cols-4" : mayAdvance || isOwner ? "lg:grid-cols-3" : ""}`}>
        <Button className="min-h-14 text-base" onClick={() => setSheet("entry")}><UserPlus className="size-5" />{t("newEntry")}</Button>
        <Button variant="outline" className="min-h-14" onClick={() => setSheet("expense")}><Receipt className="size-5" />{t("addExpenseShort")}</Button>
        {mayAdvance && <Button variant="outline" className="min-h-14" onClick={() => setSheet("money")}><HandCoins className="size-5" />{t("workerTookMoney")}</Button>}
        {isOwner && <Button variant="outline" className="min-h-14" onClick={() => setSheet("owner")}><Crown className="size-5" />{t("ownerTookMoney")}</Button>}
      </div>

      {/* End of day: what should be in the cash drawer, and what sits in JazzCash / bank. */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <KpiCard variant="solid" loading={!v} index={0} icon={Wallet} label={t("cashInHand")} value={`${(v?.cashInHand ?? 0) < 0 ? "−" : ""}${formatPKR(Math.abs(v?.cashInHand ?? 0))}`} hint={t("cashInHandHint")} />
        <KpiCard variant="tint" loading={!v} index={1} icon={Landmark} label={t("inAccount")} value={`${(v?.inAccount ?? 0) < 0 ? "−" : ""}${formatPKR(Math.abs(v?.inAccount ?? 0))}`} hint={t("inAccountHint")} />
      </section>

      {/* Morning cash: counted when the shop opens. Anyone can enter it once; only the owner can change it later. */}
      {v && (() => {
        const startDay = range?.from ?? day;
        const mayEditOpening = !v.opening ? mayChange(`${startDay}T12:00:00`) || boss : boss;
        return (
          <div className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 ${v.opening ? "border-gray-200/80 bg-white dark:border-white/[0.06] dark:bg-gray-900" : "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10"}`}>
            <Sunrise className={`size-5 shrink-0 ${v.opening ? "text-gray-400" : "text-amber-600 dark:text-amber-300"}`} />
            <p className="min-w-0 flex-1 text-sm text-gray-700 dark:text-gray-200">
              {v.opening ? <>{t("openingCash")} <span className="num font-semibold text-gray-900 dark:text-white">{formatPKR(v.opening.amount)}</span>{many && <span className="num text-gray-500"> · {formatDate(`${startDay}T12:00:00`)}</span>}</> : t("openingNotSet")}
            </p>
            {mayEditOpening && startDay <= today && (
              <Button variant={v.opening ? "outline" : "primary"} onClick={() => { setOpeningInput(v.opening ? String(v.opening.amount) : ""); setSheet("opening"); }}>
                <Sunrise className="size-4" />{v.opening ? t("changeOpening") : t("setOpening")}
              </Button>
            )}
          </div>
        );
      })()}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard loading={!v} index={0} icon={ArrowDownLeft} tone="green" label={t("cashIn")} value={formatPKR(v?.moneyIn ?? 0)} hint={t("customersN", { n: v?.customers ?? 0 })} />
        <KpiCard loading={!v} index={1} icon={Banknote} tone="slate" label={t("cash")} value={formatPKR(v?.cash ?? 0)} />
        <KpiCard loading={!v} index={2} icon={Smartphone} tone="violet" label={t("jazzcash")} value={formatPKR(v?.jazzcash ?? 0)} hint={v?.other ? `${t("otherMethods")} ${formatPKR(v.other)}` : undefined} />
        <KpiCard loading={!v} index={3} icon={ArrowUpRight} tone="orange" label={t("moneyOut")} value={formatPKR(v?.moneyOut ?? 0)} hint={`${t("expenses")} ${formatPKR(v?.expenseTotal ?? 0)}`} />
        <KpiCard loading={!v} index={4} icon={Users} tone="amber" label={t("payouts")} value={formatPKR((v?.advanceTotal ?? 0) + (v?.payoutTotal ?? 0))} hint={`${t("tips")} ${formatPKR(v?.tips ?? 0)}`} />
        <KpiCard loading={!v} index={5} icon={PiggyBank} tone="blue" label={many ? t("leftPeriod") : t("leftToday")} value={`${(v?.net ?? 0) < 0 ? "−" : ""}${formatPKR(Math.abs(v?.net ?? 0))}`} hint={v?.ownerTotal ? t("ownerTookHint", { a: formatPKR(v.ownerTotal) }) : undefined} />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-4 md:p-5 lg:col-span-3">
          <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("todayEntries")} <span className="num text-gray-400">({v?.entries.length ?? 0})</span></h2>
          {!v ? <Skeleton className="h-40 rounded-xl" /> : v.entries.length === 0 ? <p className="py-8 text-center text-sm text-gray-500">{t("noEntries")}</p> : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {v.entries.map((s) => {
                const c = customer(s.customerId), w = worker(saleWorkerId(s));
                const names = saleWorkerIds(s).map((id) => worker(id)?.name).filter(Boolean).join(" + ");
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5">
                    {w ? <Avatar name={w.name} color={w.color} size={36} /> : <span className="size-9" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900 dark:text-white">{c?.name ?? t("walkIn")}</p>
                      <p className="num truncate text-xs text-gray-500">{many ? `${formatDate(s.createdAt)} · ` : ""}{formatTime(s.createdAt)} · {names}{c?.phone ? ` · ${c.phone}` : ""}</p>
                    </div>
                    <div className="text-end">
                      <p className="num font-semibold text-gray-900 dark:text-white">{formatPKR(s.paid)}</p>
                      <p className="text-xs text-gray-500">{s.payments.map((p) => t(p.method)).join(" + ")}{s.tip ? ` · ${t("tips")} ${formatPKR(s.tip)}` : ""}</p>
                    </div>
                    {isToday(s.createdAt) && (
                      <button type="button" aria-label={t("edit")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5" onClick={() => setEditSale(s)}>
                        <Pencil className="size-4" />
                      </button>
                    )}
                    {isToday(s.createdAt) && (
                      <button type="button" aria-label={t("delete")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                        onClick={async () => { if (await confirmAsk({ title: t("askDeleteEntry"), body: `${c?.name ?? ""} · ${formatPKR(s.paid)}`, yes: t("yesDelete"), danger: true })) { voidSale(s.id); toast(t("deleted")); } }}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-4 md:p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("moneyOut")}</h2>
          {!v ? <Skeleton className="h-40 rounded-xl" /> : out.length === 0 ? <p className="py-8 text-center text-sm text-gray-500">{t("noData")}</p> : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {out.map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{x.label}</p>
                    {(x.note || many) && <p className="truncate text-xs text-gray-500">{many && <span className="num">{formatDate(x.at)}</span>}{many && x.note ? " · " : ""}{x.note}</p>}
                  </div>
                  <p className="num font-semibold text-rose-600 dark:text-rose-400">−{formatPKR(x.amount)}</p>
                  {isToday(x.at) && x.kind === "expense" && (
                    <button type="button" aria-label={t("edit")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5" onClick={() => setEditExpense(v?.expenses.find((e) => e.id === x.id))}>
                      <Pencil className="size-4" />
                    </button>
                  )}
                  {isToday(x.at) && x.kind !== "payout" && !("locked" in x && x.locked) && (
                    <button type="button" aria-label={t("delete")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      onClick={async () => { if (await confirmAsk({ title: t("askDeleteMoney"), body: `${x.label} · ${formatPKR(x.amount)}`, yes: t("yesDelete"), danger: true })) { if (x.kind === "expense") deleteExpense(x.id); else deleteAdvance(x.id); toast(t("deleted")); } }}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <BottomSheet open={sheet === "opening"} onOpenChange={(o) => setSheet(o ? "opening" : null)} title={t("setOpening")}>
        <div className="space-y-4">
          <Field label={`${t("openingCash")} (Rs)`} hint={t("openingHint")}>
            <Input value={openingInput} onChange={(e) => setOpeningInput(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" placeholder="0" className="num text-xl font-semibold" />
          </Field>
          <Button className="min-h-14 w-full" disabled={openingInput === ""} onClick={() => { setOpening(range?.from ?? day, Number(openingInput) || 0); toast.success(`${t("openingCash")} · ${formatPKR(Number(openingInput) || 0)}`); setSheet(null); }}>{t("save")}</Button>
        </div>
      </BottomSheet>
      {db && <EntryForm db={db} open={sheet === "entry"} onOpenChange={(o) => setSheet(o ? "entry" : null)} />}
      {db && editSale && <EntryForm key={editSale.id} db={db} sale={editSale} open onOpenChange={(o) => !o && setEditSale(undefined)} />}
      <ExpenseForm open={!!editExpense} expense={editExpense} onOpenChange={(o) => !o && setEditExpense(undefined)} />
      {db && mayAdvance && <MoneyTakenForm db={db} open={sheet === "money"} onOpenChange={(o) => setSheet(o ? "money" : null)} />}
      {isOwner && <OwnerTookForm open={sheet === "owner"} onOpenChange={(o) => setSheet(o ? "owner" : null)} />}
      {now && <ExpenseForm open={sheet === "expense"} onOpenChange={(o) => setSheet(o ? "expense" : null)} />}
    </div>
  );
}
