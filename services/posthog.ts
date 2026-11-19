/**
 * PostHog analytics service — server-only.
 *
 * Privacy-conscious product analytics. Only necessary events are sent.
 * NEVER send: answers, guesses, email addresses, magic links, session
 * tokens, or other sensitive data to analytics.
 *
 * Event schema (documented):
 *   - auth.signin_requested: magic link requested (domain only, no email)
 *   - auth.signin_completed: session established (user_id only)
 *   - auth.signout: session ended (user_id only)
 *   - game.started: daily game started (user_id or guest_session_id, date)
 *   - game.completed: daily game completed (user_id or guest_session_id,
 *     result, guess_count, used_photo_clue, date)
 *   - game.archive_played: archive puzzle played (user_id, date) — no result
 *   - profile.name_set: display name selected (user_id only, not the name)
 *   - guest.transferred: guest history transferred (user_id, transferred count)
 *   - roster.check_ran: daily roster check completed (status, source count)
 *
 * No PII, no answers, no guesses, no tokens ever sent.
 */

import { logger } from "@/lib/logging";

const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST;
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

/**
 * Capture a PostHog event server-side.
 *
 * Only non-sensitive event properties are sent. The event name and
 * properties are validated before sending.
 */
export async function captureEvent({
  event,
  properties,
  distinctId,
}: {
  event: string;
  properties?: Record<string, unknown>;
  distinctId: string;
}): Promise<void> {
  if (!POSTHOG_HOST || !POSTHOG_KEY) {
    // Analytics is optional — silently skip if not configured.
    return;
  }

  // Validate event name to prevent injection.
  if (!/^[a-z][a-z0-9_.]{0,63}$/.test(event)) {
    logger({
      level: "warn",
      message: "[posthog] invalid event name, skipping",
      service: "twiddl535",
      event,
    });
    return;
  }

  // Sanitize properties: strip any potentially sensitive keys.
  const sanitizedProperties: Record<string, unknown> = {};
  if (properties) {
    for (const [key, value] of Object.entries(properties)) {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.includes("email") ||
        lowerKey.includes("token") ||
        lowerKey.includes("secret") ||
        lowerKey.includes("password") ||
        lowerKey.includes("key") ||
        lowerKey.includes("magiclink") ||
        lowerKey.includes("session") ||
        lowerKey.includes("answer") ||
        lowerKey.includes("guess") ||
        lowerKey.includes("credential")
      ) {
        continue; // skip sensitive fields
      }
      sanitizedProperties[key] = value;
    }
  }

  try {
    const response = await fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${POSTHOG_KEY}`,
      },
      body: JSON.stringify({
        event,
        properties: sanitizedProperties,
        distinct_id: distinctId,
      }),
    });

    if (!response.ok) {
      logger({
        level: "warn",
        message: "[posthog] event capture failed",
        service: "twiddl535",
        event,
        status: response.status,
      });
    }
  } catch (err) {
    // Analytics failures must never break the user flow.
    logger({
      level: "warn",
      message: "[posthog] capture error",
      service: "twiddl535",
      event,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Event name constants for consistent usage across the app.
 */
export const PostHogEvents = {
  AUTH_SIGNIN_REQUESTED: "auth.signin_requested",
  AUTH_SIGNIN_COMPLETED: "auth.signin_completed",
  AUTH_SIGNOUT: "auth.signout",
  GAME_STARTED: "game.started",
  GAME_COMPLETED: "game.completed",
  GAME_ARCHIVE_PLAYED: "game.archive_played",
  PROFILE_NAME_SET: "profile.name_set",
  GUEST_TRANSFERRED: "guest.transferred",
  ROSTER_CHECK_RAN: "roster.check_ran",
} as const;
