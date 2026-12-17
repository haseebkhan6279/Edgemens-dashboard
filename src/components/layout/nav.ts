import {
  BarChart3, BookOpen, History, CalendarClock, ContactRound, LayoutDashboard, Megaphone, Package, Receipt,
  Scissors, Settings, ShoppingCart, UsersRound, Wallet, type LucideIcon,
} from "lucide-react";
import type { TKey } from "@/lib/i18n";
import { SIMPLE_MODE } from "@/lib/simple";

export interface NavItem { href: string; label: TKey; icon: LucideIcon; group: "main" | "manage" | "system" }

const FULL_NAV: NavItem[] = [
  { href: "/", label: "dashboard", icon: LayoutDashboard, group: "main" },
  { href: "/pos", label: "pos", icon: ShoppingCart, group: "main" },
  { href: "/bookings", label: "bookings", icon: CalendarClock, group: "main" },
  { href: "/customers", label: "customers", icon: ContactRound, group: "main" },
  { href: "/payments", label: "payments", icon: Wallet, group: "main" },
  { href: "/services", label: "services", icon: Scissors, group: "manage" },
  { href: "/workers", label: "workers", icon: UsersRound, group: "manage" },
  { href: "/expenses", label: "expenses", icon: Receipt, group: "manage" },
  { href: "/inventory", label: "inventory", icon: Package, group: "manage" },
  { href: "/history", label: "history", icon: History, group: "main" },
  { href: "/ledger", label: "ledger", icon: BookOpen, group: "main" },
  { href: "/reports", label: "reports", icon: BarChart3, group: "system" },
  { href: "/marketing", label: "marketing", icon: Megaphone, group: "system" },
  { href: "/settings", label: "settings", icon: Settings, group: "system" },
];

/** Simple entry mode shows only these screens; the rest stay in the code. */
const SIMPLE_PATHS = ["/", "/history", "/customers", "/workers", "/expenses", "/ledger", "/settings"];
export const NAV: NavItem[] = SIMPLE_MODE ? FULL_NAV.filter((n) => SIMPLE_PATHS.includes(n.href)) : FULL_NAV;

export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));
