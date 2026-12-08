"use client";
import { AlertTriangle } from "lucide-react";
import { create } from "zustand";
import { useT } from "@/lib/i18n";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Form";

interface Ask { title: string; body?: string; yes: string; danger?: boolean }
const useAsk = create<{ ask?: Ask; resolve?: (ok: boolean) => void }>(() => ({}));

/**
 * Plain-words "Are you sure?" before anything that removes data:
 *   if (await confirmAsk({ title: "Delete this expense?", yes: "Yes, delete" })) ...
 * Works from any event handler; the dialog itself is mounted once in <Providers>.
 */
export function confirmAsk(ask: Ask): Promise<boolean> {
  return new Promise((resolve) => useAsk.setState({ ask, resolve }));
}

export function ConfirmHost() {
  const t = useT();
  const { ask, resolve } = useAsk();
  const done = (ok: boolean) => { resolve?.(ok); useAsk.setState({ ask: undefined, resolve: undefined }); };
  return (
    <BottomSheet open={!!ask} onOpenChange={(o) => !o && done(false)} title={ask?.title ?? ""}>
      {ask && (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <span className={`grid size-12 shrink-0 place-items-center rounded-full ${ask.danger === false ? "bg-brand-50 text-brand-600" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10"}`}><AlertTriangle className="size-6" /></span>
            <p className="pt-1 text-base text-gray-700 dark:text-gray-200">{ask.body ?? t("cantUndoHint")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="min-h-14" onClick={() => done(false)}>{t("noKeep")}</Button>
            <Button variant={ask.danger === false ? "primary" : "danger"} className="min-h-14" onClick={() => done(true)}>{ask.yes}</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
