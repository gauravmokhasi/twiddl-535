/**
 * Admin bootstrap script — server-only, one-time setup.
 *
 * Creates the first admin membership for gomoksh@gmail.com.
 * Should be run after the first user signs in via magic link.
 * Not exposed via any public endpoint.
 *
 * Usage:
 *   npx tsx scripts/bootstrapAdmin.ts
 *   # or via Supabase CLI function
 */

import { bootstrapAdmin } from "@/services/admin/admin";

const ADMIN_EMAIL = process.env.ADMIN_BOOTSTRAP_EMAIL || "gomoksh@gmail.com";

async function main() {
  try {
    await bootstrapAdmin(ADMIN_EMAIL);
    console.log(`Admin bootstrapped for ${ADMIN_EMAIL}`);
    process.exit(0);
  } catch (err) {
    console.error("Admin bootstrap failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();