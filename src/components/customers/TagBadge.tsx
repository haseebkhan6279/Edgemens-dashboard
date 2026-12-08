"use client";
import { Crown } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { CustomerTag } from "@/lib/types";

const TONE: Record<CustomerTag, string> = {
  vip: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  regular: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  new: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
};
export function TagBadge({ tag }: { tag: CustomerTag }) {
  const t = useT();
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tag]}`}>{tag === "vip" && <Crown className="size-3" />}{t(tag)}</span>;
}
