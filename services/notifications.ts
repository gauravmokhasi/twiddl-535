/**
 * Brevo SMTP email service — server-only.
 *
 * Used for:
 *   - Supabase Auth magic-link emails (via custom SMTP)
 *   - Admin approval notifications (only when new pending items exist)
 *
 * Never logs email content, magic-link tokens, or API keys.
 */

import { sendEmail } from "@/lib/email/brevo";

// Re-export for convenience
export { sendEmail };
export type { EmailOptions } from "@/lib/email/brevo";