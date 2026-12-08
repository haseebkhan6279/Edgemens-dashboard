"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Scissors } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useUi } from "@/store/ui";
import { NAV, isActive } from "./nav";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { canAccess } from "@/lib/permissions";
import { useSettings } from "@/lib/shop";

const GROUPS = [["main", "grp_main"], ["manage", "grp_manage"], ["system", "grp_system"]] as const;

export function Sidebar() {
  const path = usePathname();
  const t = useT();
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const role = useCurrentUser()?.role ?? "owner";
  const shopName = useSettings((s) => s.shop.name);
  return (
    <aside
      className={`fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-gray-200 bg-white transition-[width] duration-300 lg:flex dark:border-gray-800 dark:bg-gray-900 ${collapsed ? "w-[88px]" : "w-[272px]"}`}
    >
      <div className={`flex h-[72px] items-center gap-3 px-6 ${collapsed ? "justify-center px-0" : ""}`}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gray-900 text-white dark:bg-white dark:text-gray-900">
          <Scissors className="size-5" />
        </span>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold text-gray-900 dark:text-white">{shopName}</p>
            <p className="text-xs text-gray-500">{t("tagline")}</p>
          </div>
        )}
      </div>
      <nav className="no-scrollbar flex-1 overflow-y-auto px-4 pb-6" aria-label="Main">
        {GROUPS.map(([g, title]) => (
          <div key={g} className="mt-5">
            {!collapsed && <p className="mb-2 px-3 text-[11px] font-medium tracking-wider text-gray-400 uppercase">{t(title)}</p>}
            <ul className="space-y-1">
              {NAV.filter((n) => n.group === g && canAccess(role, n.href)).map((n) => {
                const active = isActive(path, n.href);
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      title={collapsed ? t(n.label) : undefined}
                      className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${collapsed ? "justify-center" : ""} ${
                        active
                          ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
                          : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                      }`}
                    >
                      <n.icon className={`size-5 shrink-0 ${active ? "" : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-200"}`} />
                      {!collapsed && t(n.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
