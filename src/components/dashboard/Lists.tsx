"use client";
import { Banknote, Building2, CreditCard, Smartphone, Wallet } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Booking, Db, PaymentMethod, Sale } from "@/lib/types";

const METHOD_ICON: Record<PaymentMethod, typeof Wallet> = { cash: Banknote, jazzcash: Smartphone, easypaisa: Wallet, bank: Building2, card: CreditCard };

export function TodaysBookings({ db, bookings }: { db: Db; bookings: Booking[] }) {
  const t = useT();
  if (!bookings.length) return <EmptyState title={t("noData")} />;
  return (
    <ul className="-my-2 divide-y divide-gray-100 dark:divide-gray-800">
      {bookings.map((b) => {
        const c = db.customers.find((x) => x.id === b.customerId)!;
        const w = db.workers.find((x) => x.id === b.workerId)!;
        const s = db.services.filter((x) => b.serviceIds.includes(x.id)).map((x) => x.name).join(", ");
        return (
          <li key={b.id} className="flex min-h-16 items-center gap-3 py-2.5">
            <div className="num w-20 shrink-0 text-center">
              <p className="num whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">{formatTime(b.start)}</p>
              {b.walkIn && <p className="text-[10px] text-gray-400">{t("walkIn")}</p>}
            </div>
            <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: w.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</p>
              <p className="truncate text-xs text-gray-500">{s} · {w.name}</p>
            </div>
            <StatusBadge status={b.status} />
          </li>
        );
      })}
    </ul>
  );
}

export function RecentTransactions({ db, sales }: { db: Db; sales: Sale[] }) {
  const t = useT();
  if (!sales.length) return <EmptyState title={t("noData")} />;
  return (
    <ul className="-my-2 divide-y divide-gray-100 dark:divide-gray-800">
      {sales.map((s) => {
        const c = db.customers.find((x) => x.id === s.customerId);
        const m = s.payments[0]?.method ?? "cash";
        const Icon = METHOD_ICON[m];
        return (
          <li key={s.id}>
            <Link href={`/pos?receipt=${s.receiptNo}`} className="flex min-h-16 items-center gap-3 rounded-xl py-2.5 transition hover:bg-gray-50 dark:hover:bg-white/5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"><Icon className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{c?.name ?? t("walkIn")}</p>
                <p className="num truncate text-xs text-gray-500">{s.receiptNo} · {formatDate(s.createdAt).slice(0, 6)}, {formatTime(s.createdAt)} · {t(m)}</p>
              </div>
              <div className="text-end">
                <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(s.total)}</p>
                {s.status !== "paid" ? <StatusBadge status={s.status} /> : s.payments[0]?.verification === "pending" && <StatusBadge status="pending" />}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
