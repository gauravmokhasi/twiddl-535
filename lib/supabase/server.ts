import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";

/**
 * Supabase server client using the service-role key.
 *
 * SERVER-ONLY. This client bypasses Row Level Security and must never be
 * imported or used in Client Components, route handlers that return data to
 * the browser, or any client-facing code.
 *
 * Use for: admin operations, scheduled jobs (Cron), roster imports,
 * bootstrap scripts, and any privileged server-side DB access.
 */
export function createServiceSupabaseClient() {
  const env = getEnv();

  // In Next.js 15, cookies() is async. We build the cookie methods lazily
  // so the client works both inside request scope (route handlers) and
  // outside it (Cron jobs, where cookies() may throw).
  const cookieStore = {
    getAll: async () => {
      try {
        const store = await cookies();
        return store.getAll();
      } catch {
        return [];
      }
    },
    setAll: async (cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) => {
      try {
        const store = await cookies();
        for (const { name, value, options } of cookiesToSet) {
          store.set(name, value, options);
        }
      } catch {
        // Cookies not available outside request scope (e.g. Cron).
        // The service-role client can still query the DB directly.
      }
    },
  };

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      cookies: cookieStore as never,
    }
  );
}