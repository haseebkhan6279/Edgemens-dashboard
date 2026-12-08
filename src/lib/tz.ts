export const TZ = "Asia/Karachi";

export function formatInTimeZone(d: Date, opts: Intl.DateTimeFormatOptions): string {
  // en-GB yields "08 Dec 2026"
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts }).format(d);
}

/** Calendar parts of a date as seen in Asia/Karachi. */
export function pktParts(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return {
    year: +get("year"), month: +get("month"), day: +get("day"),
    hour: +get("hour") % 24, weekday: get("weekday"),
    key: `${get("year")}-${get("month")}-${get("day")}`,
    monthKey: `${get("year")}-${get("month")}`,
  };
}
