"use client";
import { useMainAction } from "@/store/mainAction";
import { Loader2, Pencil, Phone, Plus, Search, UserPlus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { DataTable, type Col } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip } from "@/components/ui/Form";
import { SwipeCard } from "@/components/ui/MobileCardList";
import { Avatar, PageHeader } from "@/components/ui/PageHeader";
import { useDb } from "@/lib/api";
import { customerStats, matchesSearch, type CustomerStats } from "@/lib/customers";
import { formatDate, formatPKR, waLink } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Customer } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { CustomerForm } from "./CustomerForm";
import { QuickActions } from "./QuickActions";
import { SIMPLE_MODE } from "@/lib/simple";
import { TagBadge } from "./TagBadge";

type Filter = "all" | "vip" | "inactive";
type Row = Customer & { st: CustomerStats };

export function CustomersPage() {
  const t = useT();
  const router = useRouter();
  const { data: db } = useDb();
  const now = useNow();
  const [q, setQ] = useState(useSearchParams().get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer>();

  const rows = useMemo<Row[]>(() => {
    if (!db || !now) return [];
    const stats = customerStats(db, now);
    return db.customers.map((c) => ({ ...c, st: stats.get(c.id)! }))
      .filter((r) => matchesSearch(r, q))
      .filter((r) => filter === "all" || (filter === "vip" ? r.tag === "vip" : r.st.inactive));
  }, [db, now, q, filter]);

  const columns = useMemo<Col<Row>[]>(() => [
    { accessorKey: "name", header: t("name"), cell: ({ row: { original: r } }) => (
      <div className="flex items-center gap-3"><Avatar name={r.name} size={36} /><div><p className="font-medium text-gray-900 dark:text-white">{r.name}</p><p className="num text-xs text-gray-500">{r.phone}</p></div></div>) },
    { accessorKey: "tag", header: t("tag"), cell: ({ getValue }) => <TagBadge tag={getValue() as Customer["tag"]} /> },
    { id: "visits", accessorFn: (r) => r.st.visits, header: t("visits"), cell: ({ getValue }) => <span className="num">{getValue() as number}</span> },
    { id: "spent", accessorFn: (r) => r.st.totalSpent, header: t("totalSpent"), cell: ({ getValue }) => <span className="num font-medium">{formatPKR(getValue() as number)}</span> },
    { id: "last", accessorFn: (r) => r.st.lastVisit ?? "", header: t("lastVisit"), cell: ({ row: { original: r } }) => <span className={`num ${r.st.inactive ? "text-rose-600" : ""}`}>{r.st.lastVisit ? formatDate(r.st.lastVisit) : "—"}</span> },
    { id: "act", header: t("actions"), enableSorting: false, cell: ({ row: { original: r } }) => (
      <div className="flex gap-2">
        <QuickActions c={r} compact />
        <button type="button" aria-label={`${t("editCustomer")} ${r.name}`} onClick={(e) => { e.stopPropagation(); setEditing(r); setFormOpen(true); }}
          className="grid size-11 place-items-center rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"><Pencil className="size-4" /></button>
      </div>) },
  ], [t]);

  const filters: { k: Filter; label: string }[] = [
    { k: "all", label: t("all") }, { k: "vip", label: t("vip") }, { k: "inactive", label: t("inactive") },
  ];
  const [opening, startOpen] = useTransition();
  useMainAction(t("addCustomer"), UserPlus, () => { setEditing(undefined); setFormOpen(true); });
  // Feedback on the very first frame after a tap; repeat taps are ignored while opening.
  const [openingId, setOpeningId] = useState<string | null>(null);
  const busy = opening || openingId !== null;
  const open = (c: Customer) => { if (busy) return; setOpeningId(c.id); startOpen(() => router.push(`/customers/${c.id}`)); };

  return (
    <div className="space-y-4" aria-busy={busy}>
      {busy && <div className="fixed inset-0 z-[55] bg-white/40 dark:bg-gray-950/40" aria-hidden />}
      {busy && <div role="progressbar" aria-label={t("loading")} className="fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden bg-brand-100"><div className="h-full w-1/3 animate-[slide_1s_ease-in-out_infinite] bg-brand-500" /></div>}
      <PageHeader title={t("customers")} subtitle={db ? <span className="num" aria-live="polite">{rows.length === db.customers.length ? rows.length : t("nOfTotal", { n: rows.length, total: db.customers.length })}</span> : undefined}
        actions={<span className="hidden lg:block"><Button onClick={() => { setEditing(undefined); setFormOpen(true); }}><Plus className="size-4" />{t("addCustomer")}</Button></span>} />

      <div className="sticky top-[calc(4rem+var(--safe-top))] z-20 -mx-4 space-y-3 bg-gray-50/90 px-4 py-2 backdrop-blur lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-0 dark:bg-gray-950/90 lg:dark:bg-transparent">
        <label className="relative block">
          <span className="sr-only">{t("search")}</span>
          <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")}
            className="h-12 w-full rounded-xl border border-gray-200 bg-white ps-12 pe-4 text-sm focus:border-brand-300 focus:ring-4 focus:ring-brand-500/10 focus:outline-none dark:border-gray-800 dark:bg-gray-900 dark:text-white" />
        </label>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">{filters.map((f) => <Chip key={f.k} active={filter === f.k} onClick={() => setFilter(f.k)}>{f.label}</Chip>)}</div>
      </div>

      {!db || !now ? (
        <div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}</div>
      ) : rows.length === 0 ? (
        <Card><EmptyState title={t("noData")} action={<Button onClick={() => setFormOpen(true)}><UserPlus className="size-4" />{t("addCustomer")}</Button>} /></Card>
      ) : (
        <>
          <ul className="space-y-3 lg:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <SwipeCard onClick={() => open(r)} actions={[
                  ...(SIMPLE_MODE ? [] : [
                    { label: t("call"), icon: <Phone className="size-5" />, className: "bg-gray-700", onClick: () => (window.location.href = `tel:${r.phone.replace(/\D/g, "")}`) },
                    { label: "WhatsApp", icon: <span className="text-sm">💬</span>, className: "bg-emerald-500", onClick: () => window.open(waLink(r.whatsapp), "_blank") },
                  ]),
                  { label: t("editCustomer").split(" ")[0], icon: <Pencil className="size-5" />, className: "bg-brand-500", onClick: () => { setEditing(r); setFormOpen(true); } },
                ]}>
                  <div className="flex items-center gap-3">
                    <Avatar name={r.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><p className="truncate font-medium text-gray-900 dark:text-white">{r.name}</p><TagBadge tag={r.tag} /></div>
                      <p className="num text-xs text-gray-500">{r.phone} · {r.st.visits} {t("visits")}</p>
                    </div>
                    {openingId === r.id ? <Loader2 className="size-7 shrink-0 animate-spin text-brand-500" aria-label={t("loading")} /> : <div className="text-end">
                      <p className="num text-sm font-semibold text-gray-900 dark:text-white">{formatPKR(r.st.totalSpent)}</p>
                    </div>}
                  </div>
                </SwipeCard>
              </li>
            ))}
          </ul>
          <Card className="hidden lg:block"><DataTable data={rows} columns={columns} onRowClick={open} initialSort={[{ id: "spent", desc: true }]} /></Card>
        </>
      )}

      <CustomerForm open={formOpen} onOpenChange={setFormOpen} customer={editing} />
    </div>
  );
}
