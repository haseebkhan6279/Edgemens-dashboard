"use client";
import { CalendarDays, Loader2, Check, ChevronRight, MoreHorizontal, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";
import { BottomSheet } from "./BottomSheet";
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const control = "w-full min-h-11 rounded-xl border border-gray-200 bg-white px-3.5 text-base md:text-sm text-gray-900 placeholder:text-gray-400 transition focus:border-brand-300 focus:ring-4 focus:ring-brand-500/10 focus:outline-none aria-[invalid=true]:border-rose-400 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

export function Field({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-rose-600">{error}</span> : hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={`${control} ${className}`} {...p} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = "", ...p }, ref) {
  return <select ref={ref} className={`${control} ${className}`} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = "", ...p }, ref) {
  return <textarea ref={ref} rows={3} className={`${control} py-2.5 ${className}`} {...p} />;
});

/** `loading` shows a spinner and blocks taps, so nobody presses Save twice. */
export function Button({ variant = "primary", className = "", loading, children, disabled, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" | "danger"; loading?: boolean }) {
  const v = {
    primary: "bg-brand-500 text-white hover:bg-brand-600 shadow-sm",
    ghost: "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5",
    outline: "border border-gray-200 bg-white text-gray-700 shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:bg-gray-50 dark:bg-transparent dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5",
    danger: "bg-rose-500 text-white hover:bg-rose-600",
  }[variant];
  return <button type="button" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[.98] disabled:opacity-50 ${v} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...p}>{loading && <Loader2 className="size-5 animate-spin" aria-hidden />}{children}</button>;
}

/**
 * Pill-style single choice (tabs, view switches). To keep screens simple, only the first `max - 1` options are
 * shown; the rest open from a "More" button in a big, easy list. If an extra option is selected it takes the
 * last visible slot, so the current choice is always on screen.
 */
export function Segmented<T extends string>({ value, onChange, options, label, max = 3 }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[]; label: string; max?: number }) {
  const t = useT();
  const [more, setMore] = useState(false);
  const overflow = options.length > max;
  const head = overflow ? options.slice(0, max - 1) : options;
  const rest = overflow ? options.slice(max - 1) : [];
  const picked = rest.find((o) => o.value === value);
  const tab = (o: { value: T; label: string; icon?: LucideIcon }) => (
    <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
      className={`flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2.5 py-1 text-sm font-medium transition sm:flex-none sm:px-4 ${value === o.value ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"}`}>
      {o.icon && <o.icon className="size-5 shrink-0" />}<span className="text-center leading-tight whitespace-normal">{o.label}</span>
    </button>
  );
  return (
    <>
      <div role="tablist" aria-label={label} className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
        {head.map(tab)}
        {picked && tab(picked)}
        {overflow && (
          <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog"
            className="flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
            <MoreHorizontal className="size-5" />{t("moreOptions")}
          </button>
        )}
      </div>
      {overflow && (
        <BottomSheet open={more} onOpenChange={setMore} title={label}>
          <div className="grid gap-2">
            {options.map((o) => (
              <button key={o.value} type="button" onClick={() => { onChange(o.value); setMore(false); }}
                className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 text-start text-sm font-medium transition ${value === o.value ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" : "border-gray-200 text-gray-800 dark:border-gray-700 dark:text-gray-100"}`}>
                {o.icon ? <o.icon className="size-5 shrink-0" /> : <ChevronRight className="size-5 shrink-0 text-gray-400 rtl:rotate-180" />}
                <span className="flex-1">{o.label}</span>
                {value === o.value && <Check className="size-5" />}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
    </>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition ${active ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"}`}>
      {children}
    </button>
  );
}

/**
 * Native date picker that always *shows* the date as "08 Dec 2026" (Pakistani DD/MM order), whatever the
 * browser's locale. The real <input type="date"> sits invisibly on top, so forms and keyboards work as usual.
 */
export const DateInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { display: string }>(function DateInput({ display, className = "", ...p }, ref) {
  return (
    <span className={`relative block ${className}`}>
      <input ref={ref} type="date" className="peer absolute inset-0 size-full cursor-pointer opacity-0" onClick={(e) => e.currentTarget.showPicker?.()} {...p} />
      <span aria-hidden className={`${control} num pointer-events-none flex items-center justify-between peer-focus-visible:border-brand-300 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/10`}>
        {display || "â€”"}<CalendarDays className="size-4 text-gray-400" />
      </span>
    </span>
  );
});
