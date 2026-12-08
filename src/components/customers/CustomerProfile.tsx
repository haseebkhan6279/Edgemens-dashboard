"use client";
import { ArrowLeft, Cake, NotebookPen, Pencil, Scissors, Star } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { ProfileSkeleton } from "./ProfileSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Form";
import { Avatar } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useDb } from "@/lib/api";
import { customerStats } from "@/lib/customers";
import { formatDate, formatPKR, formatTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useNow } from "@/lib/useNow";
import { CustomerForm } from "./CustomerForm";
import { QuickActions } from "./QuickActions";
import { TagBadge } from "./TagBadge";

export function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const [editOpen, setEditOpen] = useState(false);

  const v = useMemo(() => {
    if (!db || !now) return null;
    const c = db.customers.find((x) => x.id === id);
    if (!c) return { c: undefined } as const;
    const st = customerStats(db, now).get(c.id)!;
    const sales = db.sales.filter((s) => s.customerId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const upcoming = db.bookings.filter((b) => b.customerId === c.id && b.status === "booked" && new Date(b.start) > now);
    const worker = db.workers.find((w) => w.id === c.preferredWorkerId);
    return { c, st, sales, upcoming, worker };
  }, [db, now, id]);

  if (!v) return <ProfileSkeleton />;
  if (!v.c) return <Card><EmptyState title={t("noData")} action={<Link href="/customers" className="text-brand-600">{t("back")}</Link>} /></Card>;
  const { c, st, sales, upcoming, worker } = v;

  const stats = [
    { label: t("visits"), value: String(st.visits) },
    { label: t("totalSpent"), value: formatPKR(st.totalSpent) },
    { label: t("avgSpend"), value: formatPKR(st.avgSpend) },
    { label: t("lastVisit"), value: st.lastVisit ? formatDate(st.lastVisit) : "—" },
    { label: t("loyaltyPoints"), value: String(c.loyaltyPoints) },
    { label: t("balance"), value: formatPKR(st.balance), danger: st.balance > 0 },
  ];

  return (
    <div className="space-y-4 md:space-y-6">
      <Link href="/customers" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-800 dark:hover:text-gray-200">
        <ArrowLeft className="size-4 rtl:rotate-180" />{t("customers")}
      </Link>

      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-brand-500 via-violet-500 to-fuchsia-500" />
        <div className="-mt-10 px-4 pb-5 sm:px-6">
          <div className="flex flex-wrap items-end gap-4">
            <span className="rounded-full ring-4 ring-white dark:ring-gray-900"><Avatar name={c.name} size={80} /></span>
            <div className="min-w-0 flex-1 sm:pt-12">
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold text-gray-900 dark:text-white">{c.name}</h1><TagBadge tag={c.tag} />{st.inactive && <StatusBadge status="no_show" />}</div>
              <p className="num text-sm text-gray-500">{c.phone} · {t("customerSince")} {formatDate(c.createdAt)}</p>
            </div>
            <Button variant="outline" className="sm:mt-12" onClick={() => setEditOpen(true)}><Pencil className="size-4" />{t("editCustomer")}</Button>
          </div>
          <div className="mt-4"><QuickActions c={c} /></div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className={`num mt-1 text-lg font-semibold ${s.danger ? "text-rose-600" : "text-gray-900 dark:text-white"}`}>{s.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white">{t("details")}</h2>
          <Info icon={<Scissors className="size-4" />} label={t("preferredWorker")} value={worker?.name ?? t("none")} />
          <Info icon={<Cake className="size-4" />} label={t("dob")} value={c.dob ? formatDate(c.dob) : "—"} />
          <Info icon={<NotebookPen className="size-4" />} label={t("notes")} value={c.notes ?? "—"} />
          {upcoming.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("bookings")}</p>
              {upcoming.map((b) => <p key={b.id} className="num rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{formatDate(b.start)} · {formatTime(b.start)}</p>)}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-6 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-gray-900 dark:text-white">{t("visitHistory")}</h2>
          {sales.length === 0 ? <EmptyState title={t("noData")} /> : (
            <ol className="relative space-y-4 border-s border-gray-200 ps-5 dark:border-gray-800">
              {sales.slice(0, 15).map((s) => (
                <li key={s.id} className="relative">
                  <span className="absolute -start-[27px] top-1.5 size-3 rounded-full bg-brand-500 ring-4 ring-white dark:ring-gray-900" aria-hidden />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{s.items.map((i) => i.name).join(", ")}</p>
                      <p className="num text-xs text-gray-500">{formatDate(s.createdAt)} · {formatTime(s.createdAt)} · {db!.workers.find((w) => w.id === s.items[0]?.workerId)?.name} · {s.receiptNo}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.status !== "paid" && <StatusBadge status={s.status} />}
                      <span className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(s.total)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {c.loyaltyPoints >= 100 && <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><Star className="size-4" />{c.loyaltyPoints} {t("loyaltyPoints")}</p>}
        </Card>
      </div>
      <CustomerForm open={editOpen} onOpenChange={setEditOpen} customer={c} />
    </div>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800">{icon}</span>
      <div><p className="text-xs text-gray-500">{label}</p><p className="text-sm text-gray-800 dark:text-gray-200">{value}</p></div>
    </div>
  );
}
