"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, ContactRound, Home, LayoutGrid, ShoppingCart, Wallet } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useT, type TKey } from "@/lib/i18n";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { NAV, isActive } from "./nav";
import { useMainActionStore } from "@/store/mainAction";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { canAccess } from "@/lib/permissions";
import { Receipt, Scissors } from "lucide-react";
import { SIMPLE_MODE } from "@/lib/simple";

const ALL_TABS: { href: string; label: TKey; icon: typeof Home }[] = SIMPLE_MODE ? [
  { href: "/", label: "home", icon: Home },
  { href: "/customers", label: "customers", icon: ContactRound },
  { href: "/workers", label: "workers", icon: Scissors },
  { href: "/expenses", label: "expenses", icon: Receipt },
] : [
  { href: "/", label: "home", icon: Home },
  { href: "/bookings", label: "bookings", icon: CalendarClock },
  { href: "/customers", label: "customers", icon: ContactRound },
  { href: "/payments", label: "payments", icon: Wallet },
];

const fabCls = "fixed end-4 bottom-[84px] z-40 flex min-h-14 items-center gap-2 rounded-full bg-gray-900 ps-5 pe-6 text-sm font-semibold text-white shadow-lift lg:hidden dark:bg-white dark:text-gray-900";

export function BottomNav() {
  const path = usePathname();
  const t = useT();
  const [moreOpen, setMoreOpen] = useState(false);
  const [fabHidden, setFabHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY, atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 80;
      if (Math.abs(y - last) > 6) { setFabHidden(y > last && y > 80 && !atEnd); last = y; }
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  const action = useMainActionStore((s) => s.action);
  const user = useCurrentUser();
  const role = user?.role ?? "owner";
  const TABS = SIMPLE_MODE ? ALL_TABS.filter((x) => canAccess(role, x.href)) : role === "cashier"
    ? [{ href: "/pos", label: "pos" as TKey, icon: ShoppingCart }, { href: "/payments", label: "payments" as TKey, icon: Wallet }]
    : role === "worker"
      ? [{ href: "/bookings", label: "bookings" as TKey, icon: CalendarClock }, { href: "/workers", label: "workers" as TKey, icon: Scissors }]
      : ALL_TABS;
  const more = NAV.filter((n) => canAccess(role, n.href) && !TABS.some((x) => x.href === n.href));
  const moreActive = !TABS.some((x) => isActive(path, x.href));
  const tabs = more.length ? [...TABS, { href: "#more", label: "more" as TKey, icon: LayoutGrid }] : TABS;

  return (
    <>
      {/* One floating button: the current page's main action (icon + word). Home has its own Sale button, so none there. */}
      {action ? (
        <motion.button type="button" onClick={action.run} whileTap={{ scale: 0.95 }} className={fabCls}
          animate={{ y: fabHidden ? 120 : 0, opacity: fabHidden ? 0 : 1 }} transition={{ duration: 0.2 }} aria-hidden={fabHidden || undefined} tabIndex={fabHidden ? -1 : undefined}>
          <action.icon className="size-6" />{action.label}
        </motion.button>
      ) : null}

      <nav aria-label="Bottom" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-gray-200/80 bg-white/85 backdrop-blur-xl lg:hidden dark:border-gray-800 dark:bg-gray-900/85">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const active = tab.href === "#more" ? moreActive : isActive(path, tab.href);
            const inner = (
              <span className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-brand-600 dark:text-brand-300" : "text-gray-500"}`}>
                {active && <motion.span layoutId="tab-pill" className="absolute top-1.5 h-8 w-14 rounded-full bg-brand-50 dark:bg-brand-500/15" transition={{ type: "spring", stiffness: 500, damping: 35 }} />}
                <tab.icon className="relative size-5" />
                <span className="relative">{t(tab.label)}</span>
              </span>
            );
            return (
              <li key={tab.href}>
                {tab.href === "#more"
                  ? <button type="button" className="w-full" onClick={() => setMoreOpen(true)}>{inner}</button>
                  : <Link href={tab.href} aria-current={active ? "page" : undefined}>{inner}</Link>}
              </li>
            );
          })}
        </ul>
      </nav>

      <BottomSheet open={moreOpen} onOpenChange={setMoreOpen} title={t("more")}>
        <div className="grid grid-cols-3 gap-3">
          {more.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMoreOpen(false)}
              className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center text-xs font-medium transition active:scale-95 ${isActive(path, n.href) ? "border-brand-200 bg-brand-50 text-brand-600 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300" : "border-gray-200 text-gray-700 dark:border-gray-800 dark:text-gray-200"}`}>
              <n.icon className="size-6" />{t(n.label)}
            </Link>
          ))}
        </div>
      </BottomSheet>

    </>
  );
}
