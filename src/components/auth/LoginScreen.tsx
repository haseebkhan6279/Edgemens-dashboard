"use client";
import { motion } from "framer-motion";
import { Delete, Scissors } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/PageHeader";
import { useT, type TKey } from "@/lib/i18n";
import { HOME } from "@/lib/permissions";
import { useSettings, usersWithDemoPin, type AppUser } from "@/lib/shop";
import { cloudEnabled } from "@/lib/supabase";
import { useAuth } from "@/store/auth";
import { useUi, useUiHydrated } from "@/store/ui";
import { Languages, Loader2 } from "lucide-react";
import { AccountScreen } from "./AccountScreen";
import { useAccount } from "@/lib/cloud";

export function LoginScreen() {
  const t = useT();
  const router = useRouter();
  const all = useSettings((s) => s.users);
  const users = all.filter((u) => u.active);
  const shopName = useSettings((s) => s.shop.name);
  const login = useAuth((s) => s.login);
  const [sel, setSel] = useState<AppUser | null>(null);
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(0);
  const uiReady = useUiHydrated();
  const langChosen = useUi((s) => s.langChosen);
  const chooseLang = useUi((s) => s.chooseLang);
  const account = useAccount((s) => s.status);

  const press = (d: string) => {
    if (!sel) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      if (next === sel.pin) {
        login(sel.id); router.replace(HOME[sel.role]);
        if (cloudEnabled && usersWithDemoPin([sel]).length) toast.warning(t(sel.role === "owner" ? "pinIsDemo" : "askOwnerPin"), { duration: 8000 });
      }
      else { setShake((n) => n + 1); toast.error(t("wrongPin")); setTimeout(() => setPin(""), 300); }
    }
  };

  // First launch: ask for the language before anything else, in both scripts, and remember it.
  if (uiReady && !langChosen) return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
      <div className="w-full max-w-sm space-y-6 rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-gray-900">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-gray-900 text-white dark:bg-white dark:text-gray-900"><Languages className="size-8" /></span>
        <div>
          <p className="font-urdu text-2xl leading-loose text-gray-900 dark:text-white" lang="ur" dir="rtl">اپنی زبان چنیں</p>
          <p className="text-lg font-semibold text-gray-900 dark:text-white">Choose your language</p>
        </div>
        <div className="grid gap-3">
          <button type="button" onClick={() => chooseLang("ur")} lang="ur" dir="rtl" className="font-urdu min-h-16 rounded-2xl bg-gray-900 text-2xl leading-loose font-semibold text-white active:scale-[0.98] dark:bg-white dark:text-gray-900">اردو</button>
          <button type="button" onClick={() => chooseLang("en")} className="min-h-16 rounded-2xl border-2 border-gray-200 text-xl font-semibold text-gray-900 active:scale-[0.98] dark:border-gray-700 dark:text-white">English</button>
        </div>
      </div>
    </main>
  );

  // With the cloud on, the phone first signs in to the shop account (once); then staff pick name + PIN.
  if (account === "loading") return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-gray-50 text-gray-500 dark:bg-gray-950">
      <Loader2 className="size-8 animate-spin" /><span className="text-sm">{t("acc_connecting")}</span>
    </main>
  );
  if (account === "signedOut" || account === "error") return <AccountScreen />;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
      <div className="w-full max-w-sm rounded-3xl bg-white/95 p-6 shadow-2xl backdrop-blur dark:bg-gray-900/95">
        <div className="mb-5 flex flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-gray-900 text-white dark:bg-white dark:text-gray-900"><Scissors className="size-7" /></span>
          <h1 className="mt-3 text-xl font-semibold text-gray-900 dark:text-white">{shopName}</h1>
          <p className="text-sm text-gray-500">{sel ? t("enterPin") : t("whoIsThis")}</p>
        </div>

        {!sel ? (
          <ul className="grid grid-cols-2 gap-2">
            {users.map((u) => (
              <li key={u.id}>
                <button type="button" onClick={() => { setSel(u); setPin(""); }} className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-gray-200 p-3 transition hover:border-brand-300 hover:bg-brand-50 active:scale-95 dark:border-gray-700 dark:hover:bg-brand-500/10">
                  <Avatar name={u.name} size={40} />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{u.name}</span>
                  <span className="text-[11px] text-gray-500">{t(`role_${u.role}` as TKey)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div>
            <button type="button" onClick={() => setSel(null)} className="mx-auto mb-4 flex items-center gap-2 rounded-full bg-gray-100 py-1 ps-1 pe-3 text-sm dark:bg-gray-800">
              <Avatar name={sel.name} size={28} />{sel.name} · <span className="text-gray-500">{t("change")}</span>
            </button>
            <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.35 }} className="mb-5 flex justify-center gap-3" aria-label={`${pin.length} / 4`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className={`size-4 rounded-full transition ${i < pin.length ? "bg-brand-500 scale-110" : "bg-gray-200 dark:bg-gray-700"}`} />)}
            </motion.div>
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k) => k === "" ? <span key="blank" /> : (
                <button key={k} type="button" aria-label={k === "del" ? "Delete" : k} onClick={() => (k === "del" ? setPin(pin.slice(0, -1)) : press(k))}
                  className="num grid min-h-16 place-items-center rounded-2xl bg-gray-100 text-2xl font-semibold text-gray-900 transition hover:bg-gray-200 active:scale-95 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700">
                  {k === "del" ? <Delete className="size-6" /> : k}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* The demo PINs are only shown in the offline demo, never for a real shop on the cloud. */}
        {!cloudEnabled && <p className="mt-5 text-center text-xs text-gray-400">{t("demoPins")}</p>}
      </div>
    </main>
  );
}
