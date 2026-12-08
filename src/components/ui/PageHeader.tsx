import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    // Same premium header card on every page: faint grid, soft glow, title, hint and actions.
    <header className="hero-grid flex flex-wrap items-end justify-between gap-3 rounded-3xl border border-gray-200/80 bg-white px-5 py-5 shadow-soft md:px-7 md:py-6 dark:border-gray-800 dark:bg-gray-900">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-gray-900 md:text-2xl dark:text-white">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Avatar({ name, color, size = 44 }: { name: string; color?: string; size?: number }) {
  const ini = name.replace(/[^\p{L} ]/gu, "").split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.34, background: color ?? "#344054" }} aria-hidden>
      {ini}
    </span>
  );
}
