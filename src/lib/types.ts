export type ID = string;
export type PaymentMethod = "cash" | "jazzcash" | "easypaisa" | "bank" | "card";
export const PAYMENT_METHODS: PaymentMethod[] = ["cash", "jazzcash", "easypaisa", "bank", "card"];
export type ServiceCategory = "hair" | "beard" | "facial" | "color" | "package";
export type BookingStatus = "booked" | "in_progress" | "completed" | "cancelled" | "no_show";
export type PaymentStatus = "paid" | "partial" | "udhaar";
export type VerificationStatus = "not_required" | "pending" | "verified" | "rejected";
export type CustomerTag = "vip" | "regular" | "new";
export type Role = "owner" | "manager" | "cashier" | "worker";
export type SalaryType = "fixed" | "commission" | "fixed_commission";
export type ExpenseCategory =
  | "rent" | "electricity" | "gas" | "water" | "internet" | "supplies"
  | "salaries" | "maintenance" | "tea_misc" | "other"
  /** Money the owner takes out of the shop for themselves: lowers the cash, but is not a shop expense. */
  | "owner_took";

export interface Customer {
  id: ID; name: string; phone: string; whatsapp: string; gender: "male" | "female";
  dob?: string; preferredWorkerId?: ID; notes?: string; photoUrl?: string;
  tag: CustomerTag; createdAt: string;
  /** Worked out from sales and loyalty coupons (see derive.ts); openingPoints is the stored starting value. */
  loyaltyPoints: number; openingPoints?: number;
}
export interface Worker {
  id: ID; name: string; phone: string; cnic: string; role: string; joinedAt: string;
  salaryType: SalaryType; fixedSalary: number; commissionPct: number; active: boolean; color: string;
}
export interface Service {
  id: ID; name: string; nameUr: string; category: ServiceCategory; price: number;
  durationMin: number; commissionType: "percent" | "fixed"; commissionValue: number;
  includes?: ID[]; // packages
}
export interface Booking {
  id: ID; customerId: ID; workerId: ID; serviceIds: ID[]; start: string; end: string;
  status: BookingStatus; walkIn: boolean;
  /** Set when the booking was charged at the POS; completed without it = income not yet recorded. */
  saleId?: ID;
}
export interface SalePayment {
  method: PaymentMethod; amount: number; tid?: string; verification: VerificationStatus;
  proofUrl?: string; at?: string; // at: when received (recoveries come later than the sale)
}
export interface SaleItem { serviceId?: ID; productId?: ID; name: string; qty: number; price: number; workerId: ID; commission: number; /** This worker's tip (when several workers serve one customer). */ tip?: number }
export type VisitType = "new" | "repeat";
export interface Sale {
  id: ID; receiptNo: string; customerId?: ID; items: SaleItem[]; subtotal: number; discount: number; tax?: number; couponCode?: string;
  total: number; paid: number; payments: SalePayment[]; status: PaymentStatus; createdAt: string;
  /** Loyalty points this sale earned (fixed when the sale is made). */
  points?: number;
  /** Tip the customer gave; it goes in full to the worker who did the work. */
  tip?: number;
  /** What the manager answered when no earlier visit was on record. Earlier visits always win (see visitTypes). */
  visit?: VisitType;
}
export interface Expense {
  id: ID; category: ExpenseCategory; amount: number; date: string; method: PaymentMethod;
  note?: string; recurring: boolean; receiptUrl?: string;
}
export interface Product {
  id: ID; name: string; sku: string; lowStockAt: number; purchasePrice: number; salePrice: number;
  /** Worked out from stock moves (see derive.ts); openingStock is the stored starting value. */
  stock: number; openingStock?: number;
}
export interface Db {
  /** Data format version (see migrate in api.ts). */
  v?: number;
  customers: Customer[]; workers: Worker[]; services: Service[]; bookings: Booking[];
  sales: Sale[]; expenses: Expense[]; products: Product[];
  attendance: Attendance[]; leaves: Leave[]; advances: Advance[]; payouts: Payout[];
  recurring: RecurringExpense[]; stockMoves: StockMove[]; cashClosings: CashClosing[];
  coupons: Coupon[]; campaigns: Campaign[];
  /** Cash in the drawer when the shop opened, one per day (older saved data may not have the list). */
  openings?: Opening[];
}
export interface Opening { id: ID; date: string /* yyyy-mm-dd */; amount: number; setAt: string }

export interface Attendance { id: ID; workerId: ID; date: string /* yyyy-mm-dd */; checkIn?: string; checkOut?: string }
export type LeaveType = "casual" | "sick" | "unpaid";
export interface Leave { id: ID; workerId: ID; from: string; to: string; type: LeaveType; reason?: string }
export interface Advance { id: ID; workerId: ID; amount: number; date: string; note?: string; payoutId?: ID; method?: PaymentMethod }
export interface Payout {
  id: ID; workerId: ID; periodStart: string; periodEnd: string;
  fixed: number; commission: number; advances: number; net: number; paidAt: string; method: PaymentMethod;
}

export interface RecurringExpense { id: ID; category: ExpenseCategory; amount: number; dayOfMonth: number; note?: string; active: boolean }
export type StockMoveType = "purchase" | "sale" | "use" | "adjust";
export interface StockMove { id: ID; productId: ID; type: StockMoveType; qty: number /* + in, − out */; unitCost?: number; date: string; note?: string }

export interface CashClosing { id: ID; date: string /* yyyy-mm-dd */; opening: number; expected: number; counted: number; note?: string; closedAt: string }

/** Discount code redeemable at the POS. customerId set = personal (birthday / loyalty) coupon. */
export interface Coupon {
  id: ID; code: string; kind: "pct" | "flat"; value: number; minSpend?: number; expiresAt?: string;
  maxUses?: number; active: boolean; customerId?: ID; source: "manual" | "birthday" | "loyalty" | "winback"; createdAt: string;
  /** Worked out from sales that used the code (see derive.ts); openingUsed is the stored starting value. */
  used: number; openingUsed?: number;
  /** Loyalty points the customer gave up for this coupon. */
  pointsSpent?: number;
}
export type Segment = "all" | "inactive" | "vip" | "new" | "birthday" | "udhaar" | "loyal";
/** A WhatsApp broadcast: messages are sent one by one through wa.me, sentTo tracks progress. */
export interface Campaign { id: ID; name: string; segment: Segment; message: string; couponCode?: string; audience: ID[]; sentTo: ID[]; createdAt: string }
