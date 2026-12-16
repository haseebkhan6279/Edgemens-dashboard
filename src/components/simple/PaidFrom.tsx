"use client";
import { Banknote, Smartphone } from "lucide-react";
import { useT } from "@/lib/i18n";

export type OutMethod = "cash" | "jazzcash";

/** Cash or JazzCash, for money going out (paid from) or coming in (received in). Two big buttons, no dropdown. */
export function PaidFrom({ value, onChange, incoming }: { value: OutMethod; onChange: (m: OutMethod) => void; incoming?: boolean }) {
  const t = useT();
  const label = t(incoming ? "receivedIn" : "paidFrom");
  const opts = [{ m: "cash" as const, Icon: Banknote }, { m: "jazzcash" as const, Icon: Smartphone }];
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{label}</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
        {opts.map(({ m, Icon }) => (
          <button key={m} type="button" role="radio" aria-checked={value === m} onClick={() => onChange(m)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${value === m ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900" : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-200"}`}>
            <Icon className="size-5" />{t(m)}
          </button>
        ))}
      </div>
    </div>
  );
}
