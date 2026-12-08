import type { PaymentMethod } from "../types";

/**
 * Pluggable payment layer. Today every method is "manual" (customer pays, cashier
 * records TID + optional screenshot, owner verifies). Later, JazzCash / Easypaisa
 * merchant APIs implement the same interface and are registered in `providers`.
 */
export interface PaymentRequest { saleId: string; amount: number; customerPhone?: string; description?: string }
export interface PaymentResult {
  status: "pending_verification" | "verified" | "rejected" | "failed";
  providerRef?: string; // TID / merchant txn ref
  raw?: unknown;
}
export interface PaymentProvider {
  readonly method: PaymentMethod;
  readonly requiresTid: boolean;
  /** Start a payment (merchant API: MWALLET/OTC init; manual: no-op). */
  initiate(req: PaymentRequest & { tid?: string; proofUrl?: string }): Promise<PaymentResult>;
  /** Verify a payment (merchant API: inquiry call; manual: owner approval). */
  verify(providerRef: string): Promise<PaymentResult>;
}

class ManualProvider implements PaymentProvider {
  constructor(readonly method: PaymentMethod, readonly requiresTid: boolean) {}
  async initiate(req: PaymentRequest & { tid?: string }): Promise<PaymentResult> {
    if (this.requiresTid && !req.tid) return { status: "failed", raw: "TID required" };
    return { status: this.requiresTid ? "pending_verification" : "verified", providerRef: req.tid };
  }
  async verify(providerRef: string): Promise<PaymentResult> { return { status: "verified", providerRef }; }
}

export const providers: Record<PaymentMethod, PaymentProvider> = {
  cash: new ManualProvider("cash", false),
  card: new ManualProvider("card", false),
  jazzcash: new ManualProvider("jazzcash", true),   // swap for JazzCashMerchantProvider later
  easypaisa: new ManualProvider("easypaisa", true), // swap for EasypaisaMerchantProvider later
  bank: new ManualProvider("bank", true),
};
