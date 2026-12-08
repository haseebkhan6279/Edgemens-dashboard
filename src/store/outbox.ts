"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Offline POS outbox. Sales created while offline are queued by id; when the connection returns they are
 * pushed to the server (idempotent via sales.client_id in the schema). With the in-memory demo backend the
 * push is simulated.
 */
interface OutboxState { pending: string[]; add: (id: string) => void; clear: (ids: string[]) => void }
export const useOutbox = create<OutboxState>()(persist((set) => ({
  pending: [],
  add: (id) => set((s) => ({ pending: [...s.pending, id] })),
  clear: (ids) => set((s) => ({ pending: s.pending.filter((x) => !ids.includes(x)) })),
}), { name: "cutting-outbox" }));
