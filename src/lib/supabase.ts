"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True when the cloud keys are set (and NEXT_PUBLIC_CLOUD is not "off"); otherwise the app runs fully local (demo mode). */
export const cloudEnabled = Boolean(url && key) && process.env.NEXT_PUBLIC_CLOUD !== "off";

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!cloudEnabled) throw new Error("Supabase keys missing in .env.local");
  return (client ??= createBrowserClient(url!, key!));
}
