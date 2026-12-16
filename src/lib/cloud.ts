"use client";
import { create } from "zustand";
import { idbGet, idbSet } from "./idb";
import { supabase, cloudEnabled } from "./supabase";
import { useSettings, withShopStaff } from "./shop";
import type { Db } from "./types";

/**
 * Cloud sync helpers. The phone stays the first place data is saved (works offline); changes are queued
 * and pushed to the `records` table, and changes from other phones are pulled back by `updated_at`.
 */

/** The lists in Db that sync as records (everything except the version number). */
export const KINDS = ["customers", "workers", "services", "bookings", "sales", "expenses", "products", "attendance", "leaves",
  "advances", "payouts", "recurring", "stockMoves", "cashClosings", "coupons", "campaigns", "openings"] as const satisfies readonly (keyof Db)[];
type Kind = (typeof KINDS)[number] | "settings";

export interface Change { kind: Kind; id: string; data: unknown | null }
interface Row { kind: string; id: string; data: unknown; deleted: boolean; updated_at: string }

// ---------- Account (Supabase Auth) ----------
type AccountStatus = "off" | "loading" | "signedOut" | "ready" | "error";
interface AccountState { status: AccountStatus; email?: string; shopId?: string; error?: string }
export const useAccount = create<AccountState>(() => ({ status: cloudEnabled ? "loading" : "off" }));

let shopPromise: Promise<string | undefined> | null = null;
/** Resolves the signed-in person's shop id (creating the shop on first sign-in). */
export function waitForShop(): Promise<string | undefined> {
  if (!cloudEnabled) return Promise.resolve(undefined);
  return (shopPromise ??= new Promise((resolve) => {
    const check = (s: AccountState) => {
      if (s.status === "ready") { resolve(s.shopId); return true; }
      if (s.status === "signedOut" || s.status === "error" || s.status === "off") { resolve(undefined); return true; }
      return false;
    };
    if (check(useAccount.getState())) return;
    const un = useAccount.subscribe((s) => { if (check(s)) un(); });
  }));
}

let started = false;
export function startAccount() {
  if (!cloudEnabled || started) return;
  started = true;
  const sb = supabase();
  const load = async (email?: string) => {
    if (!email) { shopPromise = null; useAccount.setState({ status: "signedOut", email: undefined, shopId: undefined }); return; }
    const { data, error } = await sb.rpc("my_shop_id", { shop_name: useSettings.getState().shop.name });
    if (error) {
      // Offline after an earlier sign-in: keep working with the shop id saved on this phone.
      const saved = await idbGet<string>(SHOP_KEY);
      if (saved) useAccount.setState({ status: "ready", email, shopId: saved });
      else useAccount.setState({ status: "error", email, error: error.message });
      return;
    }
    useAccount.setState({ status: "ready", email, shopId: data as string });
  };
  sb.auth.getSession().then(({ data }) => load(data.session?.user.email ?? undefined));
  sb.auth.onAuthStateChange((event, session) => {
    // Supabase holds its auth lock while this runs; calling the database here (load → rpc) can wait on that
    // lock forever. It also re-sends SIGNED_IN when the tab regains focus. So run load after the callback.
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") { shopPromise = null; setTimeout(() => load(session?.user.email ?? undefined), 0); }
  });
  // Never leave the app on its loading screen: if the shop isn't known after 10s, use the one saved on this phone.
  setTimeout(async () => {
    if (useAccount.getState().status !== "loading") return;
    const saved = await idbGet<string>(SHOP_KEY);
    if (useAccount.getState().status !== "loading") return;
    if (saved) useAccount.setState({ status: "ready", shopId: saved });
    else useAccount.setState({ status: "error", error: "timeout" });
  }, 10000);
}

// ---------- Queue of changes waiting to be pushed (kept on the phone) ----------
const QUEUE_KEY = "sync-queue", SINCE_KEY = "sync-since", SHOP_KEY = "sync-shop";
const queue = new Map<string, Change>();
let queueLoaded: Promise<void> | null = null;
const loadQueue = () => (queueLoaded ??= idbGet<Change[]>(QUEUE_KEY).then((q) => { for (const c of q ?? []) if (!queue.has(`${c.kind}:${c.id}`)) queue.set(`${c.kind}:${c.id}`, c); }).catch(() => {}));
const saveQueue = () => idbSet(QUEUE_KEY, [...queue.values()]).catch(() => {});
export const pendingCount = () => queue.size;

export function enqueue(changes: Change[]) {
  if (!cloudEnabled || !changes.length) return;
  for (const c of changes) queue.set(`${c.kind}:${c.id}`, c);
  saveQueue();
  scheduleFlush();
}

let flushTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleFlush() { clearTimeout(flushTimer); flushTimer = setTimeout(() => { flush().catch(() => {}); }, 800); }

let flushing: Promise<number> | null = null;
/** Pushes queued changes. Returns how many were sent; leaves them queued if offline or on error. */
export function flush(): Promise<number> {
  return (flushing ??= (async () => {
    try {
      await loadQueue();
      const shopId = await waitForShop();
      if (!shopId || !queue.size || (typeof navigator !== "undefined" && !navigator.onLine)) return 0;
      const batch = [...queue.entries()];
      let sent = 0;
      for (let i = 0; i < batch.length; i += 500) {
        const part = batch.slice(i, i + 500);
        const rows = part.map(([, c]) => ({ shop_id: shopId, kind: c.kind, id: c.id, data: c.data, deleted: c.data === null }));
        const { error } = await supabase().from("records").upsert(rows, { onConflict: "shop_id,kind,id" });
        if (error) throw error;
        // Only drop entries that were not changed again while this batch was in flight.
        for (const [k, c] of part) if (queue.get(k) === c) queue.delete(k);
        sent += part.length;
      }
      await saveQueue();
      return sent;
    } finally { flushing = null; }
  })());
}

// ---------- Pulling ----------
/** Rows changed on the server since the last pull (all rows the first time on this phone for this shop). */
export async function pull(shopId: string): Promise<{ rows: Row[]; first: boolean; freshPhone: boolean }> {
  const savedShop = await idbGet<string>(SHOP_KEY);
  const first = savedShop !== shopId;
  const since = first ? undefined : await idbGet<string>(SINCE_KEY);
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase().from("records").select("kind,id,data,deleted,updated_at").eq("shop_id", shopId).order("updated_at").range(from, from + 999);
    if (since) q = q.gt("updated_at", since);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (data.length < 1000) break;
  }
  return { rows, first, freshPhone: !savedShop };
}
export async function markPulled(shopId: string, rows: Row[]) {
  await idbSet(SHOP_KEY, shopId);
  const last = rows.at(-1)?.updated_at;
  if (last) await idbSet(SINCE_KEY, last);
}

/** Applies pulled rows on top of a Db. Settings rows update the settings store directly. */
export function applyRows(db: Db, rows: Row[]): Db {
  if (!rows.length) return db;
  const next: Db = { ...db };
  const byKind = new Map<string, Row[]>();
  for (const r of rows) {
    if (queue.has(`${r.kind}:${r.id}`)) continue; // a local edit not yet pushed wins
    if (r.kind === "settings") { if (!r.deleted && r.data) applyingRemoteSettings(r.data as SettingsData); continue; }
    (byKind.get(r.kind) ?? byKind.set(r.kind, []).get(r.kind)!).push(r);
  }
  for (const [kind, list] of byKind) {
    if (!(KINDS as readonly string[]).includes(kind)) continue;
    const k = kind as (typeof KINDS)[number];
    const items = new Map(((next[k] ?? []) as { id: string }[]).map((x) => [x.id, x]));
    for (const r of list) { if (r.deleted) items.delete(r.id); else items.set(r.id, r.data as { id: string }); }
    (next as unknown as Record<string, unknown[]>)[k] = [...items.values()];
  }
  return next;
}

/** Every record of a Db as changes (used to upload a phone's data to a brand-new shop). */
export function allChanges(db: Db): Change[] {
  return KINDS.flatMap((k) => ((db[k] ?? []) as { id: string }[]).map((x) => ({ kind: k, id: x.id, data: x })));
}

/** What changed between two Db versions, found by comparing records by reference. */
export function diff(prev: Db, next: Db): Change[] {
  const out: Change[] = [];
  for (const k of KINDS) {
    const a = (prev[k] ?? []) as { id: string }[], b = (next[k] ?? []) as { id: string }[];
    if (a === b) continue;
    const old = new Map(a.map((x) => [x.id, x]));
    for (const x of b) { if (old.get(x.id) !== x) out.push({ kind: k, id: x.id, data: x }); old.delete(x.id); }
    for (const id of old.keys()) out.push({ kind: k, id, data: null });
  }
  return out;
}

// ---------- Settings (shop profile, payment accounts, staff PINs) ----------
type SettingsData = Pick<ReturnType<typeof useSettings.getState>, "shop" | "accounts" | "users">;
let applyingRemote = false;
function applyingRemoteSettings(d: SettingsData) {
  applyingRemote = true;
  useSettings.setState({ shop: d.shop, accounts: d.accounts, users: d.users });
  applyingRemote = false;
  // Older shops get Subhan / Umer / Inam once; set outside applyingRemote so the change is sent back up.
  const users = withShopStaff(d.users);
  if (users !== d.users) useSettings.setState({ users });
}
/** Queues the settings whenever they change on this phone. */
export function watchSettings() {
  return useSettings.subscribe((s, p) => {
    if (applyingRemote || (s.shop === p.shop && s.accounts === p.accounts && s.users === p.users)) return;
    enqueue([{ kind: "settings", id: "main", data: { shop: s.shop, accounts: s.accounts, users: s.users } }]);
  });
}
export function settingsChange(): Change {
  const s = useSettings.getState();
  return { kind: "settings", id: "main", data: { shop: s.shop, accounts: s.accounts, users: s.users } };
}

export async function signOut() {
  await supabase().auth.signOut();
}
