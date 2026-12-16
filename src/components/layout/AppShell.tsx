"use client";
import { motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useAuthHydrated } from "@/store/auth";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { canAccess, HOME } from "@/lib/permissions";
import { Button } from "@/components/ui/Form";
import { useT } from "@/lib/i18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Card";
import { useUi } from "@/store/ui";
import { useAccount } from "@/lib/cloud";
import { BottomNav } from "./BottomNav";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

const mainCls = "mx-auto max-w-[1536px] px-4 pt-4 pb-[calc(168px+env(safe-area-inset-bottom))] md:px-6 lg:pb-10";

/** Reads the URL, so it lives inside Suspense (required for dynamic routes with cacheComponents). */
function PageTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  const hydrated = useAuthHydrated();
  const user = useCurrentUser();
  const account = useAccount((s) => s.status);
  const signedOut = account === "signedOut" || account === "error";
  useEffect(() => { if (hydrated && (!user || signedOut)) router.replace("/login"); }, [hydrated, user, signedOut, router]);
  if (!hydrated || !user || signedOut || account === "loading") return <main className={mainCls}><Skeleton className="h-40 w-full rounded-2xl" /></main>;
  if (!canAccess(user.role, path)) return <main className={mainCls}><EmptyState title={t("noAccess")} action={<Button onClick={() => router.replace(HOME[user.role])}>{t("goTo", { page: t(HOME[user.role] === "/workers" ? "workers" : "dashboard") })}</Button>} /></main>;
  return (
    <motion.main key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: "easeOut" }} className={mainCls}>
      {children}
    </motion.main>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const collapsed = useUi((s) => s.sidebarCollapsed);
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Suspense><Sidebar /></Suspense>
      <div className={`transition-[padding] duration-300 ${collapsed ? "lg:ps-[88px]" : "lg:ps-[272px]"}`}>
        <Header />
        <Suspense fallback={<main className={mainCls}>{children}</main>}>
          <PageTransition>{children}</PageTransition>
        </Suspense>
      </div>
      <Suspense><BottomNav /></Suspense>
    </div>
  );
}
