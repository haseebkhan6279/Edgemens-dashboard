"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PaymentMethod, Role } from "./types";

export interface ShopProfile {
  name: string; address: string; phone: string; logoUrl?: string;
  openTime: string; closeTime: string; closedDay: number | null; // 0 = Sunday
  receiptFooter: string; receiptShowAddress: boolean;
  taxPct: number; maxDiscountPct: number; loyaltyPer100: number; defaultCommissionPct: number;
}
export interface ShopAccount { method: Extract<PaymentMethod, "jazzcash" | "easypaisa" | "bank">; title: string; number: string; iban?: string; bank?: string }
/** readOnly: sees everything like an owner, but cannot change or delete anything. */
export interface AppUser { id: string; name: string; role: Role; pin: string; workerId?: string; active: boolean; readOnly?: boolean }

const DEFAULT_SHOP: ShopProfile = {
  name: "Beauty Edge Mens Saloon",
  address: "Shop 12, Main Boulevard, Gulberg III, Lahore",
  phone: "0300-1234567",
  openTime: "10:00", closeTime: "23:00", closedDay: null,
  receiptFooter: "Shukriya! Dobara tashreef laaiye.", receiptShowAddress: true,
  taxPct: 0, maxDiscountPct: 30, loyaltyPer100: 1, defaultCommissionPct: 40,
};
const DEFAULT_ACCOUNTS: ShopAccount[] = [
  { method: "jazzcash", title: "Muhammad Rafiq", number: "0300-1234567" },
  { method: "easypaisa", title: "Muhammad Rafiq", number: "0345-7654321" },
  { method: "bank", title: "Beauty Edge Mens Saloon", number: "0123-4567890-01", iban: "PK36MEZN0001230104567890", bank: "Meezan Bank" },
];
/** Demo logins. PINs are a convenience lock for a shared shop phone, not real security: with Supabase, use Auth + RLS. */
export const DEFAULT_USERS: AppUser[] = [
  { id: "u1", name: "Subhan", role: "owner", pin: "1234", active: true },
  { id: "u2", name: "Umer", role: "manager", pin: "2222", active: true },
  { id: "u3", name: "Bilal (Cashier)", role: "cashier", pin: "3333", active: true },
  { id: "u4", name: "Ustad Rafiq", role: "worker", pin: "4444", workerId: "w1", active: true },
  { id: "u5", name: "Shahid Hussain", role: "worker", pin: "5555", workerId: "w2", active: true },
  { id: "u6", name: "Inam Hussain", role: "owner", pin: "6666", active: true, readOnly: true },
];

/**
 * One-time update of a shop's saved users (on this phone or from the cloud): the owner is Subhan, the manager
 * Umer, and Inam Hussain is added as a view-only owner. Runs only while Inam is missing, so later renames stay.
 */
export function withShopStaff(users: AppUser[]): AppUser[] {
  if (users.some((u) => u.id === "u6")) return users;
  const named = users.map((u) =>
    u.id === "u1" && u.name === "Owner" ? { ...u, name: "Subhan" }
    : u.id === "u2" && u.role === "manager" ? { ...u, name: "Umer" } : u);
  return [...named, DEFAULT_USERS.find((u) => u.id === "u6")!];
}

/** Users whose PIN is still the publicly known demo PIN (anyone could guess it). */
export const usersWithDemoPin = (users: AppUser[]) =>
  users.filter((u) => u.active && DEFAULT_USERS.some((d) => d.pin === u.pin));

interface SettingsState {
  shop: ShopProfile; accounts: ShopAccount[]; users: AppUser[];
  setShop: (p: Partial<ShopProfile>) => void;
  setAccounts: (a: ShopAccount[]) => void;
  saveUser: (u: AppUser) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(persist((set) => ({
  shop: DEFAULT_SHOP, accounts: DEFAULT_ACCOUNTS, users: DEFAULT_USERS,
  setShop: (p) => set((s) => ({ shop: { ...s.shop, ...p } })),
  setAccounts: (accounts) => set({ accounts }),
  saveUser: (u) => set((s) => ({ users: s.users.some((x) => x.id === u.id) ? s.users.map((x) => (x.id === u.id ? u : x)) : [...s.users, u] })),
  reset: () => set({ shop: DEFAULT_SHOP, accounts: DEFAULT_ACCOUNTS, users: DEFAULT_USERS }),
}), {
  name: "cutting-settings", skipHydration: true,
  merge: (saved, current) => { const s = { ...current, ...(saved as Partial<SettingsState>) }; return { ...s, users: withShopStaff(s.users) }; },
}));

/** Read-through view of the current shop profile for non-React code (receipts, exports, messages). */
export const SHOP = new Proxy({} as ShopProfile, { get: (_, k: string) => useSettings.getState().shop[k as keyof ShopProfile] });
