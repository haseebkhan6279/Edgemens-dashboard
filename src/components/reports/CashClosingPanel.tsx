"use client";
import { AlertTriangle, CheckCircle2, Lock, MessageCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button, Field, Input } from "@/components/ui/Form";
import { uid, useMutations } from "@/lib/api";
import { NOTES, todaySummary } from "@/lib/cash";
import { SHOP } from "@/lib/shop";
import { formatDate, formatPKR, waLink } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Db } from "@/lib/types";
import { ymd } from "@/lib/workers";

function Line({ l, v, sign }: { l: string; v: number; sign: "+" | "−" }) {
  return (
    <div className="flex justify-between py-1.5 text-sm"><dt className="text-gray-600 dark:text-gray-300">{l}</dt><dd className={`num font-medium ${sign === "−" && v ? "text-rose-600" : ""}`}>{sign} {formatPKR(v)}</dd></div>
  );
}

export function CashClosingPanel({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { saveClosing } = useMutations();
  const today = ymd(now);
  const existing = db.cashClosings.find((c) => c.date === today);
  const sum = useMemo(() => todaySummary(db, now), [db, now]);
  const [opening, setOpening] = useState(sum.opening);
  const [notes, setNotes] = useState<Record<number, number>>({});
  const [coins, setCoins] = useState(0);
  const [note, setNote] = useState("");

  const flow = sum.flow;
  const expected = opening + flow.net;
  const counted = NOTES.reduce((a, n) => a + n * (notes[n] ?? 0), 0) + coins;
  const diff = counted - expected;
  const touched = counted > 0;
  const status = !touched ? null : diff === 0 ? "balanced" : diff < 0 ? "short" : "over";

  /** Plain-text day summary for the owner's WhatsApp. */
  const dayReport = () => [
    `*${SHOP.name} – Day close ${formatDate(now)}*`,
    `Sales: ${formatPKR(sum.sales)} (${sum.customers} customers)`,
    ...Object.entries(sum.byMethod).filter(([, v]) => v > 0).map(([m, v]) => `  ${t(m as "cash")}: ${formatPKR(v)}`),
    sum.udhaarGiven ? `Udhaar given: ${formatPKR(sum.udhaarGiven)}` : "",
    `Expenses: ${formatPKR(sum.expenses)}`,
    `Opening cash: ${formatPKR(opening)}`,
    `Expected cash: ${formatPKR(expected)}`,
    `Counted cash: ${formatPKR(counted)}`,
    diff ? `${diff < 0 ? "Short" : "Over"}: ${formatPKR(Math.abs(diff))}${note ? ` – ${note}` : ""}` : "Balanced ✓",
  ].filter(Boolean).join("\n");

  const close = (share = false) => {
    if (share) window.open(waLink(SHOP.phone, dayReport()), "_blank", "noopener");
    saveClosing({ id: existing?.id ?? uid("cc"), date: today, opening, expected, counted, note: note || undefined, closedAt: new Date().toISOString() });
    toast.success(`${t("closedOn")} · ${formatDate(now)} · ${t("difference")} ${formatPKR(diff)}`);
  };


  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("expectedCash")} · <span className="num">{formatDate(now)}</span></h2>
        <Field label={`${t("openingCash")} (Rs)`}><Input type="number" inputMode="numeric" value={opening} onChange={(e) => setOpening(Math.max(0, +e.target.value))} className="num" /></Field>
        <dl className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
          <Line l={t("cashSales")} v={flow.sales} sign="+" />
          <Line l={t("cashRecoveries")} v={flow.recoveries} sign="+" />
          <Line l={t("cashExpenses")} v={flow.expenses} sign="−" />
          <Line l={t("cashPayouts")} v={flow.payouts + flow.advances} sign="−" />
          <div className="flex justify-between pt-3 text-base font-bold"><dt>{t("expectedCash")}</dt><dd className="num">{formatPKR(expected)}</dd></div>
        </dl>
        {existing && <p className="mt-3 flex items-center gap-2 rounded-xl bg-gray-50 p-3 text-xs text-gray-500 dark:bg-gray-800/60"><Lock className="size-4" />{t("closedOn")}: {formatPKR(existing.counted)} ({t("difference")} {formatPKR(existing.counted - existing.expected)})</p>}
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("denominations")}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {NOTES.map((n) => (
            <label key={n} className="rounded-xl border border-gray-200 p-2 dark:border-gray-700">
              <span className="num block text-xs font-semibold text-gray-500">Rs {n.toLocaleString("en-PK")} ×</span>
              <input type="number" inputMode="numeric" min={0} value={notes[n] || ""} onChange={(e) => setNotes({ ...notes, [n]: Math.max(0, Math.round(+e.target.value)) })}
                className="num mt-1 w-full bg-transparent text-lg font-semibold outline-none" placeholder="0" aria-label={`Rs ${n} notes`} />
            </label>
          ))}
          <label className="rounded-xl border border-gray-200 p-2 dark:border-gray-700">
            <span className="block text-xs font-semibold text-gray-500">Coins (Rs)</span>
            <input type="number" inputMode="numeric" min={0} value={coins || ""} onChange={(e) => setCoins(Math.max(0, +e.target.value))} className="num mt-1 w-full bg-transparent text-lg font-semibold outline-none" placeholder="0" aria-label="Coins" />
          </label>
        </div>
        <div className="num mt-4 space-y-1 rounded-2xl bg-gray-50 p-4 dark:bg-gray-800/60">
          <div className="flex justify-between text-sm"><span>{t("countedCash")}</span><span className="text-lg font-bold">{formatPKR(counted)}</span></div>
          <div className="flex justify-between text-sm"><span>{t("expectedCash")}</span><span>{formatPKR(expected)}</span></div>
        </div>
        {status && (
          <div role="status" className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${status === "balanced" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" : status === "short" ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" : "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"}`}>
            {status === "balanced" ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
            <span>{t(status)}{status !== "balanced" && <span className="num"> · {formatPKR(Math.abs(diff))}</span>}</span>
          </div>
        )}
        <div className="mt-3"><Field label={t("note")}><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={diff < 0 ? "Reason for shortage" : ""} /></Field></div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" className="min-h-12" disabled={!touched} onClick={() => close()}><Lock className="size-4" />{t("closeDay")}</Button>
          <Button className="min-h-12" disabled={!touched} onClick={() => close(true)}><MessageCircle className="size-4" />{t("closeAndSend")}</Button>
        </div>
      </Card>
    </div>
  );
}
