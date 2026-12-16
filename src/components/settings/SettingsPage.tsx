"use client";
import { useQueryClient } from "@tanstack/react-query";
import { Cloud, LogOut, ShieldAlert, Sparkles, DatabaseBackup, Download, Moon, Pencil, Plus, Receipt, RotateCcw, SlidersHorizontal, Store, Sun, Upload, Users, Wallet } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Button, Field, Input, Segmented, Select, Textarea } from "@/components/ui/Form";
import { PageHeader, Avatar } from "@/components/ui/PageHeader";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { readImage } from "@/components/pos/PaymentSheet";
import { resetDb, restoreDb, startFresh, uid, useDb } from "@/lib/api";
import { exportExcel, type Report } from "@/lib/export";
import { useT, type TKey } from "@/lib/i18n";
import { useSettings, usersWithDemoPin, type AppUser, type ShopAccount, type ShopProfile } from "@/lib/shop";
import type { Db, Role } from "@/lib/types";
import { useUi } from "@/store/ui";
import { useAuth } from "@/store/auth";
import { signOut, useAccount } from "@/lib/cloud";
import { confirmAsk } from "@/components/ui/Confirm";

type Tab = "shop" | "accounts" | "rules" | "receipt" | "users" | "backup";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ROLES: Role[] = ["owner", "manager", "cashier", "worker"];

export function SettingsPage() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("shop");
  return (
    <div className="space-y-4">
      <PageHeader title={t("settings")} />
      <Segmented label={t("settings")} value={tab} onChange={setTab} options={[
        { value: "shop", label: t("shopProfile"), icon: Store }, { value: "users", label: t("usersRoles"), icon: Users },
        { value: "accounts", label: t("paymentAccounts"), icon: Wallet }, { value: "rules", label: t("rules"), icon: SlidersHorizontal },
        { value: "receipt", label: t("receiptTemplate"), icon: Receipt }, { value: "backup", label: t("backup"), icon: DatabaseBackup },
      ]} />
      {tab === "shop" ? <ShopTab /> : tab === "accounts" ? <AccountsTab /> : tab === "rules" ? <RulesTab />
        : tab === "receipt" ? <ReceiptTab /> : tab === "users" ? <UsersTab /> : <BackupTab />}
    </div>
  );
}

/** Edits a local draft of the shop profile; Save writes it to the persisted store. */
function useShopDraft() {
  const shop = useSettings((s) => s.shop);
  const setShop = useSettings((s) => s.setShop);
  const t = useT();
  const [d, setD] = useState<ShopProfile>(shop);
  const set = <K extends keyof ShopProfile>(k: K, v: ShopProfile[K]) => setD((x) => ({ ...x, [k]: v }));
  const save = () => { setShop(d); toast.success(t("saved")); };
  return { d, set, save };
}

function SaveBar({ onSave }: { onSave: () => void }) {
  const t = useT();
  return <div className="flex justify-end pt-2"><Button className="min-h-11 w-full sm:w-auto" onClick={onSave}>{t("save")}</Button></div>;
}

function ShopTab() {
  const t = useT();
  const { d, set, save } = useShopDraft();
  const { theme, toggleTheme } = useUi();
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="space-y-4 p-5 lg:col-span-2">
        <div className="flex items-center gap-4">
          {d.logoUrl
            ? <img src={d.logoUrl} alt="" className="size-16 rounded-2xl object-cover" />
            : <span className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-xl font-semibold text-brand-600 dark:bg-brand-500/10">{d.name[0]}</span>}
          <label className="cursor-pointer rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800">
            <Upload className="me-2 inline size-4" />{t("logo")}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set("logoUrl", await readImage(f)); }} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("shopName")}><Input value={d.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label={t("phone")}><Input inputMode="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        </div>
        <Field label={t("address")}><Textarea rows={2} value={d.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("openTime")}><Input type="time" value={d.openTime} onChange={(e) => set("openTime", e.target.value)} /></Field>
          <Field label={t("closeTime")}><Input type="time" value={d.closeTime} onChange={(e) => set("closeTime", e.target.value)} /></Field>
          <Field label={t("closedDay")}>
            <Select value={d.closedDay ?? ""} onChange={(e) => set("closedDay", e.target.value === "" ? null : Number(e.target.value))}>
              <option value="">{t("noHoliday")}</option>
              {DAYS.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </Select>
          </Field>
        </div>
        <SaveBar onSave={save} />
      </Card>
      <Card className="space-y-4 p-5">
        <Field label={t("theme")}>
          <Button variant="outline" className="w-full" onClick={toggleTheme}>
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}{theme === "dark" ? "Light" : "Dark"}
          </Button>
        </Field>
      </Card>
    </div>
  );
}

function AccountsTab() {
  const t = useT();
  const accounts = useSettings((s) => s.accounts);
  const setAccounts = useSettings((s) => s.setAccounts);
  const [d, setD] = useState<ShopAccount[]>(accounts);
  const upd = (i: number, p: Partial<ShopAccount>) => setD((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {d.map((a, i) => (
        <Card key={a.method} className="space-y-3 p-5">
          <p className="font-semibold text-gray-900 capitalize dark:text-white">{t(a.method as TKey)}</p>
          <Field label={t("accountTitle")}><Input value={a.title} onChange={(e) => upd(i, { title: e.target.value })} /></Field>
          <Field label={t("accountNumber")}><Input className="num" value={a.number} onChange={(e) => upd(i, { number: e.target.value })} /></Field>
          {a.method === "bank" && <>
            <Field label={t("bankName")}><Input value={a.bank ?? ""} onChange={(e) => upd(i, { bank: e.target.value })} /></Field>
            <Field label={t("iban")}><Input className="num" value={a.iban ?? ""} onChange={(e) => upd(i, { iban: e.target.value.toUpperCase() })} /></Field>
          </>}
        </Card>
      ))}
      <div className="md:col-span-3"><SaveBar onSave={() => { setAccounts(d); toast.success(t("saved")); }} /></div>
    </div>
  );
}

function NumField({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return <Field label={label} hint={hint}><Input type="number" inputMode="decimal" min={0} className="num" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} /></Field>;
}

function RulesTab() {
  const t = useT();
  const { d, set, save } = useShopDraft();
  return (
    <Card className="max-w-2xl space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <NumField label={`${t("taxPct")} (%)`} value={d.taxPct} onChange={(n) => set("taxPct", Math.min(n, 30))} hint="0 = off" />
        <NumField label={`${t("maxDiscount")} (%)`} value={d.maxDiscountPct} onChange={(n) => set("maxDiscountPct", Math.min(n, 100))} />
        <NumField label={t("loyaltyRule")} value={d.loyaltyPer100} onChange={(n) => set("loyaltyPer100", n)} hint="points / Rs 100" />
        <NumField label={`${t("defaultCommission")} (%)`} value={d.defaultCommissionPct} onChange={(n) => set("defaultCommissionPct", Math.min(n, 100))} />
      </div>
      <SaveBar onSave={save} />
    </Card>
  );
}

function ReceiptTab() {
  const t = useT();
  const { d, set, save } = useShopDraft();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-4 p-5">
        <Field label={t("receiptFooter")}><Textarea rows={3} value={d.receiptFooter} onChange={(e) => set("receiptFooter", e.target.value)} /></Field>
        <label className="flex min-h-11 items-center gap-3 text-sm text-gray-700 dark:text-gray-200">
          <input type="checkbox" className="size-5 accent-brand-500" checked={d.receiptShowAddress} onChange={(e) => set("receiptShowAddress", e.target.checked)} />{t("showAddress")}
        </label>
        <SaveBar onSave={save} />
      </Card>
      {/* Live preview */}
      <Card className="mx-auto w-full max-w-xs space-y-1 p-5 text-center font-mono text-xs text-gray-700 dark:text-gray-300">
        {d.logoUrl && <img src={d.logoUrl} alt="" className="mx-auto mb-2 size-12 rounded-xl object-cover" />}
        <p className="text-sm font-bold text-gray-900 dark:text-white">{d.name}</p>
        {d.receiptShowAddress && <p>{d.address}</p>}
        <p className="num">{d.phone}</p>
        <p className="py-2 text-gray-400">- - - - - - - - - - - - - -</p>
        <p className="flex justify-between"><span>Haircut</span><span className="num">Rs 800</span></p>
        <p className="flex justify-between"><span>Beard trim</span><span className="num">Rs 400</span></p>
        {d.taxPct > 0 && <p className="flex justify-between"><span>{t("tax")} {d.taxPct}%</span><span className="num">Rs {Math.round(1200 * d.taxPct / 100)}</span></p>}
        <p className="py-2 text-gray-400">- - - - - - - - - - - - - -</p>
        <p className="whitespace-pre-line">{d.receiptFooter}</p>
      </Card>
    </div>
  );
}

function UsersTab() {
  const t = useT();
  const users = useSettings((s) => s.users);
  const { data: db } = useDb();
  const [editing, setEditing] = useState<AppUser>();
  return (
    <>
      {usersWithDemoPin(users).length > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" />
          <span><b>{t("demoPinWarn")}</b> {usersWithDemoPin(users).map((u) => u.name).join(", ")}</span>
        </p>
      )}
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ id: uid("u"), name: "", role: "cashier", pin: "", active: true })}><Plus className="size-4" />{t("addUser")}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {users.map((u) => (
          <Card key={u.id} className={`flex items-center gap-3 p-4 ${u.active ? "" : "opacity-60"}`}>
            <Avatar name={u.name} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-gray-900 dark:text-white">{u.name}</p>
              <p className="text-xs text-gray-500">{t(`role_${u.role}` as TKey)}{u.active ? "" : ` · ${t("inactive")}`}</p>
            </div>
            <Button variant="ghost" aria-label={`Edit ${u.name}`} onClick={() => setEditing(u)}><Pencil className="size-5" /><span>{t("edit")}</span></Button>
          </Card>
        ))}
      </div>
      <BottomSheet open={!!editing} onOpenChange={(o) => !o && setEditing(undefined)} title={editing?.name || t("addUser")}>
        {editing && <UserForm key={editing.id} user={editing} workers={db?.workers ?? []} onDone={() => setEditing(undefined)} />}
      </BottomSheet>
    </>
  );
}

function UserForm({ user, workers, onDone }: { user: AppUser; workers: Db["workers"]; onDone: () => void }) {
  const t = useT();
  const users = useSettings((s) => s.users);
  const saveUser = useSettings((s) => s.saveUser);
  const [d, setD] = useState(user);
  const owners = users.filter((u) => u.role === "owner" && u.active && u.id !== user.id).length;
  const pinOk = /^\d{4}$/.test(d.pin);
  const lastOwner = user.role === "owner" && owners === 0 && (d.role !== "owner" || !d.active);
  const valid = d.name.trim().length > 1 && pinOk && (d.role !== "worker" || !!d.workerId) && !lastOwner;
  return (
    <div className="space-y-4">
      <Field label={t("name")}><Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("role")}>
          <Select value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as Role })}>
            {ROLES.map((r) => <option key={r} value={r}>{t(`role_${r}` as TKey)}</option>)}
          </Select>
        </Field>
        <Field label={t("pin")} error={d.pin && !pinOk ? "4 digits" : undefined}>
          <Input inputMode="numeric" maxLength={4} className="num tracking-[0.5em]" value={d.pin} onChange={(e) => setD({ ...d, pin: e.target.value.replace(/\D/g, "") })} />
        </Field>
      </div>
      {d.role === "worker" && (
        <Field label={t("linkedWorker")}>
          <Select value={d.workerId ?? ""} onChange={(e) => setD({ ...d, workerId: e.target.value || undefined })}>
            <option value="">—</option>
            {workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </Field>
      )}
      {d.role === "owner" && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-gray-700 dark:text-gray-200">
          <input type="checkbox" className="size-5 accent-brand-500" checked={!!d.readOnly} onChange={(e) => setD({ ...d, readOnly: e.target.checked || undefined })} />{t("viewOnly")}
        </label>
      )}
      <label className="flex min-h-11 items-center gap-3 text-sm text-gray-700 dark:text-gray-200">
        <input type="checkbox" className="size-5 accent-brand-500" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} />{t("active")}
      </label>
      {lastOwner && <p className="text-sm text-red-600">At least one active owner is required.</p>}
      <Button className="min-h-11 w-full" disabled={!valid} onClick={() => { saveUser({ ...d, name: d.name.trim(), workerId: d.role === "worker" ? d.workerId : undefined, readOnly: d.role === "owner" && d.readOnly ? true : undefined }); toast.success(t("saved")); onDone(); }}>{t("save")}</Button>
    </div>
  );
}

function BackupTab() {
  const t = useT();
  const qc = useQueryClient();
  const { data: db } = useDb();
  const file = useRef<HTMLInputElement>(null);

  const download = () => {
    if (!db) return;
    const s = useSettings.getState();
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), db, settings: { shop: s.shop, accounts: s.accounts, users: s.users } })], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `cutting-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  };

  const restore = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (!data?.db?.sales || !data?.db?.customers) throw new Error("bad file");
      await restoreDb(data.db);
      if (data.settings) useSettings.setState(data.settings);
      qc.setQueryData(["db"], data.db);
      toast.success(t("restored"));
    } catch { toast.error("Invalid backup file"); }
  };

  const reset = async () => {
    if (!confirm(t("confirmReset"))) return;
    await resetDb();
    useSettings.getState().reset();
    await qc.invalidateQueries({ queryKey: ["db"] });
    toast.success(t("saved"));
  };

  const fresh = async () => {
    if (!(await confirmAsk({ title: t("askStartFresh"), body: t("startFreshHint"), yes: t("yesStartFresh"), danger: true }))) return;
    qc.setQueryData(["db"], await startFresh());
    toast.success(t("startedFresh"));
  };

  const exportAll = () => {
    if (!db) return;
    const sheet = (title: string, rows: object[]): Report => {
      const keys = Object.keys(rows[0] ?? {}).filter((k) => rows.every((r) => { const v = (r as Record<string, unknown>)[k]; return v == null || typeof v !== "object"; }));
      return { title, subtitle: "", columns: keys.map((k) => ({ key: k, label: k })), rows: rows.map((r) => Object.fromEntries(keys.map((k) => [k, ((r as Record<string, unknown>)[k] ?? "") as string | number]))) };
    };
    exportExcel([sheet("Customers", db.customers), sheet("Sales", db.sales), sheet("Bookings", db.bookings), sheet("Expenses", db.expenses), sheet("Products", db.products), sheet("Workers", db.workers)], "cutting-all-data");
  };

  return (
    <div className="max-w-2xl space-y-4">
    <CloudAccountCard />
    <Card className="space-y-4 p-5">
      <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{t("startFresh")}</p>
        <p className="text-sm text-gray-600 dark:text-gray-300">{t("startFreshHint")}</p>
        <Button className="min-h-11 w-full sm:w-auto" onClick={fresh} disabled={!db}><Sparkles className="size-4" />{t("startFresh")}</Button>
      </div>
      <p className="text-sm text-gray-500">{t("backupHint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button className="min-h-11" onClick={download} disabled={!db}><Download className="size-4" />{t("downloadBackup")}</Button>
        <Button variant="outline" className="min-h-11" onClick={() => file.current?.click()}><Upload className="size-4" />{t("restoreBackup")}</Button>
        <Button variant="outline" className="min-h-11" onClick={exportAll} disabled={!db}><Download className="size-4" />{t("exportExcel")}</Button>
        <Button variant="danger" className="min-h-11" onClick={reset}><RotateCcw className="size-4" />{t("resetDemo")}</Button>
      </div>
      <input ref={file} type="file" accept="application/json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
    </Card>
    </div>
  );
}

/** Which cloud account this phone is signed in to, with a way to sign out. */
function CloudAccountCard() {
  const t = useT();
  const email = useAccount((s) => s.email);
  const status = useAccount((s) => s.status);
  if (status === "off" || !email) return null;
  const out = async () => {
    if (!(await confirmAsk({ title: t("acc_askSignOut"), yes: t("acc_signOut") }))) return;
    useAuth.getState().logout();
    await signOut();
  };
  return (
    <Card className="flex flex-wrap items-center gap-3 p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"><Cloud className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-gray-500">{t("acc_signedInAs")}</p>
        <p className="truncate text-sm font-medium text-gray-900 dark:text-white" dir="ltr">{email}</p>
      </div>
      <Button variant="outline" className="min-h-11" onClick={out}><LogOut className="size-4" />{t("acc_signOut")}</Button>
    </Card>
  );
}
