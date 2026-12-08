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
      className={`fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-white/5 bg-forest-900 text-gray-300 transition-[width] duration-300 lg:flex ${collapsed ? "w-[88px]" : "w-[272px]"}`}
    >
      <div className={`flex h-[72px] items-center gap-3 border-b border-white/5 px-6 ${collapsed ? "justify-center px-0" : ""}`}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-forest-950 shadow-[0_6px_20px_-6px_rgb(201_154_34/0.7)]">
          <Scissors className="size-5" />
        </span>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold text-white">{shopName}</p>
            <p className="text-xs text-gold-300/70">{t("tagline")}</p>
          </div>
        )}
      </div>
      <nav className="no-scrollbar flex-1 overflow-y-auto px-4 pb-6" aria-label="Main">
        {GROUPS.map(([g, title]) => (
          <div key={g} className="mt-5">
            {!collapsed && <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.12em] text-emerald-100/35 uppercase">{t(title)}</p>}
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
                          ? "bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
                          : "text-emerald-50/60 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      <n.icon className={`size-5 shrink-0 ${active ? "text-gold-400" : "text-emerald-100/40 group-hover:text-emerald-50/80"}`} />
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
