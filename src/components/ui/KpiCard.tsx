"use client";
import type { LucideIcon } from "lucide-react";
import { Skeleton } from "./Card";

/** Tone tints only the small icon chip; the card itself stays a calm neutral surface. */
const TONES = {
  blue: "bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/20",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20",
  orange: "bg-orange-50 text-orange-600 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/20",
  violet: "bg-violet-50 text-violet-600 ring-violet-100 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/20",
  slate: "bg-gray-100 text-gray-700 ring-gray-200 dark:bg-white/5 dark:text-gray-300 dark:ring-white/10",
  amber: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20",
  cyan: "bg-cyan-50 text-cyan-600 ring-cyan-100 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/20",
} as const;
export type KpiTone = keyof typeof TONES;

export function KpiCard({ label, value, hint, icon: Icon, tone = "blue", loading, index = 0 }: {
  label: string; value: string; hint?: string; icon: LucideIcon; tone?: KpiTone; loading?: boolean; index?: number;
}) {
  if (loading) return <Skeleton className="h-[112px] w-full rounded-2xl sm:h-[132px]" />;
  const negative = /^[-−]/.test(value);
  return (
    <article
      style={{ animationDelay: `${index * 40}ms` }}
      className="animate-rise group relative flex min-h-[112px] flex-col rounded-2xl border border-gray-200/80 bg-white p-4 sm:min-h-[132px] sm:p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_4px_16px_-4px_rgba(16,24,40,0.08)] dark:border-white/[0.06] dark:bg-gray-900"
    >
      <div className="flex items-center gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${TONES[tone]}`}><Icon className="size-[18px]" strokeWidth={1.75} /></span>
        <p className="truncate text-[13px] font-medium text-gray-500 dark:text-gray-400">{label}</p>
      </div>
      <p className={`num mt-3 text-xl leading-tight sm:mt-4 sm:text-[26px] font-semibold tracking-tight ${negative ? "text-rose-600 dark:text-rose-400" : "text-gray-900 dark:text-white"}`}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </article>
  );
}
