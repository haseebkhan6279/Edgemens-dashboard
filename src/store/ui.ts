"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "ur";
export type Theme = "light" | "dark";

interface UiState {
  theme: Theme; lang: Lang; sidebarCollapsed: boolean; mobileMenuOpen: boolean;
  /** Dashboard: simple = Today card + bookings only; detailed adds KPIs and charts. */
  /** Pre-fill: the worker picked last time (POS, quick sale, new booking). */
  lastWorkerId?: string; setLastWorker: (id: string) => void;
  /** Set once the owner has picked a language on first launch. */
  langChosen: boolean; chooseLang: (l: Lang) => void;
  toggleTheme: () => void; setLang: (l: Lang) => void; toggleSidebar: () => void; setMobileMenu: (o: boolean) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      theme: "light", lang: "en", sidebarCollapsed: false, mobileMenuOpen: false,
      setLastWorker: (lastWorkerId) => set({ lastWorkerId }),
      langChosen: false, chooseLang: (lang) => set({ lang, langChosen: true }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      setLang: (lang) => set({ lang }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (mobileMenuOpen) => set({ mobileMenuOpen }),
    }),
    // English only: a phone that had Urdu picked before opens in English.
    { name: "cutting-ui", skipHydration: true, merge: (saved, current) => ({ ...current, ...(saved as Partial<UiState>), lang: "en" }), partialize: (s) => ({ theme: s.theme, lang: s.lang, sidebarCollapsed: s.sidebarCollapsed, lastWorkerId: s.lastWorkerId, langChosen: s.langChosen }) },
  ),
);

/** True once saved UI settings (language, theme) have been read, so first-launch screens don't flash. */
export function useUiHydrated() {
  return useSyncExternalStore((cb) => useUi.persist.onFinishHydration(cb), () => useUi.persist.hasHydrated(), () => false);
}
