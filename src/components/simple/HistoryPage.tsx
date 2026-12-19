"use client";
import { CalendarClock, CalendarDays, CalendarRange, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { DateInput, Input, Segmented } from "@/components/ui/Form";
import { useDb } from "@/lib/api";
import { matchesSearch } from "@/lib/customers";
import { formatDate, formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { periodBounds, periodSummary } from "@/lib/simple";
import { useNow } from "@/lib/useNow";
import { ymd } from "@/lib/workers";
import { EntryList } from "./EntryList";

/** Every customer entry for a day, week or month, newest first, with search, Edit and Delete. */
export function HistoryPage() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const today = now ? ymd(now) : "";
  const [picked, setDay] = useState<string>();
  const day = picked ?? today;
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [q, setQ] = useState("");
  const range = day ? periodBounds(day, period) : null;
  const v = useMemo(() => (db && range ? periodSummary(db, range.from, range.to) : null), [db, range?.from, range?.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const entries = useMemo(() => {
    if (!v || !db) return [];
    const term = q.trim();
    const list = term ? v.entries.filter((s) => {
      const c = db.customers.find((x) => x.id === s.customerId);
      return (c && matchesSearch(c, term)) || s.items.some((i) => db.workers.find((w) => w.id === i.workerId)?.name.toLowerCase().includes(term.toLowerCase()));
    }) : v.entries;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [v, db, q]);
  const total = entries.reduce((a, s) => a + s.paid, 0), tips = entries.reduce((a, s) => a + (s.tip ?? 0), 0);
  const rangeText = range ? (period === "day" ? formatDate(`${range.from}T12:00:00`) : `${formatDate(`${range.from}T12:00:00`)} – ${formatDate(`${range.to}T12:00:00`)}`) : "";

  return (
    <div className="space-y-4 md:space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 md:text-2xl dark:text-white">{t("history")}</h1>
          <p className="num mt-1 text-sm text-gray-500">{rangeText}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <Segmented label={t("period")} value={period} onChange={setPeriod} options={[
            { value: "day", label: t("dayView"), icon: CalendarClock },
            { value: "week", label: t("weekView"), icon: CalendarRange },
            { value: "month", label: t("monthOnly"), icon: CalendarDays },
          ]} />
          <div className="w-full sm:w-44">
            <DateInput display={day ? formatDate(`${day}T12:00:00`) : ""} value={day} max={today} onChange={(e) => setDay(e.target.value || undefined)} aria-label={t("date")} />
          </div>
        </div>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("historySearch")} className="ps-9" />
      </div>

      <Card className="p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-gray-900 dark:text-white">{t("todayEntries")} <span className="num text-gray-400">({entries.length})</span></h2>
          <p className="num text-sm text-gray-500">{t("lg_total")} <span className="font-semibold text-gray-900 dark:text-white">{formatPKR(total)}</span>{tips ? ` · ${t("tips")} ${formatPKR(tips)}` : ""}</p>
        </div>
        {!v || !db ? <Skeleton className="h-40 rounded-xl" /> : <EntryList db={db} entries={entries} showDate={period !== "day"} />}
      </Card>
    </div>
  );
}
