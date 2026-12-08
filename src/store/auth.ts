"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState { userId: string | null; login: (id: string) => void; logout: () => void }

export const useAuth = create<AuthState>()(persist((set) => ({
  userId: null,
  login: (userId) => set({ userId }),
  logout: () => set({ userId: null }),
}), { name: "cutting-session", skipHydration: true }));

/** True once the persisted session has been read (so guards don't redirect too early). */
export function useAuthHydrated() {
  return useSyncExternalStore(
    (cb) => useAuth.persist.onFinishHydration(cb),
    () => useAuth.persist.hasHydrated(),
    () => false,
  );
}
