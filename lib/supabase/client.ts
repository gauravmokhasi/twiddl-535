import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";

/**
 * Supabase browser client for Client Components.
 *
 * Uses the anon key only. Row Level Security on the database governs access.
 * Never includes the service-role key or any secret.
 */
export function createBrowserSupabaseClient() {
  const env = getPublicEnv();

  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}