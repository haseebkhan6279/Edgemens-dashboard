"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { confirmAsk } from "@/components/ui/Confirm";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Field, Input, Select } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { uid, useMutations } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import type { Db, LeaveType } from "@/lib/types";
import { ymd } from "@/lib/workers";

export function AdvancesLeaves({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { addAdvance, addLeave, deleteLeave } = useMutations();
  const [sheet, setSheet] = useState<null | "advance" | "leave">(null);
  const active = db.workers.filter((w) => w.active);
  const [adv, setAdv] = useState({ workerId: active[0]?.id ?? "", amount: 0, date: ymd(now), note: "" });
  const [lv, setLv] = useState({ workerId: active[0]?.id ?? "", from: ymd(now), to: ymd(now), type: "casual" as LeaveType, reason: "" });
  const w = (id: string) => db.workers.find((x) => x.id === id)!;

  const advances = [...db.advances].sort((a, b) => b.date.localeCompare(a.date));
  const leaves = [...db.leaves].sort((a, b) => b.from.localeCompare(a.from));
  const outstanding = advances.filter((a) => !a.payoutId).reduce((s, a) => s + a.amount, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div><h2 className="font-semibold text-gray-900 dark:text-white">{t("advances")}</h2><p className="num text-xs text-gray-500">{t("outstanding")}: <span className="font-semibold text-rose-600">{formatPKR(outstanding)}</span></p></div>
          <Button onClick={() => setSheet("advance")}><Plus className="size-4" />{t("addAdvance")}</Button>
        </div>
        {advances.length === 0 ? <EmptyState title={t("noData")} /> : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {advances.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <Avatar name={w(a.workerId).name} color={w(a.workerId).color} size={36} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-gray-900 dark:text-white">{w(a.workerId).name}</p><p className="num truncate text-xs text-gray-500">{formatDate(a.date)}{a.note ? ` · ${a.note}` : ""}</p></div>
                <div className="text-end"><p className="num text-sm font-semibold">{formatPKR(a.amount)}</p><p className={`text-[11px] font-medium ${a.payoutId ? "text-emerald-600" : "text-amber-600"}`}>{a.payoutId ? t("deducted") : t("outstanding")}</p></div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900 dark:text-white">{t("leaveDays")}</h2>
          <Button onClick={() => setSheet("leave")}><Plus className="size-4" />{t("addLeave")}</Button>
        </div>
        {leaves.length === 0 ? <EmptyState title={t("noData")} /> : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {leaves.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-3">
                <Avatar name={w(l.workerId).name} color={w(l.workerId).color} size={36} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-gray-900 dark:text-white">{w(l.workerId).name} · <span className="text-gray-500">{t(l.type as TKey)}</span></p><p className="num truncate text-xs text-gray-500">{formatDate(l.from)}{l.to !== l.from ? ` – ${formatDate(l.to)}` : ""}{l.reason ? ` · ${l.reason}` : ""}</p></div>
                <button type="button" aria-label={t("delete")} onClick={async () => { if (!(await confirmAsk({ title: t("askDeleteLeave"), yes: t("yesDelete") }))) return; deleteLeave(l.id); toast(t("deleted"), { action: { label: t("undo"), onClick: () => addLeave(l) } }); }} className="flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-gray-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Trash2 className="size-5" />{t("delete")}</button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <BottomSheet open={sheet === "advance"} onOpenChange={(o) => setSheet(o ? "advance" : null)} title={t("addAdvance")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("worker")}><Select value={adv.workerId} onChange={(e) => setAdv({ ...adv, workerId: e.target.value })}>{active.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          <Field label={`${t("amount")} (Rs)`}><Input type="number" inputMode="numeric" value={adv.amount || ""} onChange={(e) => setAdv({ ...adv, amount: Math.max(0, Math.round(+e.target.value)) })} /></Field>
          <Field label={t("date")}><Input type="date" value={adv.date} onChange={(e) => setAdv({ ...adv, date: e.target.value })} /></Field>
          <Field label={t("note")}><Input value={adv.note} onChange={(e) => setAdv({ ...adv, note: e.target.value })} /></Field>
          <Button className="sm:col-span-2" disabled={!adv.amount || !adv.workerId} onClick={() => { addAdvance({ id: uid("ad"), ...adv, note: adv.note || undefined }); toast.success(`${t("addAdvance")} · ${formatPKR(adv.amount)}`); setSheet(null); setAdv({ ...adv, amount: 0, note: "" }); }}>{t("save")}</Button>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "leave"} onOpenChange={(o) => setSheet(o ? "leave" : null)} title={t("addLeave")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("worker")}><Select value={lv.workerId} onChange={(e) => setLv({ ...lv, workerId: e.target.value })}>{active.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          <Field label={t("type")}><Select value={lv.type} onChange={(e) => setLv({ ...lv, type: e.target.value as LeaveType })}>{(["casual", "sick", "unpaid"] as const).map((x) => <option key={x} value={x}>{t(x)}</option>)}</Select></Field>
          <Field label={t("from")}><Input type="date" value={lv.from} onChange={(e) => setLv({ ...lv, from: e.target.value, to: e.target.value > lv.to ? e.target.value : lv.to })} /></Field>
          <Field label={t("to")}><Input type="date" value={lv.to} min={lv.from} onChange={(e) => setLv({ ...lv, to: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label={t("reason")}><Input value={lv.reason} onChange={(e) => setLv({ ...lv, reason: e.target.value })} /></Field></div>
          <Button className="sm:col-span-2" disabled={!lv.workerId || lv.to < lv.from} onClick={() => { addLeave({ id: uid("lv"), ...lv, reason: lv.reason || undefined }); toast.success(t("saved")); setSheet(null); }}>{t("save")}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}
