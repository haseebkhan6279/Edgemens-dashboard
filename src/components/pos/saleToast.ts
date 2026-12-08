import { toast } from "sonner";
import { confirmAsk } from "@/components/ui/Confirm";
import { formatPKR } from "@/lib/format";
import type { Translator } from "@/lib/i18n";
import type { Sale } from "@/lib/types";

/** Big "Sale saved ✓ Rs 500" message with an Undo that cancels the sale (after a plain-words check). */
export function saleSavedToast(t: Translator, sale: Sale, voidSale: (id: string) => void, extra?: string) {
  toast.success(`${t("saleSaved")} ${formatPKR(sale.total)}`, {
    description: [sale.receiptNo, extra].filter(Boolean).join(" · "),
    duration: 8000,
    action: {
      label: t("undo"),
      onClick: async () => {
        if (!(await confirmAsk({ title: t("askVoidSale"), body: `${sale.receiptNo} · ${formatPKR(sale.total)}`, yes: t("yesDelete") }))) return;
        voidSale(sale.id);
        toast(t("saleVoided"));
      },
    },
  });
}
