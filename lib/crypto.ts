import { createHash, randomBytes, timingSafeEqual } from "crypto";

/**
 * Cryptographic helpers for guest session credentials and token hashing.
 *
 * We never store raw bearer tokens server-side — only hashes.
 */

/** Generate a cryptographically random, unguessable token (URL-safe base64). */
export function generateToken(length = 32): string {
  return randomBytes(length).toString("base64url");
}

/** SHA-256 hash of a token for server-side storage. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time comparison to prevent timing attacks. */
export function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}