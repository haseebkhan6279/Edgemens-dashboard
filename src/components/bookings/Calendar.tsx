"use client";
import { Avatar } from "@/components/ui/PageHeader";
import { formatTime } from "@/lib/format";
import type { Booking, Db } from "@/lib/types";
import { addDays, CLOSE_H, OPEN_H, sameDay } from "./utils";

const HOUR_PX = 64;
const HOURS = Array.from({ length: CLOSE_H - OPEN_H }, (_, i) => OPEN_H + i);
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

function Block({ b, db, onClick, compact }: { b: Booking; db: Db; onClick: (b: Booking) => void; compact?: boolean }) {
  const s = new Date(b.start), e = new Date(b.end);
  const top = ((s.getHours() + s.getMinutes() / 60) - OPEN_H) * HOUR_PX;
  const height = Math.max(26, ((e.getTime() - s.getTime()) / 3600000) * HOUR_PX - 3);
  const w = db.workers.find((x) => x.id === b.workerId);
  const c = db.customers.find((x) => x.id === b.customerId);
  const svc = db.services.filter((x) => b.serviceIds.includes(x.id)).map((x) => x.name).join(", ");
  const faded = b.status === "cancelled" || b.status === "no_show";
  return (
    <button type="button" onClick={() => onClick(b)} title={`${c?.name} · ${svc}`}
      className={`absolute inset-x-1 overflow-hidden rounded-lg border-s-4 px-2 py-1 text-start text-xs shadow-sm transition hover:z-10 hover:shadow-md ${faded ? "opacity-45 line-through" : ""}`}
      style={{ top, height, borderColor: w?.color, background: `color-mix(in srgb, ${w?.color} 14%, var(--card-bg))` }}>
      <p className="truncate font-semibold text-gray-900 dark:text-white">{c?.name}</p>
      {!compact && height > 40 && <p className="num truncate text-gray-600 dark:text-gray-300">{formatTime(b.start)} · {svc}</p>}
    </button>
  );
}

function NowLine({ now }: { now: Date }) {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < OPEN_H || h > CLOSE_H) return null;
  return <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-rose-500" style={{ top: (h - OPEN_H) * HOUR_PX }}><span className="absolute -start-1 -top-[5px] size-2 rounded-full bg-rose-500" /></div>;
}

function Grid({ cols, header, body, now, showNow }: { cols: number; header: React.ReactNode; body: React.ReactNode; now: Date; showNow: (i: number) => boolean }) {
  return (
    <div className="overflow-x-auto [--card-bg:#fff] dark:[--card-bg:#101828]">
      <div className="min-w-[720px]">
        <div className="sticky top-0 z-10 grid border-b border-gray-100 bg-white dark:border-gray-800 dark:bg-gray-900" style={{ gridTemplateColumns: `56px repeat(${cols}, 1fr)` }}>
          <div />{header}
        </div>
        <div className="relative mt-3 grid" style={{ gridTemplateColumns: `56px repeat(${cols}, 1fr)` }}>
          <div>{HOURS.map((h) => <div key={h} className="num relative pe-2 text-end text-[11px] text-gray-400" style={{ height: HOUR_PX }}><span className="relative -top-2">{hourLabel(h)}</span></div>)}</div>
          {Array.from({ length: cols }, (_, i) => (
            <div key={i} className="relative border-s border-gray-100 dark:border-gray-800" style={{ height: HOURS.length * HOUR_PX }}>
              {HOURS.map((h) => <div key={h} className="border-b border-dashed border-gray-100 dark:border-gray-800" style={{ height: HOUR_PX }} />)}
              {showNow(i) && <NowLine now={now} />}
              {(body as React.ReactNode[])[i]}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DayCalendar({ db, day, now, onSelect }: { db: Db; day: Date; now: Date; onSelect: (b: Booking) => void }) {
  const workers = db.workers.filter((w) => w.active);
  const list = db.bookings.filter((b) => sameDay(new Date(b.start), day));
  return (
    <Grid cols={workers.length} now={now} showNow={() => sameDay(day, now)}
      header={workers.map((w) => (
        <div key={w.id} className="flex items-center gap-2 border-s border-gray-100 px-3 py-3 dark:border-gray-800">
          <Avatar name={w.name} color={w.color} size={32} />
          <div className="min-w-0"><p className="truncate text-sm font-medium text-gray-900 dark:text-white">{w.name}</p><p className="num text-xs text-gray-500">{list.filter((b) => b.workerId === w.id).length} bookings</p></div>
        </div>
      ))}
      body={workers.map((w) => list.filter((b) => b.workerId === w.id).map((b) => <Block key={b.id} b={b} db={db} onClick={onSelect} />))}
    />
  );
}

export function WeekCalendar({ db, weekStart, now, onSelect, onPickDay }: { db: Db; weekStart: Date; now: Date; onSelect: (b: Booking) => void; onPickDay: (d: Date) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <Grid cols={7} now={now} showNow={(i) => sameDay(days[i], now)}
      header={days.map((d) => {
        const today = sameDay(d, now);
        return (
          <button key={d.toISOString()} type="button" onClick={() => onPickDay(d)} className="flex flex-col items-center border-s border-gray-100 py-2 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5">
            <span className="text-xs text-gray-500">{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
            <span className={`num grid size-8 place-items-center rounded-full text-sm font-semibold ${today ? "bg-brand-500 text-white" : "text-gray-900 dark:text-white"}`}>{d.getDate()}</span>
          </button>
        );
      })}
      body={days.map((d) => db.bookings.filter((b) => sameDay(new Date(b.start), d)).map((b) => <Block key={b.id} b={b} db={db} onClick={onSelect} compact />))}
    />
  );
}
