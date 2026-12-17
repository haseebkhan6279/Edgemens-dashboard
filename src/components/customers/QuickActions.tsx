"use client";
import { CalendarPlus, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { waLink } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Customer } from "@/lib/types";
import { canAccess } from "@/lib/permissions";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { SIMPLE_MODE } from "@/lib/simple";

export function QuickActions({ c, compact }: { c: Customer; compact?: boolean }) {
  const t = useT();
  const role = useCurrentUser()?.role ?? "owner";
  // Booking only for roles that can open Bookings (hidden for everyone in the simple entry app).
  const mayBook = !SIMPLE_MODE && canAccess(role, "/bookings");
  const cls = compact
    ? "grid size-11 place-items-center rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
    : "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold";
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  // The simple app has no Call / WhatsApp / booking buttons: only Edit stays.
  if (SIMPLE_MODE) return null;
  return (
    <div className="flex gap-2" onClick={stop}>
      <a href={`tel:${c.phone.replace(/\D/g, "")}`} aria-label={`${t("call")} ${c.name}`} className={`${cls} ${compact ? "" : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100"}`}><Phone className="size-4" />{!compact && t("call")}</a>
      <a href={waLink(c.whatsapp, `Assalam-o-Alaikum ${c.name.split(" ")[0]}!`)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${c.name}`} className={`${cls} ${compact ? "" : "bg-emerald-500 text-white"}`}><MessageCircle className="size-4" />{!compact && "WhatsApp"}</a>
      {mayBook && <Link href={`/bookings?new=1&customer=${c.id}`} aria-label={`${t("newBooking")} – ${c.name}`} className={`${cls} ${compact ? "" : "bg-brand-500 text-white"}`}><CalendarPlus className="size-4" />{!compact && t("newBooking")}</Link>}
    </div>
  );
}
