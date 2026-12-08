"use client";
import { Cake, Check, Copy, Gift, Megaphone, MessageCircle, Plus, Send, TicketPercent } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card, Skeleton } from "@/components/ui/Card";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button, Chip, Field, Input, Segmented, Select, Textarea } from "@/components/ui/Form";
import { KpiCard } from "@/components/ui/KpiCard";
import { Avatar, PageHeader } from "@/components/ui/PageHeader";
import { uid, useDb, useMutations } from "@/lib/api";
import { formatDate, formatPKR, waLink } from "@/lib/format";
import { useT, type TKey } from "@/lib/i18n";
import { SEGMENTS, daysToBirthday, fillTemplate, isExpired, makeCode, segmentCustomers } from "@/lib/marketing";
import { SHOP } from "@/lib/shop";
import type { Campaign, Coupon, Customer, Db, Segment } from "@/lib/types";
import { useNow } from "@/lib/useNow";

type Tab = "campaigns" | "birthdays" | "loyalty" | "coupons";
const DAY = 86400000;
const plusDays = (now: Date, d: number) => new Date(now.getTime() + d * DAY).toISOString();
const phoneOf = (c: Customer) => c.whatsapp || c.phone;
const couponLabel = (c: Coupon) => (c.kind === "pct" ? `${c.value}%` : formatPKR(c.value));

export function MarketingPage() {
  const t = useT();
  const { data: db } = useDb();
  const now = useNow();
  const initial = useSearchParams().get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(initial && ["campaigns", "birthdays", "loyalty", "coupons"].includes(initial) ? initial : "campaigns");

  const kpi = useMemo(() => {
    if (!db || !now) return null;
    return {
      reach: db.campaigns.reduce((a, c) => a + c.sentTo.length, 0),
      active: db.coupons.filter((c) => c.active && !isExpired(c, now)).length,
      used: db.coupons.reduce((a, c) => a + c.used, 0),
      bdays: db.customers.filter((c) => { const d = daysToBirthday(c.dob, now); return d !== null && d <= 7; }).length,
    };
  }, [db, now]);

  return (
    <div className="space-y-4">
      <PageHeader title={t("marketing")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={t("reach")} value={String(kpi?.reach ?? 0)} icon={Megaphone} tone="blue" loading={!kpi} index={0} />
        <KpiCard label={t("activeCoupons")} value={String(kpi?.active ?? 0)} icon={TicketPercent} tone="violet" loading={!kpi} index={1} />
        <KpiCard label={t("redemptions")} value={String(kpi?.used ?? 0)} icon={Check} tone="green" loading={!kpi} index={2} />
        <KpiCard label={t("seg_birthday")} value={String(kpi?.bdays ?? 0)} icon={Cake} tone="orange" loading={!kpi} index={3} />
      </div>
      <Segmented label={t("marketing")} value={tab} onChange={setTab} options={[
        { value: "campaigns", label: t("mkCampaigns"), icon: MessageCircle }, { value: "birthdays", label: t("mkBirthdays"), icon: Cake },
        { value: "loyalty", label: t("mkLoyalty"), icon: Gift }, { value: "coupons", label: t("mkCoupons"), icon: TicketPercent },
      ]} />
      {!db || !now ? <Skeleton className="h-96 rounded-2xl" />
        : tab === "campaigns" ? <Campaigns db={db} now={now} />
        : tab === "birthdays" ? <Birthdays db={db} now={now} />
        : tab === "loyalty" ? <Loyalty db={db} now={now} />
        : <Coupons db={db} now={now} />}
    </div>
  );
}

/* ---------------- Campaigns ---------------- */

const DEFAULT_MSG = "Assalam-o-Alaikum {name}! {shop} par is hafte special offer. Code {code} dikhayen aur discount payen. 💈";

function Campaigns({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const open = db.campaigns.find((c) => c.id === openId);
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => setCreating(true)}><Plus className="size-4" />{t("newCampaign")}</Button></div>
      {!db.campaigns.length ? <Card><EmptyState title={t("newCampaign")} /></Card> : (
        <div className="grid gap-3 md:grid-cols-2">
          {db.campaigns.map((c) => {
            const pct = c.audience.length ? Math.round((c.sentTo.length / c.audience.length) * 100) : 0;
            return (
              <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className="text-start">
                <Card className="space-y-3 p-5 transition hover:shadow-lift">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"><MessageCircle className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-gray-900 dark:text-white">{c.name}</p>
                      <p className="text-xs text-gray-500">{t(`seg_${c.segment}` as TKey)} · {formatDate(c.createdAt)}{c.couponCode ? ` · ${c.couponCode}` : ""}</p>
                    </div>
                  </div>
                  <p className="line-clamp-2 text-sm text-gray-600 dark:text-gray-300">{c.message}</p>
                  <div>
                    <div className="num mb-1 flex justify-between text-xs text-gray-500"><span>{t("sent")} {c.sentTo.length}/{c.audience.length}</span><span>{pct}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("progress")}>
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}
      <BottomSheet open={creating} onOpenChange={setCreating} title={t("newCampaign")}>
        {creating && <CampaignForm db={db} now={now} onDone={(id) => { setCreating(false); setOpenId(id); }} />}
      </BottomSheet>
      <BottomSheet open={!!open} onOpenChange={(o) => !o && setOpenId(undefined)} title={open?.name ?? ""}>
        {open && <Sender db={db} campaign={open} />}
      </BottomSheet>
    </>
  );
}

function CampaignForm({ db, now, onDone }: { db: Db; now: Date; onDone: (id: string) => void }) {
  const t = useT();
  const { saveCampaign } = useMutations();
  const [name, setName] = useState("");
  const [segment, setSegment] = useState<Segment>("inactive");
  const [code, setCode] = useState(db.coupons.find((c) => c.active && !c.customerId && !isExpired(c, now))?.code ?? "");
  const [message, setMessage] = useState(DEFAULT_MSG);
  const counts = useMemo(() => Object.fromEntries(SEGMENTS.map((s) => [s, segmentCustomers(db, s, now).length])), [db, now]);
  const sample = db.customers[0];
  const usable = db.coupons.filter((c) => c.active && !c.customerId && !isExpired(c, now));
  const save = () => {
    const id = uid("cm");
    saveCampaign({ id, name: name.trim() || t(`seg_${segment}` as TKey), segment, message, couponCode: code || undefined, audience: segmentCustomers(db, segment, now).map((c) => c.id), sentTo: [], createdAt: new Date().toISOString() });
    onDone(id);
  };
  return (
    <div className="space-y-4">
      <Field label={t("campaignName")}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jumma offer" /></Field>
      <Field label={t("audience")}>
        <div className="flex flex-wrap gap-2">
          {SEGMENTS.map((s) => <Chip key={s} active={segment === s} onClick={() => setSegment(s)}>{t(`seg_${s}` as TKey)} <span className="num opacity-70">({counts[s]})</span></Chip>)}
        </div>
      </Field>
      <Field label={t("attachCoupon")}>
        <Select value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">{t("noCoupon")}</option>
          {usable.map((c) => <option key={c.id} value={c.code}>{c.code} · {couponLabel(c)}</option>)}
        </Select>
      </Field>
      <Field label={t("message")} hint={t("placeholders")}><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
      {sample && (
        <div className="rounded-2xl rounded-ss-sm bg-emerald-50 p-3 text-sm whitespace-pre-line text-gray-800 dark:bg-emerald-500/10 dark:text-gray-100">
          {fillTemplate(message, { name: sample.name, shop: SHOP.name, code, points: sample.loyaltyPoints })}
        </div>
      )}
      <Button className="min-h-11 w-full" disabled={!counts[segment] || !message.trim()} onClick={save}>
        <Send className="size-4" />{t("newCampaign")} · <span className="num">{counts[segment]}</span> {t("recipients")}
      </Button>
    </div>
  );
}

/** WhatsApp has no free bulk API: we open one prefilled chat at a time and track who has been messaged. */
function Sender({ db, campaign }: { db: Db; campaign: Campaign }) {
  const t = useT();
  const { markSent } = useMutations();
  const people = campaign.audience.map((id) => db.customers.find((c) => c.id === id)).filter((c): c is Customer => !!c);
  const pending = people.filter((c) => !campaign.sentTo.includes(c.id));
  const send = (c: Customer) => {
    window.open(waLink(phoneOf(c), fillTemplate(campaign.message, { name: c.name, shop: SHOP.name, code: campaign.couponCode, points: c.loyaltyPoints })), "_blank", "noopener");
    markSent(campaign.id, c.id);
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Button className="min-h-11" disabled={!pending.length} onClick={() => send(pending[0])}><Send className="size-4" />{t("sendNext")}{pending[0] ? ` · ${pending[0].name.split(" ")[0]}` : ""}</Button>
        <Button variant="outline" className="min-h-11" onClick={() => { navigator.clipboard?.writeText(people.map(phoneOf).join("\n")); toast.success(t("copied")); }}><Copy className="size-4" />{t("copyNumbers")}</Button>
      </div>
      <p className="num text-sm text-gray-500">{t("sent")} {campaign.sentTo.length}/{people.length}</p>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {people.map((c) => {
          const done = campaign.sentTo.includes(c.id);
          return (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={c.name} size={36} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</p><p className="num text-xs text-gray-500">{phoneOf(c)}</p></div>
              {done
                ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="size-4" />{t("sent")}</span>
                : <Button variant="outline" className="px-3 text-sm" onClick={() => send(c)}>{t("send")}</Button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------- Birthdays ---------------- */

function Birthdays({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { saveCoupon } = useMutations();
  const [gift, setGift] = useState(20);
  const list = useMemo(() => db.customers
    .map((c) => ({ c, d: daysToBirthday(c.dob, now) }))
    .filter((x): x is { c: Customer; d: number } => x.d !== null && x.d <= 30)
    .sort((a, b) => a.d - b.d), [db, now]);

  /** Reuses this year's birthday coupon if one was already issued, otherwise creates a personal one valid 14 days. */
  const wish = (c: Customer, d: number) => {
    let coupon = db.coupons.find((x) => x.source === "birthday" && x.customerId === c.id && !isExpired(x, now) && x.used === 0);
    if (!coupon) {
      coupon = { id: uid("cp"), code: makeCode("BDAY", c.name), kind: "pct", value: gift, maxUses: 1, used: 0, active: true, customerId: c.id, source: "birthday", expiresAt: plusDays(now, d + 14), createdAt: new Date().toISOString() };
      saveCoupon(coupon);
    }
    const msg = `🎂 ${d === 0 ? "Saalgirah mubarak" : "Advance saalgirah mubarak"} ${c.name.split(" ")[0]}! ${SHOP.name} ki taraf se aap ke liye ${gift}% off. Code: ${coupon.code} (${formatDate(coupon.expiresAt!)} tak)`;
    window.open(waLink(phoneOf(c), msg), "_blank", "noopener");
  };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold text-gray-900 dark:text-white">{t("upcomingBirthdays")}</h2>
        <label className="flex items-center gap-2 text-sm text-gray-500">{t("birthdayGift")}
          <Input type="number" min={0} max={100} className="num w-20" value={gift} onChange={(e) => setGift(Math.min(100, Math.max(0, +e.target.value)))} />
        </label>
      </div>
      {!list.length ? <EmptyState title={t("upcomingBirthdays")} /> : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {list.map(({ c, d }) => {
            const issued = db.coupons.some((x) => x.source === "birthday" && x.customerId === c.id && !isExpired(x, now));
            return (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <Avatar name={c.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900 dark:text-white">{c.name}</p>
                  <p className="text-xs text-gray-500">{formatDate(c.dob!).slice(0, 6)} · {d === 0 ? <b className="text-orange-600">{t("today")} 🎉</b> : d === 1 ? t("tomorrow") : t("inDays", { n: d })}{issued ? " · 🎁" : ""}</p>
                </div>
                <Button variant={d <= 1 ? "primary" : "outline"} className="px-3 text-sm" onClick={() => wish(c, d)}><Gift className="size-4" />{t("sendWish")}</Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ---------------- Loyalty ---------------- */

function Loyalty({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const [who, setWho] = useState<Customer>();
  const top = useMemo(() => [...db.customers].filter((c) => c.loyaltyPoints > 0).sort((a, b) => b.loyaltyPoints - a.loyaltyPoints).slice(0, 40), [db]);
  const max = top[0]?.loyaltyPoints ?? 1;
  return (
    <>
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-gray-900 dark:text-white">{t("mkLoyalty")}</h2>
          <p className="text-xs text-gray-500">{SHOP.loyaltyPer100} {t("points")} / Rs 100 · {t("pointsValue")}</p>
        </div>
        <ol className="space-y-1">
          {top.map((c, i) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-gray-50 dark:hover:bg-white/5">
              <span className="num w-6 text-center text-sm font-semibold text-gray-400">{i + 1}</span>
              <Avatar name={c.name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{c.name}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(c.loyaltyPoints / max) * 100}%` }} /></div>
              </div>
              <span className="num w-16 text-end text-sm font-semibold text-gray-900 dark:text-white">{c.loyaltyPoints}</span>
              <Button variant="outline" className="px-3 text-sm" disabled={c.loyaltyPoints < 50} onClick={() => setWho(c)}>{t("redeem")}</Button>
            </li>
          ))}
        </ol>
      </Card>
      <BottomSheet open={!!who} onOpenChange={(o) => !o && setWho(undefined)} title={`${t("redeemPoints")} · ${who?.name ?? ""}`}>
        {who && <RedeemForm customer={who} now={now} onDone={() => setWho(undefined)} />}
      </BottomSheet>
    </>
  );
}

function RedeemForm({ customer, now, onDone }: { customer: Customer; now: Date; onDone: () => void }) {
  const t = useT();
  const { redeemPoints } = useMutations();
  const [pts, setPts] = useState(Math.floor(customer.loyaltyPoints / 50) * 50);
  const ok = pts >= 50 && pts <= customer.loyaltyPoints;
  const go = (share: boolean) => {
    const coupon: Coupon = { id: uid("cp"), code: makeCode("LOYAL", customer.name), kind: "flat", value: pts, maxUses: 1, used: 0, active: true, customerId: customer.id, source: "loyalty", expiresAt: plusDays(now, 60), createdAt: new Date().toISOString() };
    redeemPoints(customer.id, pts, coupon);
    toast.success(`${coupon.code} · ${formatPKR(pts)}`);
    if (share) window.open(waLink(phoneOf(customer), `${customer.name.split(" ")[0]}, aap ke ${pts} points ka coupon: ${coupon.code} (${formatPKR(pts)} off). ${SHOP.name}`), "_blank", "noopener");
    onDone();
  };
  return (
    <div className="space-y-4">
      <p className="num text-sm text-gray-500">{t("points")}: <b className="text-gray-900 dark:text-white">{customer.loyaltyPoints}</b> · {t("pointsValue")}</p>
      <Field label={t("points")} error={!ok ? `50 – ${customer.loyaltyPoints}` : undefined}>
        <Input type="number" min={50} step={50} max={customer.loyaltyPoints} className="num" value={pts} onChange={(e) => setPts(Math.floor(+e.target.value || 0))} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="min-h-11" disabled={!ok} onClick={() => go(false)}>{t("redeem")} · {formatPKR(pts)}</Button>
        <Button className="min-h-11" disabled={!ok} onClick={() => go(true)}><MessageCircle className="size-4" />{t("send")}</Button>
      </div>
    </div>
  );
}

/* ---------------- Coupons ---------------- */

function Coupons({ db, now }: { db: Db; now: Date }) {
  const t = useT();
  const { saveCoupon } = useMutations();
  const [editing, setEditing] = useState<Coupon>();
  const name = (id?: string) => db.customers.find((c) => c.id === id)?.name;
  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ id: uid("cp"), code: "", kind: "pct", value: 10, used: 0, active: true, source: "manual", createdAt: new Date().toISOString() })}><Plus className="size-4" />{t("newCoupon")}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {db.coupons.map((c) => {
          const expired = isExpired(c, now);
          const off = !c.active || expired || (!!c.maxUses && c.used >= c.maxUses);
          return (
            <Card key={c.id} className={`relative overflow-hidden p-0 ${off ? "opacity-60" : ""}`}>
              <div className="flex">
                <div className="grid w-24 shrink-0 place-items-center border-e-2 border-dashed border-gray-200 bg-brand-50 p-3 text-center dark:border-gray-700 dark:bg-brand-500/10">
                  <span className="num text-xl font-bold text-brand-600 dark:text-brand-300">{c.kind === "pct" ? `${c.value}%` : `Rs ${c.value}`}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1 p-4">
                  <div className="flex items-center gap-2">
                    <p className="num truncate font-semibold tracking-wide text-gray-900 dark:text-white">{c.code}</p>
                    {expired && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-500/10">{t("expired")}</span>}
                  </div>
                  <p className="text-xs text-gray-500">
                    {c.customerId ? `${t("personal")}: ${name(c.customerId) ?? ""}` : c.minSpend ? `${t("minSpend")} ${formatPKR(c.minSpend)}` : "—"}
                    {c.expiresAt ? ` · ${t("expires")} ${formatDate(c.expiresAt)}` : ""}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="num text-xs text-gray-500">{t("uses")}: {c.used}{c.maxUses ? `/${c.maxUses}` : ""}</span>
                    <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                      <input type="checkbox" className="size-4 accent-brand-500" checked={c.active} onChange={(e) => saveCoupon({ ...c, active: e.target.checked })} />{t("active")}
                    </label>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <BottomSheet open={!!editing} onOpenChange={(o) => !o && setEditing(undefined)} title={t("newCoupon")}>
        {editing && <CouponForm coupon={editing} taken={db.coupons.map((c) => c.code)} onDone={() => setEditing(undefined)} />}
      </BottomSheet>
    </>
  );
}

function CouponForm({ coupon, taken, onDone }: { coupon: Coupon; taken: string[]; onDone: () => void }) {
  const t = useT();
  const { saveCoupon } = useMutations();
  const [d, setD] = useState(coupon);
  const dup = taken.includes(d.code);
  const valid = /^[A-Z0-9-]{3,20}$/.test(d.code) && !dup && d.value > 0 && (d.kind === "flat" || d.value <= 100);
  return (
    <div className="space-y-4">
      <Field label={t("code")} error={dup ? "Already exists" : undefined}>
        <Input className="num uppercase" placeholder="JUMMA10" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("couponValue")}>
          <div className="flex gap-2">
            <Input type="number" min={1} className="num" value={d.value} onChange={(e) => setD({ ...d, value: Math.max(0, +e.target.value) })} />
            <Select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Coupon["kind"] })} className="w-20"><option value="pct">%</option><option value="flat">Rs</option></Select>
          </div>
        </Field>
        <Field label={t("minSpend")}><Input type="number" min={0} className="num" value={d.minSpend ?? ""} onChange={(e) => setD({ ...d, minSpend: +e.target.value || undefined })} /></Field>
        <Field label={t("expires")}><Input type="date" value={d.expiresAt?.slice(0, 10) ?? ""} onChange={(e) => setD({ ...d, expiresAt: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : undefined })} /></Field>
        <Field label={t("maxUses")}><Input type="number" min={0} className="num" value={d.maxUses ?? ""} onChange={(e) => setD({ ...d, maxUses: +e.target.value || undefined })} /></Field>
      </div>
      <Button className="min-h-11 w-full" disabled={!valid} onClick={() => { saveCoupon(d); toast.success(t("saved")); onDone(); }}>{t("save")}</Button>
    </div>
  );
}
