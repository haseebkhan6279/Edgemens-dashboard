import { formatInTimeZone, TZ } from "./tz";
export { TZ };


/** "Rs 1,250" */
export function formatPKR(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rs ${Math.round(Math.abs(amount)).toLocaleString("en-PK")}`;
}

/** Compact for chart axes: Rs 1.2L / Rs 3.4K */
export function formatPKRShort(amount: number): string {
  const a = Math.abs(amount);
  if (a >= 100000) return `Rs ${(amount / 100000).toFixed(1)}L`;
  if (a >= 1000) return `Rs ${(amount / 1000).toFixed(1)}K`;
  return `Rs ${Math.round(amount)}`;
}

/** "08 Dec 2026" in Asia/Karachi */
export function formatDate(d: Date | string): string {
  return formatInTimeZone(new Date(d), { day: "2-digit", month: "short", year: "numeric" });
}

export function formatTime(d: Date | string): string {
  return formatInTimeZone(new Date(d), { hour: "numeric", minute: "2-digit", hour12: true });
}

/** 03001234567 -> 0300-1234567 */
export function formatPhone(p: string): string {
  const digits = p.replace(/\D/g, "");
  return digits.length === 11 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : p;
}

export const PK_PHONE_REGEX = /^03\d{2}-?\d{7}$/;

export function waLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "92");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
