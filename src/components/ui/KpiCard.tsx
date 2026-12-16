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

/** variant: "tint" = soft brand wash for a key number; "solid" = deep brand card for the single most important number. */
const VARIANTS = {
  plain: { card: "border-gray-200/80 bg-white dark:border-white/[0.06] dark:bg-gray-900", label: "text-gray-500 dark:text-gray-400", value: "text-gray-900 dark:text-white", hint: "text-gray-500 dark:text-gray-400", chip: "" },
  tint: { card: "border-brand-100 bg-brand-25 dark:border-brand-500/20 dark:bg-brand-500/[0.07]", label: "text-brand-800 dark:text-brand-200", value: "text-gray-900 dark:text-white", hint: "text-brand-700/80 dark:text-brand-200/70", chip: "" },
  solid: { card: "border-brand-700 bg-brand-700 shadow-[0_12px_32px_-12px_rgb(13_148_136/0.55)] dark:border-brand-500/30 dark:bg-brand-800", label: "text-brand-100", value: "text-white", hint: "text-brand-100/80", chip: "bg-white/15 text-white ring-white/20" },
} as const;

export function KpiCard({ label, value, hint, icon: Icon, tone = "blue", loading, index = 0, variant = "plain" }: {
  label: string; value: string; hint?: string; icon: LucideIcon; tone?: KpiTone; loading?: boolean; index?: number; variant?: keyof typeof VARIANTS;
}) {
  const v = VARIANTS[variant];
  if (loading) return <Skeleton className="h-[112px] w-full rounded-2xl sm:h-[132px]" />;
  const negative = /^[-−]/.test(value);
  return (
    <article
      style={{ animationDelay: `${index * 40}ms` }}
      className={`animate-rise group relative flex min-h-[112px] flex-col rounded-2xl border p-4 sm:min-h-[132px] sm:p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-shadow hover:shadow-[0_4px_16px_-4px_rgba(28,25,23,0.1)] ${v.card}`}
    >
      <div className="flex items-center gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${v.chip || TONES[tone]}`}><Icon className="size-[18px]" strokeWidth={1.75} /></span>
        <p className={`truncate text-[13px] font-medium ${v.label}`}>{label}</p>
      </div>
      <p className={`num mt-3 text-xl leading-tight sm:mt-4 sm:text-[26px] font-semibold tracking-tight ${negative ? (variant === "solid" ? "text-rose-200" : "text-rose-600 dark:text-rose-400") : v.value}`}>{value}</p>
      {hint && <p className={`mt-0.5 truncate text-xs ${v.hint}`}>{hint}</p>}
    </article>
  );
}
