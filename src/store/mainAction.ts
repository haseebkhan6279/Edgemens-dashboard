"use client";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { create } from "zustand";

/**
 * Each screen has ONE main action (Add customer, New booking...). The page registers it here and the single
 * floating button at the bottom shows it with an icon and a word. No page has its own floating buttons.
 */
interface MainAction { label: string; icon: LucideIcon; run: () => void }
export const useMainActionStore = create<{ action?: MainAction }>(() => ({}));

export function useMainAction(label: string | null, icon: LucideIcon, run: () => void) {
  const runRef = useRef(run);
  useEffect(() => { runRef.current = run; });
  useEffect(() => {
    if (!label) return;
    useMainActionStore.setState({ action: { label, icon, run: () => runRef.current() } });
    return () => useMainActionStore.setState({ action: undefined });
  }, [label, icon]);
}
