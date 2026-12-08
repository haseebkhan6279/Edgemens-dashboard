import type { ReactNode } from "react";

/** Friendly empty state with an inline illustration (scissors + comb). */
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <svg viewBox="0 0 160 120" className="mb-5 h-28 w-auto" aria-hidden>
        <ellipse cx="80" cy="108" rx="56" ry="7" className="fill-gray-200 dark:fill-gray-800" />
        <rect x="30" y="24" width="100" height="70" rx="16" className="fill-brand-50 dark:fill-brand-500/10" />
        <circle cx="62" cy="72" r="11" className="fill-none stroke-brand-500" strokeWidth="5" />
        <circle cx="98" cy="72" r="11" className="fill-none stroke-violet-500" strokeWidth="5" />
        <path d="M68 63 L104 30 M92 63 L56 30" className="stroke-gray-500 dark:stroke-gray-400" strokeWidth="5" strokeLinecap="round" />
        <circle cx="80" cy="47" r="3.5" className="fill-gray-700 dark:fill-gray-200" />
      </svg>
      <h3 className="font-semibold text-gray-900 dark:text-white">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
