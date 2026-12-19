"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { confirmAsk } from "@/components/ui/Confirm";
import { Avatar } from "@/components/ui/PageHeader";
import { useMutations } from "@/lib/api";
import { visitTypes } from "@/lib/customers";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { saleWorkerId, saleWorkerIds } from "@/lib/simple";
import type { Db, Sale } from "@/lib/types";
import { usePerms } from "@/lib/useCurrentUser";
import { EntryForm } from "./EntryForm";
import { VisitBadge } from "./VisitType";

/** Customer entries with Edit and Delete (only for those allowed to change that day). */
export function EntryList({ db, entries, showDate }: { db: Db; entries: Sale[]; showDate?: boolean }) {
  const t = useT();
  const { voidSale } = useMutations();
  const { mayChange } = usePerms();
  const [editSale, setEditSale] = useState<Sale>();
  const types = useMemo(() => visitTypes(db), [db]);
  const customer = (id?: string) => db.customers.find((c) => c.id === id);
  const worker = (id?: string) => db.workers.find((w) => w.id === id);

  if (!entries.length) return <p className="py-8 text-center text-sm text-gray-500">{t("noEntries")}</p>;
  return (
    <>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {entries.map((s) => {
          const c = customer(s.customerId), w = worker(saleWorkerId(s));
          const names = saleWorkerIds(s).map((id) => worker(id)?.name).filter(Boolean).join(" + ");
          const may = mayChange(s.createdAt), type = types.get(s.id);
          return (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              {w ? <Avatar name={w.name} color={w.color} size={36} /> : <span className="size-9" />}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-1.5 font-medium text-gray-900 dark:text-white"><span className="max-w-full truncate">{c?.name ?? t("walkIn")}</span>{type && <VisitBadge type={type} />}</p>
                <p className="num truncate text-xs text-gray-500">{showDate ? `${formatDate(s.createdAt)} · ` : ""}{formatTime(s.createdAt)} · {names}{c?.phone ? ` · ${c.phone}` : ""}</p>
              </div>
              <div className="text-end">
                <p className="num font-semibold text-gray-900 dark:text-white">{formatPKR(s.paid)}</p>
                <p className="text-xs text-gray-500">{s.payments.map((p) => t(p.method)).join(" + ")}{s.tip ? ` · ${t("tips")} ${formatPKR(s.tip)}` : ""}</p>
              </div>
              {may && (
                <button type="button" aria-label={t("edit")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5" onClick={() => setEditSale(s)}>
                  <Pencil className="size-4" />
                </button>
              )}
              {may && (
                <button type="button" aria-label={t("delete")} className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                  onClick={async () => { if (await confirmAsk({ title: t("askDeleteEntry"), body: `${c?.name ?? ""} · ${formatPKR(s.paid)}`, yes: t("yesDelete"), danger: true })) { voidSale(s.id); toast(t("deleted")); } }}>
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {editSale && <EntryForm key={editSale.id} db={db} sale={editSale} open onOpenChange={(o) => !o && setEditSale(undefined)} />}
    </>
  );
}
