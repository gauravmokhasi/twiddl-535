/**
 * Congressional tenure calculation.
 *
 * Tenure is cumulative service across both chambers and all terms,
 * calculated as of a given date (the puzzle date).
 */

export interface CongressionalTerm {
  start_date: string | Date;
  end_date: string | Date | null;
}

/**
 * Calculate the number of days of service for a single term as of a given date.
 * If the term hasn't started yet, returns 0.
 * If the term has no end date, uses the asOf date.
 */
function termDaysAsOf(
  term: CongressionalTerm,
  asOf: Date
): number {
  const start = new Date(term.start_date);
  const end = term.end_date ? new Date(term.end_date) : asOf;

  // Cap end date at asOf date
  const effectiveEnd = end < asOf ? end : asOf;

  if (effectiveEnd < start) return 0;

  // Difference in days (inclusive of start, exclusive of end for simplicity)
  const diffMs = effectiveEnd.getTime() - start.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Calculate cumulative years of congressional service as of a given date.
 * Includes all terms across both House and Senate.
 * Returns years as a decimal (e.g., 5.5 years).
 */
export function calculateTenureYearsAsOf(
  terms: CongressionalTerm[],
  asOf: Date
): number {
  if (!terms || terms.length === 0) return 0;

  let totalDays = 0;
  for (const term of terms) {
    totalDays += termDaysAsOf(term, asOf);
  }

  // Convert days to years (365.25 to account for leap years)
  return totalDays / 365.25;
}

/**
 * Format tenure for display (e.g., "5 years", "1 year").
 */
export function formatTenure(years: number): string {
  const rounded = Math.round(years);
  if (rounded === 1) return "1 year";
  return `${rounded} years`;
}