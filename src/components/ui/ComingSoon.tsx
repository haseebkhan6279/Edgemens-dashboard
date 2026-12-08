"use client";
import Link from "next/link";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { useT, type TKey } from "@/lib/i18n";

export function ComingSoon({ title, phase }: { title: TKey; phase: number }) {
  const t = useT();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-gray-900 md:text-2xl dark:text-white">{t(title)}</h1>
      <Card>
        <EmptyState title={t("comingSoon")} description={`Phase ${phase}`}
          action={<Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-brand-500 px-5 font-medium text-white hover:bg-brand-600">{t("dashboard")}</Link>} />
      </Card>
    </div>
  );
}
