"use client";
import { useMainAction } from "@/store/mainAction";
import { CalendarClock, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { useMemo, useState } from "react";
import { ymd } from "@/lib/workers";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Card, Skeleton } from "@/components/ui/Card";
import { Chart, useChartTheme } from "@/components/ui/Chart";
import { ChartCard } from "@/components/ui/ChartCard";
import { DataTable, type Col } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip, Field, Input, Select } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatDate, formatPKR, formatPKRShort } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Db, Expense, ExpenseCategory, RecurringExpense } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { ExpenseForm } from "./ExpenseForm";
import { usePerms } from "@/lib/useCurrentUser";
import { CAT_ICON, EXPENSE_CATEGORIES } from "./meta";

const inMonth = (iso: string, m: Date) => { const d = new Date(iso); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); };
const isPosted = (db: Db, r: RecurringExpense, m: Date) => db.expenses.some((e) => e.recurring && e.category === r.category && inMonth(e.date, m));

export function ExpensesPage() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const { saveExpense } = useMutations();
  const [offset, setOffset] = useState(0);
  const [cat, setCat] = useState<ExpenseCategory | "all">("all");
  const [trendBy, setTrendBy] = useState<"day" | "month">("day");
  const [pickedDay, setPickedDay] = useState<number>();
  const [listBy, setListBy] = useState<"day" | "month">("day");
  const [editing, setEditing] = useState<Expense>();
  const { boss: mayEdit, mayChange } = usePerms();
  const [formOpen, setFormOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const { base, colors, dark } = useChartTheme();

  const v = useMemo(() => {
    if (!db || !now) return null;
    const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const prev = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const list = db.expenses.filter((e) => inMonth(e.date, month)).sort((a, b) => b.date.localeCompare(a.date));
    const total = list.reduce((a, e) => a + e.amount, 0);
    // Current month is compared with the same days of last month (1–8 Dec vs 1–8 Nov), not the whole of last month.
    const cutoff = offset === 0 ? now.getDate() : 31;
    const prevTotal = db.expenses.filter((e) => inMonth(e.date, prev) && new Date(e.date).getDate() <= cutoff).reduce((a, e) => a + e.amount, 0);
    const byCat = EXPENSE_CATEGORIES.map((c) => ({ c, v: list.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const trend = Array.from({ length: 12 }, (_, i) => { const m = new Date(month.getFullYear(), month.getMonth() - 11 + i, 1); return { label: m.toLocaleDateString("en-GB", { month: "short" }), v: db.expenses.filter((e) => inMonth(e.date, m)).reduce((a, e) => a + e.amount, 0) }; });
    // Spending on each day of the chosen month (up to today for this month).
    const lastDay = offset === 0 ? now.getDate() : new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const daily = Array.from({ length: lastDay }, (_, i) => ({ label: String(i + 1), v: list.filter((e) => new Date(e.date).getDate() === i + 1).reduce((a, e) => a + e.amount, 0) }));
    const todayTotal = offset === 0 ? daily[now.getDate() - 1]?.v ?? 0 : 0;
    const due = offset === 0 ? db.recurring.filter((r) => r.active && !isPosted(db, r, month)) : [];
    return { month, list, total, prevTotal, byCat, trend, daily, todayTotal, due };
  }, [db, now, offset]);

  const columns = useMemo<Col<Expense>[]>(() => [
    { accessorKey: "date", header: t("date"), cell: ({ getValue }) => <span className="num">{formatDate(getValue() as string)}</span> },
    { accessorKey: "category", header: t("category"), cell: ({ row: { original: e } }) => { const I = CAT_ICON[e.category]; return <span className="inline-flex items-center gap-2"><I className="size-4 text-gray-400" />{t(e.category as TKey)}{e.recurring && <Repeat className="size-3.5 text-brand-500" aria-label={t("isRecurring")} />}</span>; } },
    { id: "note", accessorFn: (e) => e.note ?? "", header: t("note") },
    { accessorKey: "method", header: t("method"), cell: ({ getValue }) => t(getValue() as TKey) },
    { accessorKey: "amount", header: t("amount"), cell: ({ getValue }) => <span className="num font-semibold text-gray-900 dark:text-white">{formatPKR(getValue() as number)}</span> },
  ], [t]);

  useMainAction(t("addExpense"), Plus, () => { setEditing(undefined); setFormOpen(true); });
  if (!db || !v) return <div className="space-y-4"><Skeleton className="h-28 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div>;
  const shown = v.list.filter((e) => (cat === "all" || e.category === cat) && (!pickedDay || new Date(e.date).getDate() === pickedDay));
  // Daily list: spending grouped under each date, newest first, with that day's total.
  const days = shown.reduce<{ key: string; items: Expense[]; total: number }[]>((acc, e) => {
    const key = ymd(new Date(e.date)); let g = acc.find((x) => x.key === key);
    if (!g) { g = { key, items: [], total: 0 }; acc.push(g); }
    g.items.push(e); g.total += e.amount; return acc;
  }, []);
  const bars = trendBy === "day" ? v.daily : v.trend;
  const change = v.prevTotal ? Math.round(((v.total - v.prevTotal) / v.prevTotal) * 100) : 0;
  const post = (r: RecurringExpense) => {
    const day = Math.min(r.dayOfMonth, now!.getDate());
    saveExpense({ id: uid("e"), category: r.category, amount: r.amount, date: new Date(v.month.getFullYear(), v.month.getMonth(), day, 12).toISOString(), method: r.category === "rent" ? "bank" : "cash", note: r.note, recurring: true });
    toast.success(`${t("posted")} · ${t(r.category as TKey)} · ${formatPKR(r.amount)}`);
  };
  // Subhan may change any saved expense; the manager only today's; once a day has passed it is locked for others.
  const open = (e?: Expense) => { if (e && !mayChange(e.date)) return; setEditing(e); setFormOpen(true); };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader title={t("expenses")} actions={<>
        {mayEdit && <Button variant="outline" onClick={() => setRecOpen(true)}><Repeat className="size-4" />{t("recurringExpenses")}</Button>}
        <span className="hidden lg:block"><Button onClick={() => open()}><Plus className="size-5" />{t("addExpense")}</Button></span>
      </>} />

      <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous month" onClick={() => { setOffset(offset - 1); setPickedDay(undefined); }} className="grid size-11 place-items-center rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"><ChevronLeft className="size-4 rtl:rotate-180" /></button>
        <p className="min-w-40 flex-1 text-center font-semibold sm:flex-none text-gray-900 dark:text-white">{v.month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
        <button type="button" aria-label="Next month" disabled={offset >= 0} onClick={() => { setOffset(offset + 1); setPickedDay(undefined); }} className="grid size-11 place-items-center rounded-xl border border-gray-200 bg-white disabled:opacity-40 dark:border-gray-800 dark:bg-gray-900"><ChevronRight className="size-4 rtl:rotate-180" /></button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-[13px] font-medium text-gray-500">{t("total")}</p>
          <p className="num mt-1 text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">{formatPKR(v.total)}</p>
          {v.prevTotal > 0 && <p className={`num mt-1 text-xs font-medium ${change > 0 ? "text-rose-600" : "text-emerald-600"}`}>{t(offset === 0 ? "vsPrevSameDays" : "vsPrev", { p: `${change > 0 ? "+" : ""}${change}`, n: now?.getDate() ?? 0 })}</p>}
          {offset === 0 && <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-500 dark:border-gray-800">{t("spentToday")} <span className="num font-semibold text-gray-900 dark:text-white">{formatPKR(v.todayTotal)}</span></p>}
        </Card>
        <Card className="p-5 md:col-span-2">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white"><CalendarClock className="size-4 text-amber-500" />{t("dueThisMonth")}</p>
          {v.due.length === 0 ? <p className="text-sm text-gray-500">✓ {t("noData")}</p> : (
            <ul className="flex flex-wrap gap-2">
              {v.due.map((r) => { const I = CAT_ICON[r.category]; return (
                <li key={r.id} className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 py-1 ps-3 pe-1 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <I className="size-4 text-amber-600" /><span>{t(r.category as TKey)}</span><span className="num font-semibold">{formatPKR(r.amount)}</span><span className="num text-xs text-gray-500">· {r.dayOfMonth}</span>
                  <Button className="px-3 text-sm" onClick={() => post(r)}>{t("postNow")}</Button>
                </li>
              ); })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        <ChartCard title={t("byCategory")} subtitle={formatPKR(v.total)}>
          {v.byCat.length === 0 ? <EmptyState title={t("noData")} /> : (
            <ul className="space-y-3">
              {v.byCat.map((x) => { const I = CAT_ICON[x.c]; const pct = (x.v / v.total) * 100; return (
                <li key={x.c}>
                  <button type="button" onClick={() => setCat(cat === x.c ? "all" : x.c)} className="w-full text-start" aria-pressed={cat === x.c}>
                    <div className="flex items-center gap-2 text-sm"><I className="size-4 text-gray-400" /><span className="flex-1 text-gray-700 dark:text-gray-300">{t(x.c as TKey)}</span><span className="num font-semibold text-gray-900 dark:text-white">{formatPKR(x.v)}</span><span className="num w-10 text-end text-xs text-gray-500">{pct.toFixed(0)}%</span></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: cat === x.c || cat === "all" ? colors[1] : dark ? "#475467" : "#d0d5dd" }} /></div>
                  </button>
                </li>
              ); })}
            </ul>
          )}
        </ChartCard>
        <ChartCard className="xl:col-span-2" title={trendBy === "day" ? t("spendDaily") : t("monthlyTrend")} subtitle={trendBy === "day" ? (pickedDay ? `${pickedDay} ${v.month.toLocaleDateString("en-GB", { month: "short" })} · ${formatPKR(v.daily[pickedDay - 1]?.v ?? 0)}` : t("tapDaySpend")) : t("last12")}
          action={<div className="flex gap-1">
            <Chip active={trendBy === "day"} onClick={() => setTrendBy("day")}>{t("lg_daily")}</Chip>
            <Chip active={trendBy === "month"} onClick={() => { setTrendBy("month"); setPickedDay(undefined); }}>{t("lg_monthly")}</Chip>
          </div>}>
          <Chart key={trendBy + v.month.getMonth()} type="bar" height={300} series={[{ name: t("expenses"), data: bars.map((x) => x.v) }]}
            options={{
              ...base, chart: { ...base.chart, animations: { enabled: false }, events: { dataPointSelection: (_e, _c, o) => { const i = o?.dataPointIndex ?? -1; if (trendBy === "day" && i >= 0) setPickedDay((d) => (d === i + 1 ? undefined : i + 1)); } } },
              colors: bars.map((_, i) => ((trendBy === "day" ? pickedDay ? i === pickedDay - 1 : i === bars.length - 1 : i === 11) ? colors[1] : dark ? "#6b3a24" : "#fbd0b9")),
              plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: "end", columnWidth: "55%", distributed: true } },
              legend: { show: false },
              xaxis: { ...base.xaxis, categories: bars.map((x) => x.label) },
              yaxis: { ...base.yaxis, labels: { formatter: formatPKRShort } },
              tooltip: { ...base.tooltip, y: { formatter: (n: number) => formatPKR(n) } },
            }} />
        </ChartCard>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex shrink-0 gap-1 rounded-full border border-gray-200 p-1 dark:border-gray-800">
          <Chip active={listBy === "day"} onClick={() => setListBy("day")}>{t("lg_daily")}</Chip>
          <Chip active={listBy === "month"} onClick={() => setListBy("month")}>{t("lg_monthly")}</Chip>
        </div>
      <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto">
        <Chip active={cat === "all"} onClick={() => setCat("all")}>{t("allCategories")}</Chip>
        {EXPENSE_CATEGORIES.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(c as TKey)}</Chip>)}
      </div>
      </div>
      {shown.length === 0 ? <Card><EmptyState title={t("noData")} action={<Button onClick={() => open()}><Plus className="size-4" />{t("addExpense")}</Button>} /></Card> : listBy === "day" ? (
        <div className="space-y-3">
          {days.map((g) => (
            <Card key={g.key} className="px-4 py-3 md:px-5">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2 dark:border-gray-800">
                <p className="num font-semibold text-gray-900 dark:text-white">{formatDate(`${g.key}T12:00:00`)}</p>
                <p className="num text-sm text-gray-500">{t("lg_total")} <span className="font-semibold text-rose-600 dark:text-rose-400">{formatPKR(g.total)}</span></p>
              </div>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {g.items.map((e) => { const I = CAT_ICON[e.category]; return (
                <li key={e.id}><button type="button" onClick={() => open(e)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-start">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10"><I className="size-5" /></span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-white">{t(e.category as TKey)}{e.recurring && <Repeat className="size-3.5 text-brand-500" />}</span><span className="block truncate text-xs text-gray-500">{t(e.method)}{e.note ? ` · ${e.note}` : ""}</span></span>
                  <span className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(e.amount)}</span>
                </button></li>
              ); })}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <>
          <ul className="space-y-2 lg:hidden">
            {shown.map((e) => { const I = CAT_ICON[e.category]; return (
              <li key={e.id}><button type="button" onClick={() => open(e)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 text-start shadow-soft dark:border-gray-800 dark:bg-gray-900">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10"><I className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-white">{t(e.category as TKey)}{e.recurring && <Repeat className="size-3.5 text-brand-500" />}</span><span className="num block truncate text-xs text-gray-500">{formatDate(e.date)} · {t(e.method)}{e.note ? ` · ${e.note}` : ""}</span></span>
                <span className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(e.amount)}</span>
              </button></li>
            ); })}
          </ul>
          <Card className="hidden lg:block"><DataTable data={shown} columns={columns} onRowClick={open} /></Card>
        </>
      )}

      <ExpenseForm open={formOpen} onOpenChange={setFormOpen} expense={editing} />
      <RecurringSheet open={recOpen} onOpenChange={setRecOpen} db={db} />
    </div>
  );
}

function RecurringSheet({ open, onOpenChange, db }: { open: boolean; onOpenChange: (o: boolean) => void; db: Db }) {
  const t = useT();
  const { saveRecurring } = useMutations();
  const [draft, setDraft] = useState<RecurringExpense>({ id: "", category: "other", amount: 0, dayOfMonth: 1, note: "", active: true });
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("recurringExpenses")}>
      <ul className="space-y-2">
        {db.recurring.map((r) => { const I = CAT_ICON[r.category]; return (
          <li key={r.id} className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
            <I className="size-5 text-gray-400" />
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{t(r.category as TKey)}{r.note ? ` · ${r.note}` : ""}</p><p className="num text-xs text-gray-500">{t("everyMonth", { d: r.dayOfMonth })}</p></div>
            <Input type="number" aria-label={t("amount")} value={r.amount} onChange={(e) => saveRecurring({ ...r, amount: Math.max(0, +e.target.value) })} className="num w-28 text-end" />
            <input type="checkbox" aria-label={t("active")} checked={r.active} onChange={(e) => saveRecurring({ ...r, active: e.target.checked })} className="size-5 accent-brand-500" />
          </li>
        ); })}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-gray-800/60">
        <Field label={t("category")}><Select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ExpenseCategory })}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(c as TKey)}</option>)}</Select></Field>
        <Field label={`${t("amount")} (Rs)`}><Input type="number" value={draft.amount || ""} onChange={(e) => setDraft({ ...draft, amount: Math.max(0, +e.target.value) })} /></Field>
        <Field label={t("dayOfMonth")}><Input type="number" min={1} max={28} value={draft.dayOfMonth} onChange={(e) => setDraft({ ...draft, dayOfMonth: Math.min(28, Math.max(1, +e.target.value)) })} /></Field>
        <Field label={t("note")}><Input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field>
        <Button className="col-span-2" disabled={!draft.amount} onClick={() => { saveRecurring({ ...draft, id: uid("re"), note: draft.note || undefined }); setDraft({ ...draft, amount: 0, note: "" }); toast.success(t("saved")); }}><Plus className="size-4" />{t("recurringExpenses")}</Button>
      </div>
    </BottomSheet>
  );
}
