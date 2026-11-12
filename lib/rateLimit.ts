/**
 * In-memory rate limiter.
 *
 * Simple token-bucket style rate limiter for auth, autocomplete, guess
 * submission, public endpoints, and admin actions. In production (multiple
 * server instances), this should be backed by Redis or a similar shared store.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

/**
 * Check and increment a rate-limit counter for a given key.
 * Returns { allowed, remaining, resetAt }.
 */
export function rateLimit({
  key,
  limit,
  windowMs,
}: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }

  if (entry.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count, resetAt: entry.resetAt };
}

/** Clear all rate-limit entries (useful in tests). */
export function clearRateLimitStore() {
  store.clear();
}