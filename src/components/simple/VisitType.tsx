"use client";
import { Repeat, UserPlus } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { VisitType } from "@/lib/types";

const OPTIONS = [{ v: "new" as const, Icon: UserPlus, label: "visitNew" as const }, { v: "repeat" as const, Icon: Repeat, label: "visitRepeat" as const }];

/**
 * New or Repeated customer. With earlier visits on record (`earlier` > 0) the records decide: it is Repeated and
 * cannot be switched to New. Otherwise the manager asks the customer and taps the answer.
 */
export function VisitPicker({ value, onChange, earlier }: { value: VisitType; onChange: (v: VisitType) => void; earlier: number }) {
  const t = useT();
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("visitQuestion")}</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("visitQuestion")}>
        {OPTIONS.map(({ v, Icon, label }) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} disabled={earlier > 0 && v === "new"} onClick={() => onChange(v)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition disabled:opacity-40 ${value === v ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
            <Icon className="size-5" />{t(label)}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-gray-500">{earlier > 0 ? t("visitCameBefore", { n: earlier }) : t("visitAskHint")}</p>
    </div>
  );
}

export function VisitBadge({ type }: { type: VisitType }) {
  const t = useT();
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${type === "new" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}>{t(type === "new" ? "visitNew" : "visitRepeat")}</span>;
}
