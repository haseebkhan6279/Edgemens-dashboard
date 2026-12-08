"use client";
import { CalendarRange } from "lucide-react";
import { useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";
import type { Range, RangeKey } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useNow } from "@/lib/useNow";

export function DateFilter({ value, onChange, custom, onCustom }: {
  value: RangeKey; onChange: (k: RangeKey) => void; custom?: Range; onCustom: (r: Range) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const maxDate = useNow();
  const [draft, setDraft] = useState<DateRange | undefined>(custom ? { from: custom.from, to: custom.to } : undefined);
  const keys: RangeKey[] = ["today", "week", "month", "custom"];
  return (
    <>
      <div role="tablist" aria-label="Date range" className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1 sm:flex dark:bg-gray-900">
        {keys.map((k) => (
          <button
            key={k} role="tab" aria-selected={value === k} type="button"
            onClick={() => (k === "custom" ? setOpen(true) : onChange(k))}
            className={`flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] sm:shrink-0 sm:px-3.5 sm:text-sm font-medium whitespace-nowrap transition ${value === k ? "bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"}`}
          >
            {k === "custom" && <CalendarRange className="hidden size-4 sm:block" />}
            {k === "custom" && value === "custom" && custom ? <span className="num truncate">{formatDate(custom.from).slice(0, 6)} – {formatDate(custom.to).slice(0, 6)}</span> : t(k)}
          </button>
        ))}
      </div>
      <BottomSheet open={open} onOpenChange={setOpen} title={t("custom")}>
        <div className="flex justify-center [--rdp-accent-color:var(--color-brand-500)] [--rdp-accent-background-color:var(--color-brand-50)] dark:[--rdp-accent-background-color:#465fff26]">
          <DayPicker mode="range" selected={draft} onSelect={setDraft} disabled={maxDate ? { after: maxDate } : undefined} weekStartsOn={1} />
        </div>
        <button
          type="button" disabled={!draft?.from}
          onClick={() => {
            if (!draft?.from) return;
            const to = new Date(draft.to ?? draft.from); to.setHours(23, 59, 59, 999);
            onCustom({ from: draft.from, to }); onChange("custom"); setOpen(false);
          }}
          className="mt-4 min-h-12 w-full rounded-xl bg-brand-500 font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
        >
          Apply
        </button>
      </BottomSheet>
    </>
  );
}
