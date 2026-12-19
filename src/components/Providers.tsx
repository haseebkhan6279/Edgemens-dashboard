"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster, toast } from "sonner";
import { useUi } from "@/store/ui";
import { useSettings } from "@/lib/shop";
import { useAuth } from "@/store/auth";
import { ConfirmHost } from "@/components/ui/Confirm";
import { flushOutbox, resetCache, syncNow } from "@/lib/api";
import { startAccount, useAccount, watchSettings } from "@/lib/cloud";
import { useOutbox } from "@/store/outbox";
import { tEn } from "@/lib/i18n";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  const theme = useUi((s) => s.theme);
  const lang = useUi((s) => s.lang);

  useEffect(() => { useUi.persist.rehydrate(); useSettings.persist.rehydrate(); useAuth.persist.rehydrate(); }, []);
  // Cloud: sign-in state, settings sync, and a gentle background sync (on open, every 20s, on focus, when back online).
  useEffect(() => {
    startAccount();
    const unSettings = watchSettings();
    let shop = useAccount.getState().shopId;
    const unAccount = useAccount.subscribe((a) => {
      if (a.shopId === shop) return;
      shop = a.shopId; resetCache(); client.invalidateQueries({ queryKey: ["db"] });
    });
    const tick = () => { if (document.visibilityState === "visible") syncNow(client).catch(() => {}); };
    const timer = setInterval(tick, 20000);
    addEventListener("focus", tick); addEventListener("online", tick);
    return () => { unSettings(); unAccount(); clearInterval(timer); removeEventListener("focus", tick); removeEventListener("online", tick); };
  }, [client]);
  // Push sales queued while offline as soon as the connection is back (and once on start-up).
  useEffect(() => {
    const sync = async () => {
      if (!navigator.onLine || !useOutbox.getState().pending.length) return;
      const id = toast.loading(tEn("syncing"));
      const n = await flushOutbox();
      toast.success(`${tEn("synced")} (${n})`, { id });
    };
    sync();
    addEventListener("online", sync);
    return () => removeEventListener("online", sync);
  }, []);
  useEffect(() => {
    const h = document.documentElement;
    h.classList.toggle("dark", theme === "dark");
    h.lang = lang; h.dir = lang === "ur" ? "rtl" : "ltr";
  }, [theme, lang]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") { navigator.serviceWorker.register("/sw.js").catch(() => {}); return; }
    // Dev: a worker left over from a production run on this origin would serve stale /_next/static chunks
    // (dev chunk names don't change), causing hydration mismatches. Remove it and its caches, then reload once.
    navigator.serviceWorker.getRegistrations().then(async (regs) => {
      if (!regs.length) return;
      await Promise.all(regs.map((r) => r.unregister()));
      await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
      location.reload();
    });
  }, []);

  return (
    <QueryClientProvider client={client}>
      {children}
      <ConfirmHost />
      {/* Big, plain confirmations ("Sale saved ✓") that are easy to read at a glance. */}
      <Toaster position="top-center" richColors closeButton theme={theme} duration={4000} mobileOffset={{ top: "calc(var(--safe-top) + 16px)" }}
        toastOptions={{ classNames: { toast: "!rounded-2xl !px-5 !py-4 !text-sm !gap-3 !shadow-lift", title: "!text-sm !font-semibold", description: "!text-sm", actionButton: "!h-10 !rounded-lg !px-4 !text-sm !font-semibold", icon: "!size-6" } }} />
    </QueryClientProvider>
  );
}
