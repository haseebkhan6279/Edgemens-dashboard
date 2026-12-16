"use client";
import { AlertTriangle, Bell, Cake, CheckCircle2, Languages, LogOut, Menu, Moon, Package, Search, ShieldCheck, Sun, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDb } from "@/lib/api";
import { matchesSearch } from "@/lib/customers";
import { daysToBirthday } from "@/lib/marketing";
import { canAccess } from "@/lib/permissions";
import { useSettings } from "@/lib/shop";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { useNow } from "@/lib/useNow";
import { useOnline } from "@/lib/useOnline";
import { usePopover } from "@/lib/usePopover";
import { ymd } from "@/lib/workers";
import { useAuth } from "@/store/auth";
import { useOutbox } from "@/store/outbox";
import { useT, type TKey } from "@/lib/i18n";
import { useUi } from "@/store/ui";
import { Avatar } from "@/components/ui/PageHeader";
import { formatPhone } from "@/lib/format";

export function IconButton({ label, onClick, expanded, children }: { label: string; onClick?: () => void; expanded?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} title={label} onClick={onClick} aria-expanded={expanded}
      className="relative grid size-11 place-items-center rounded-full border border-gray-200 bg-white/70 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 active:scale-95 dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
    >
      {children}
    </button>
  );
}

const panel = "absolute end-0 top-full z-50 mt-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-lift dark:border-gray-800 dark:bg-gray-900";

export function Header() {
  const t = useT();
  const { theme, toggleTheme, lang, setLang, toggleSidebar } = useUi();
  const online = useOnline();
  const pending = useOutbox((s) => s.pending.length);
  const shopName = useSettings((s) => s.shop.name);
  const role = useCurrentUser()?.role;
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200/70 bg-white/70 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60 dark:border-gray-800/70 dark:bg-gray-900/60">
      <div className="flex h-16 items-center gap-3 px-4 lg:h-[72px] lg:px-6">
        <div className="hidden lg:block">
          <IconButton label="Toggle sidebar" onClick={toggleSidebar}><Menu className="size-5" /></IconButton>
        </div>
        <div className="min-w-0 lg:hidden">
          <p className="truncate text-xs whitespace-nowrap text-gray-500">{t("greeting")} 👋</p>
          <p className="truncate font-semibold text-gray-900 dark:text-white">{shopName}</p>
        </div>
        {role && canAccess(role, "/customers") && <SearchBox />}
        <div className="ms-auto flex shrink-0 items-center gap-2">
          {(!online || pending > 0) && (
            <span role="status" className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              <WifiOff className="size-4" /><span className="hidden sm:inline">{!online ? t("offline") : `${pending} ${t("pendingSync")}`}</span>
            </span>
          )}
          <IconButton label={t("language")} onClick={() => setLang(lang === "en" ? "ur" : "en")}>
            <Languages className="size-5" />
            <span className="num absolute -end-1 -bottom-1 rounded-full bg-gray-900 px-1 text-[9px] font-bold text-white dark:bg-white dark:text-gray-900">{lang === "en" ? "EN" : "UR"}</span>
          </IconButton>
          <IconButton label={t("theme")} onClick={toggleTheme}>
              {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </IconButton>
          {role && role !== "worker" && <Notifications />}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

/** Customer search: live results by name or phone; Enter opens the first match, or the full list. */
function SearchBox() {
  const t = useT();
  const router = useRouter();
  const { data: db } = useDb();
  const [q, setQ] = useState("");
  const { open, setOpen, ref } = usePopover<HTMLFormElement>();
  const results = useMemo(() => (db && q.trim().length >= 2 ? db.customers.filter((c) => matchesSearch(c, q)).slice(0, 6) : []), [db, q]);
  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };
  return (
    <form ref={ref} role="search" className="relative hidden w-full max-w-md lg:block"
      onSubmit={(e) => { e.preventDefault(); if (!q.trim()) return; go(results.length === 1 ? `/customers/${results[0].id}` : `/customers?q=${encodeURIComponent(q.trim())}`); }}>
      <label>
        <span className="sr-only">{t("search")}</span>
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
        <input
          type="search" placeholder={t("search")} value={q} autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          aria-expanded={open && q.trim().length >= 2} aria-controls="search-results" role="combobox"
          className="h-11 w-full rounded-xl border border-gray-200 bg-transparent ps-12 pe-4 text-sm placeholder:text-gray-400 focus:border-brand-300 focus:ring-4 focus:ring-brand-500/10 focus:outline-none dark:border-gray-800 dark:text-white"
        />
      </label>
      {open && q.trim().length >= 2 && (
        <ul id="search-results" role="listbox" className={`${panel} start-0 w-full`}>
          {results.length === 0 && <li className="px-3 py-3 text-sm text-gray-500">{t("noResults")}</li>}
          {results.map((c) => (
            <li key={c.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => go(`/customers/${c.id}`)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start hover:bg-gray-100 dark:hover:bg-gray-800">
                <Avatar name={c.name} size={32} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</span><span className="num block text-xs text-gray-500">{formatPhone(c.phone)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/** Things that need the owner's attention today. The dot only shows when there is something. */
function Notifications() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const { open, setOpen, ref } = usePopover();
  const role = useCurrentUser()?.role ?? "owner";
  const items = useMemo(() => {
    if (!db || !now) return [];
    const day = ymd(now);
    const verif = db.sales.reduce((a, s) => a + s.payments.filter((p) => p.verification === "pending").length, 0);
    const low = db.products.filter((p) => p.stock <= p.lowStockAt).length;
    const bdays = db.customers.filter((c) => daysToBirthday(c.dob, now) === 0).length;
    const unbilled = db.bookings.filter((b) => b.status === "completed" && !b.saleId && ymd(new Date(b.start)) === day).length;
    return ([
      { n: unbilled, key: "notBilled", href: "/", icon: AlertTriangle, tone: "text-amber-600" },
      { n: verif, key: "pendingVerif", href: "/payments?tab=verification", icon: ShieldCheck, tone: "text-brand-600" },
      { n: low, key: "lowStock", href: "/inventory", icon: Package, tone: "text-rose-600" },
      { n: bdays, key: "birthdaysToday", href: "/marketing?tab=birthdays", icon: Cake, tone: "text-pink-600" },
    ] as const).filter((x) => x.n > 0 && canAccess(role, x.href.split("?")[0]));
  }, [db, now, role]);
  const total = items.reduce((a, x) => a + x.n, 0);
  return (
    <div ref={ref} className="relative">
      <IconButton label={`${t("notifications")}${total ? ` (${total})` : ""}`} onClick={() => setOpen(!open)} expanded={open}>
        <Bell className="size-5" />
        {total > 0 && <span className="num absolute -end-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-900">{total > 99 ? "99+" : total}</span>}
      </IconButton>
      {open && (
        <div className={`${panel} w-72`}>
          <p className="px-3 pt-1 pb-2 text-sm font-semibold text-gray-900 dark:text-white">{t("notifications")}</p>
          {items.length === 0
            ? <p className="flex items-center gap-2 px-3 py-3 text-sm text-gray-500"><CheckCircle2 className="size-4 text-emerald-600" />{t("noNotifications")}</p>
            : items.map((x) => (
              <Link key={x.key} href={x.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800">
                <x.icon className={`size-4 ${x.tone}`} /><span className="flex-1">{t(x.key as TKey)}</span><span className="num font-semibold">{x.n}</span>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const t = useT();
  const router = useRouter();
  const user = useCurrentUser();
  const logout = useAuth((s) => s.logout);
  const { open, setOpen, ref } = usePopover();
  if (!user) return null;
  const initials = user.name.replace(/\(.*?\)/g, "").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div ref={ref} className="relative ms-1">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label={user.name} className="flex items-center gap-3 rounded-full">
        <span className="grid size-11 place-items-center rounded-full bg-gray-900 text-sm font-semibold text-white dark:bg-white dark:text-gray-900">{initials}</span>
        <span className="hidden text-start leading-tight xl:block">
          <span className="block text-sm font-medium text-gray-800 dark:text-white">{user.name}</span>
          <span className="block text-xs text-gray-500">{t(`role_${user.role}` as TKey)}</span>
        </span>
      </button>
      {open && (
        <div role="menu" className={`${panel} w-56`}>
          <p className="px-3 py-2 text-sm font-medium text-gray-900 dark:text-white">{user.name}<span className="block text-xs font-normal text-gray-500">{t(`role_${user.role}` as TKey)}</span></p>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); logout(); router.replace("/login"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800">
            <LogOut className="size-4" />{t("switchUser")}
          </button>
        </div>
      )}
    </div>
  );
}
