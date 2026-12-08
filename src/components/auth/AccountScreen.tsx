"use client";
import { CloudOff, LogIn, Mail, Scissors, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Form";
import { useT } from "@/lib/i18n";
import { useAccount } from "@/lib/cloud";
import { supabase } from "@/lib/supabase";
import { useSettings } from "@/lib/shop";

const inputCls = "h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-base md:text-sm focus:border-brand-300 focus:ring-4 focus:ring-brand-500/10 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white";

/** One-time sign-in per phone to the shop's cloud account. Staff then pick their name and PIN as before. */
export function AccountScreen() {
  const t = useT();
  const status = useAccount((s) => s.status);
  const shopName = useSettings((s) => s.shop.name);
  const [mode, setMode] = useState<"signIn" | "create">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const auth = supabase().auth;
      if (mode === "signIn") {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) toast.error(error.message.includes("confirm") ? t("acc_checkEmail") : t("acc_wrong"));
      } else {
        const { data, error } = await auth.signUp({ email: email.trim(), password });
        if (error) toast.error(error.message);
        else if (!data.session) { setSent(true); setMode("signIn"); } // email confirmation is switched on
      }
    } catch { toast.error(t("acc_failed")); }
    finally { setBusy(false); }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="mb-5 flex flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-gray-900 text-white dark:bg-white dark:text-gray-900"><Scissors className="size-7" /></span>
          <h1 className="mt-3 text-xl font-semibold text-gray-900 dark:text-white">{shopName}</h1>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t("acc_title")}</p>
          <p className="mt-1 text-sm text-gray-500">{t("acc_hint")}</p>
        </div>

        {status === "error" ? (
          <div className="space-y-4 text-center">
            <CloudOff className="mx-auto size-10 text-gray-400" />
            <p className="text-sm text-gray-700 dark:text-gray-200">{t("acc_failed")}</p>
            <Button className="w-full" onClick={() => location.reload()}>{t("acc_retry")}</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            {sent && <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><Mail className="mt-0.5 size-5 shrink-0" />{t("acc_checkEmail")}</p>}
            <label className="block space-y-1">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{t("acc_email")}</span>
              <input type="email" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{t("acc_password")}</span>
              <input type="password" required minLength={6} dir="ltr" autoComplete={mode === "signIn" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
            </label>
            <Button type="submit" className="w-full" loading={busy || status === "loading"}>
              {mode === "signIn" ? <LogIn className="size-5" /> : <UserPlus className="size-5" />}{t(mode === "signIn" ? "acc_signIn" : "acc_create")}
            </Button>
            <button type="button" onClick={() => setMode(mode === "signIn" ? "create" : "signIn")} className="min-h-11 w-full rounded-xl text-sm font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
              {t(mode === "signIn" ? "acc_toCreate" : "acc_toSignIn")}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
