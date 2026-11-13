/**
 * Configurable closeness thresholds for numeric feedback.
 *
 * These are centrally defined so product can adjust them without
 * scattering hardcoded values throughout the codebase.
 *
 * Initial proposed values (documented product decision):
 *   - Age: green 0–3 years, orange 4–10 years, red 11+ years
 *   - Tenure: same thresholds as age (configurable independently if needed)
 */

export interface Thresholds {
  greenMax: number; // inclusive upper bound for green
  orangeMax: number; // inclusive upper bound for orange
  // red is everything above orangeMax
}

/** Default age thresholds: green 0–3, orange 4–10, red 11+ */
export const DEFAULT_AGE_THRESHOLDS: Thresholds = {
  greenMax: 3,
  orangeMax: 10,
};

/** Default tenure thresholds: same as age (documented product decision) */
export const DEFAULT_TENURE_THRESHOLDS: Thresholds = {
  greenMax: 3,
  orangeMax: 10,
};

/** Closeness color for a numeric difference given thresholds. */
export function closenessColor(
  difference: number,
  thresholds: Thresholds
): "green" | "orange" | "red" {
  const absDiff = Math.abs(difference);
  if (absDiff <= thresholds.greenMax) return "green";
  if (absDiff <= thresholds.orangeMax) return "orange";
  return "red";
}

/** Directional indicator for age/tenure comparison. */
export function directionIndicator(
  difference: number
): "older" | "younger" | "same" {
  if (difference > 0) return "older";
  if (difference < 0) return "younger";
  return "same";
}