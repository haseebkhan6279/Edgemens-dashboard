"use client";
import { useSyncExternalStore } from "react";

const sub = (cb: () => void) => { addEventListener("online", cb); addEventListener("offline", cb); return () => { removeEventListener("online", cb); removeEventListener("offline", cb); }; };
/** navigator.onLine as a hook; assumes online during SSR. */
export const useOnline = () => useSyncExternalStore(sub, () => navigator.onLine, () => true);
