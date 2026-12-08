"use client";
import { BadgeDollarSign, HandCoins, PiggyBank, ReceiptText, UserCheck, Users } from "lucide-react";
import { KpiCard, type KpiTone } from "@/components/ui/KpiCard";
import type { computeKpis } from "@/lib/analytics";
import { formatPKR } from "@/lib/format";
import { useT } from "@/lib/i18n";

/** Range-driven KPIs (they follow the Today / Week / Month / Custom filter). 2 columns on phones, no swiping. */
export function KpiStrip({ k, rangeLabel }: { k?: ReturnType<typeof computeKpis>; rangeLabel: string }) {
  const t = useT();
  const items: { label: string; value: string; hint?: string; icon: typeof Users; tone: KpiTone }[] = k ? [
    { label: t("revenue"), value: formatPKR(k.revenue), hint: rangeLabel, icon: BadgeDollarSign, tone: "blue" },
    { label: t("customers"), value: String(k.customers), hint: rangeLabel, icon: Users, tone: "cyan" },
    { label: t("expenses"), value: formatPKR(k.expenses), hint: rangeLabel, icon: ReceiptText, tone: "orange" },
    { label: t("commissionReport"), value: formatPKR(k.commission), hint: rangeLabel, icon: UserCheck, tone: "slate" },
    { label: t("netProfit_"), value: formatPKR(k.netProfit), hint: `${t("revenue")} − ${t("expenses")} − ${t("commissionReport")}`, icon: PiggyBank, tone: "violet" },
    { label: t("pendingUdhaar"), value: formatPKR(k.pendingUdhaar), hint: t("fromCustomers", { n: k.udhaarCustomers }), icon: HandCoins, tone: "amber" },
  ] : [];
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
      {k ? items.map((it, i) => <KpiCard key={it.label} index={i} {...it} />) : Array.from({ length: 6 }, (_, i) => <KpiCard key={i} loading label="" value="" icon={Users} />)}
    </div>
  );
}
