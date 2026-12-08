"use client";
import { Copy, Scissors, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button, Segmented } from "@/components/ui/Form";
import { useT } from "@/lib/i18n";
import { SHOP, useSettings, type ShopAccount } from "@/lib/shop";
import { METHOD_ICON } from "@/components/pos/PaymentSheet";

const accountText = (a: ShopAccount) => [`${a.method === "bank" ? a.bank : a.method === "jazzcash" ? "JazzCash" : "Easypaisa"}`, `Title: ${a.title}`, `${a.method === "bank" ? "A/C" : "Number"}: ${a.number}`, a.iban ? `IBAN: ${a.iban}` : ""].filter(Boolean).join("\n");
const allText = (accounts: ShopAccount[]) => `${SHOP.name} – Payment details\n\n${accounts.map(accountText).join("\n\n")}\n\nPlease send the screenshot + TID after paying. Shukriya!`;

/** Shareable "Pay Us" card. The QR encodes the account details text (scan → copy). */
export function PayUsCard() {
  const t = useT();
  const ACCOUNTS = useSettings((s) => s.accounts);
  const shopName = useSettings((s) => s.shop.name);
  const [sel, setSel] = useState<ShopAccount["method"]>("jazzcash");
  const acc = ACCOUNTS.find((a) => a.method === sel) ?? ACCOUNTS[0];
  const copy = async (v: string) => { await navigator.clipboard.writeText(v); toast.success(t("copied")); };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: SHOP.name, text: allText(ACCOUNTS) }); } catch { /* dismissed */ } }
    else window.open(`https://wa.me/?text=${encodeURIComponent(allText(ACCOUNTS))}`, "_blank");
  };
  const Icon = METHOD_ICON[sel];
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Segmented label={t("method")} value={sel} onChange={setSel} options={ACCOUNTS.map((a) => ({ value: a.method, label: t(a.method) }))} />
      <Card className="overflow-hidden">
        <div className={`relative bg-gradient-to-br p-6 text-white ${sel === "jazzcash" ? "from-rose-500 to-red-700" : sel === "easypaisa" ? "from-emerald-500 to-green-700" : "from-brand-500 to-violet-700"}`}>
          <span aria-hidden className="absolute -end-10 -top-10 size-40 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/20"><Scissors className="size-5" /></span>
            <div><p className="font-semibold">{shopName}</p><p className="text-xs text-white/80">{t("payUsTitle")} {t(sel)}</p></div>
            <Icon className="ms-auto size-7 opacity-80" />
          </div>
          <div className="relative mt-5 flex items-center gap-5">
            <div className="rounded-2xl bg-white p-2.5"><QRCodeSVG value={accountText(acc)} size={120} level="M" /></div>
            <div className="min-w-0 space-y-2 text-sm" dir="ltr">
              <p className="text-white/75">{acc.title}</p>
              <p className="num text-xl font-bold tracking-wide">{acc.number}</p>
              {acc.iban && <p className="num text-xs break-all text-white/85">{acc.iban}</p>}
              {acc.bank && <p className="text-xs text-white/85">{acc.bank}</p>}
            </div>
          </div>
          <p className="relative mt-4 text-xs text-white/75">{t("scanToPay")}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 p-4">
          <Button variant="outline" onClick={() => copy(acc.iban ?? acc.number.replace(/-/g, ""))}><Copy className="size-4" />{t("copy")} {acc.iban ? "IBAN" : ""}</Button>
          <Button onClick={share}><Share2 className="size-4" />{t("share")}</Button>
        </div>
      </Card>
    </div>
  );
}
