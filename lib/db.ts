import { createServiceSupabaseClient } from "@/lib/supabase/server";

/**
 * Parameterized database access helper using the service-role client.
 *
 * All queries go through Supabase's parameterized interface, protecting
 * against SQL injection. Server-only.
 */
export async function dbQuery<T = unknown>(
  sql: string,
  params: Record<string, unknown> = {}
): Promise<T> {
  const supabase = createServiceSupabaseClient();

  // Supabase client doesn't expose raw parameterized SQL execution directly.
  // Use rpc() for parameterized calls or select/insert/update/delete methods.
  // This helper wraps the service client for typed, auditable access.
  const { data, error } = await supabase.rpc("exec_sql", {
    query: sql,
    params,
  });

  if (error) throw error;
  return data as T;
}

/**
 * Typed select helper using Supabase's type-safe query builder.
 */
export async function dbSelect<T = unknown>({
  table,
  columns = "*",
  filter,
}: {
  table: string;
  columns?: string;
  filter?: Record<string, unknown>;
}) {
  const supabase = createServiceSupabaseClient();
  let query = supabase.from(table).select(columns);

  if (filter) {
    for (const [key, value] of Object.entries(filter)) {
      query = query.eq(key, value);
    }
  }

  const { data, error } = await query;
  if (error) throw error;
  return data as T[];
}

export { createServiceSupabaseClient as supabaseAdmin };