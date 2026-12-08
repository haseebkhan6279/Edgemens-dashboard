/** Minimal IndexedDB key-value store (no dependency). Holds the app data so it survives reloads and works offline. */
const DB = "cutting-shop", STORE = "kv";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
/** Reads with a time limit: if IndexedDB is blocked or unavailable the app falls back to fresh data instead of hanging. */
export const idbGet = <T,>(key: string, ms = 1500) => Promise.race([
  tx<T | undefined>("readonly", (s) => s.get(key)),
  new Promise<undefined>((res) => setTimeout(() => res(undefined), ms)),
]);
export const idbSet = (key: string, value: unknown) => tx("readwrite", (s) => s.put(value, key));
export const idbDel = (key: string) => tx("readwrite", (s) => s.delete(key));
