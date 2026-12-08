"use client";
import { useT, type TKey } from "@/lib/i18n";

const TONES: Record<string, string> = {
  booked: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  in_progress: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  verified: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  partial: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300",
  no_show: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  udhaar: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export function StatusBadge({ status }: { status: TKey }) {
  const t = useT();
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[status] ?? TONES.cancelled}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{t(status)}
    </span>
  );
}
