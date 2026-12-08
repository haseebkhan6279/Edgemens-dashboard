"use client";
import { useSyncExternalStore } from "react";

let snap: Date | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) timer = setInterval(() => { snap = new Date(); listeners.forEach((l) => l()); }, 60000);
  return () => { listeners.delete(cb); if (!listeners.size) clearInterval(timer); };
}
const getSnapshot = () => (snap ??= new Date());
const getServerSnapshot = () => null;

/** Current time on the client (null during prerender/hydration). Ticks every minute. */
export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
