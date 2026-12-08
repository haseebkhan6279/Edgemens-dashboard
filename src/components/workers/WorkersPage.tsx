"use client";
import { useMainAction } from "@/store/mainAction";
import { CalendarCheck, HandCoins, Plus, UserPlus, Users, Wallet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Skeleton } from "@/components/ui/Card";
import { Button, Segmented } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDb } from "@/lib/api";
import { scopeDb, useCurrentUser } from "@/lib/useCurrentUser";
import { useT } from "@/lib/i18n";
import { useNow } from "@/lib/useNow";
import { AdvancesLeaves } from "./AdvancesLeaves";
import { AttendanceBoard } from "./AttendanceBoard";
import { CommissionReport } from "./CommissionReport";
import { Team } from "./Team";

type Tab = "team" | "attendance" | "commission" | "advances";
const TABS: Tab[] = ["attendance", "commission", "team", "advances"];

export function WorkersPage() {
  const t = useT();
  const user = useCurrentUser();
  const isWorker = user?.role === "worker";
  const db = scopeDb(useDb().data, isWorker ? user?.workerId : null);
  const now = useNow();
  const initial = useSearchParams().get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(initial && TABS.includes(initial) ? initial : "attendance")
  const shown: Tab = isWorker && (tab === "team" || tab === "advances") ? "commission" : tab;;
  const [formOpen, setFormOpen] = useState(false);
  useMainAction(shown === "team" && !isWorker ? t("addWorker") : null, UserPlus, () => setFormOpen(true));
  return (
    <div className="space-y-4">
      <PageHeader title={t("workers")} actions={shown === "team" ? <span className="hidden lg:block"><Button onClick={() => setFormOpen(true)}><Plus className="size-5" />{t("addWorker")}</Button></span> : undefined} />
      <Segmented label={t("workers")} value={shown} onChange={setTab} options={isWorker ? [
        { value: "attendance", label: t("attendance"), icon: CalendarCheck }, { value: "commission", label: t("commissionReport"), icon: HandCoins },
      ] : [
        { value: "attendance", label: t("attendance"), icon: CalendarCheck }, { value: "commission", label: t("commissionReport"), icon: HandCoins },
        { value: "team", label: t("team"), icon: Users }, { value: "advances", label: t("advancesLeaves"), icon: Wallet },
      ]} />
      {!db || !now ? <Skeleton className="h-96 rounded-2xl" />
        : shown === "team" ? <Team db={db} now={now} formOpen={formOpen} setFormOpen={setFormOpen} />
        : shown === "attendance" ? <AttendanceBoard db={db} now={now} />
        : shown === "commission" ? <CommissionReport db={db} now={now} readOnly={isWorker} />
        : <AdvancesLeaves db={db} now={now} />}
    </div>
  );
}
