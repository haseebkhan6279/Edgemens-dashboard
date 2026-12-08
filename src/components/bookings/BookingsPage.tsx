"use client";
import { useMainAction } from "@/store/mainAction";
import { ChevronLeft, ChevronRight, Plus, CalendarPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Card, Skeleton } from "@/components/ui/Card";
import { Button, Segmented } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDb } from "@/lib/api";
import { scopeDb, useCurrentUser } from "@/lib/useCurrentUser";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Booking } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { BookingForm } from "./BookingForm";
import { DayCalendar, WeekCalendar } from "./Calendar";
import { DateStrip, MobileTimeline } from "./MobileTimeline";
import { addDays, startOfDay, startOfWeek } from "./utils";
import { WalkInQueue } from "./WalkInQueue";

type Mode = "calendar" | "queue";
type View = "day" | "week";

export function BookingsPage() {
  const t = useT();
  const params = useSearchParams();
  const user = useCurrentUser();
  const isWorker = user?.role === "worker";
  const db = scopeDb(useDb().data, isWorker ? user?.workerId : null);
  const now = useNow();
  const [mode, setMode] = useState<Mode>("calendar");
  const [view, setView] = useState<View>("day");
  const [picked, setDay] = useState<Date | null>(null);
  const day = picked ?? (now ? startOfDay(now) : null);
  const [formOpenState, setFormOpen] = useState(false);
  const [urlHandled, setUrlHandled] = useState(false);
  const fromUrl = params.get("new") === "1" && !urlHandled;
  const formOpen = formOpenState || fromUrl;
  const [editing, setEditing] = useState<Booking>();
  const [defaultsState, setDefaults] = useState<{ customerId?: string }>();
  const defaults = fromUrl ? { customerId: params.get("customer") ?? undefined } : defaultsState;
  const onFormOpenChange = (o: boolean) => { setFormOpen(o); if (!o) setUrlHandled(true); };

  const customerDefault = defaults?.customerId;
  const formDefaults = useMemo(() => ({ customerId: customerDefault, date: day && now && day > now ? new Date(day.getTime() + 11 * 3600000) : undefined }), [customerDefault, day, now]);
  const select = (b: Booking) => { setEditing(b); setFormOpen(true); };
  useMainAction(t("newBooking"), CalendarPlus, () => { setEditing(undefined); setDefaults(undefined); setFormOpen(true); });
  const shift = (n: number) => day && setDay(addDays(day, view === "week" ? n * 7 : n));

  return (
    <div className="space-y-4">
      <PageHeader title={t("bookings")}
        actions={<span className="hidden lg:block"><Button onClick={() => { setEditing(undefined); setDefaults(undefined); setFormOpen(true); }}><Plus className="size-4" />{t("newBooking")}</Button></span>} />
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ value: "calendar", label: t("calendar") }, { value: "queue", label: t("queue") }]} />

      {!db || !now || !day ? <Skeleton className="h-[480px] w-full rounded-2xl" /> : mode === "queue" ? <WalkInQueue db={db} now={now} /> : (
        <>
          {/* Mobile: date strip + timeline */}
          <div className="space-y-4 lg:hidden">
            <DateStrip db={db} day={day} now={now} onPick={setDay} />
            <p className="num text-sm font-medium text-gray-600 dark:text-gray-300">{formatDate(day)}</p>
            <MobileTimeline db={db} day={day} onSelect={select} />
          </div>

          {/* Desktop: calendar */}
          <Card className="hidden overflow-hidden lg:block">
            <div className="flex items-center gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
              <div className="flex">
                <button type="button" aria-label="Previous" onClick={() => shift(-1)} className="grid size-10 place-items-center rounded-s-xl border border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5"><ChevronLeft className="size-4 rtl:rotate-180" /></button>
                <button type="button" aria-label="Next" onClick={() => shift(1)} className="grid size-10 place-items-center rounded-e-xl border border-s-0 border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5"><ChevronRight className="size-4 rtl:rotate-180" /></button>
              </div>
              <Button variant="outline" onClick={() => setDay(startOfDay(now))}>{t("today")}</Button>
              <h2 className="num font-semibold text-gray-900 dark:text-white">
                {view === "day" ? formatDate(day) : `${formatDate(startOfWeek(day))} – ${formatDate(addDays(startOfWeek(day), 6))}`}
              </h2>
              <div className="ms-auto"><Segmented label="View" value={view} onChange={setView} options={[{ value: "day", label: t("dayView") }, { value: "week", label: t("weekView") }]} /></div>
            </div>
            <div className="max-h-[calc(100dvh-260px)] overflow-y-auto">
              {view === "day"
                ? <DayCalendar db={db} day={day} now={now} onSelect={select} />
                : <WeekCalendar db={db} weekStart={startOfWeek(day)} now={now} onSelect={select} onPickDay={(d) => { setDay(d); setView("day"); }} />}
            </div>
          </Card>
        </>
      )}
      <BookingForm open={formOpen} onOpenChange={onFormOpenChange} booking={fromUrl ? undefined : editing} defaults={formDefaults} />
    </div>
  );
}
