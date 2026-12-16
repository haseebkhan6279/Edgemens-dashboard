import { Coffee, Crown, Droplets, Flame, Home, Lightbulb, MoreHorizontal, Package, Users, Wifi, Wrench, type LucideIcon } from "lucide-react";
import type { ExpenseCategory } from "@/lib/types";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ["rent", "electricity", "gas", "water", "internet", "supplies", "salaries", "maintenance", "tea_misc", "other"];
export const CAT_ICON: Record<ExpenseCategory, LucideIcon> = {
  rent: Home, electricity: Lightbulb, gas: Flame, water: Droplets, internet: Wifi, supplies: Package,
  salaries: Users, maintenance: Wrench, tea_misc: Coffee, other: MoreHorizontal, owner_took: Crown,
};
