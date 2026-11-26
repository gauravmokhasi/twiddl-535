/**
 * Name similarity calculation for Daily game clue.
 *
 * Pure function — no DB, no network, no UI. Returns a percentage (0-100)
 * representing how similar two full names are, using Levenshtein distance.
 *
 * formula: round(100 * (1 - editDistance / max(nameLength1, nameLength2)))
 *
 * Normalization before comparison:
 *   - lowercase
 *   - Unicode normalization (NFD, strip combining marks)
 *   - remove punctuation and separators (apostrophes, hyphens, etc.)
 *   - collapse repeated whitespace
 *   - handle empty strings safely
 *
 * Exact matches return 100%.
 */

export interface NameSimilarityResult {
  percentage: number; // 0-100
}

/**
 * Normalize a name for similarity comparison.
 */
function normalizeName(name: unknown): string {
  if (typeof name !== "string" || name.length === 0) {
    return "";
  }

  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritical marks
    .replace(/[^\w\s]/g, "") // remove punctuation/separators (incl. apostrophes, hyphens)
    .replace(/\s+/g, " ") // collapse repeated whitespace
    .trim();
}

/**
 * Compute Levenshtein edit distance between two strings.
 */
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Use two rows to keep memory O(min(a,b))
  let prev: number[] = new Array(b.length + 1);
  let curr: number[] = new Array(b.length + 1);

  for (let j = 0; j <= b.length; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1, // deletion
        curr[j - 1] + 1, // insertion
        prev[j - 1] + cost // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[b.length];
}

/**
 * Calculate name similarity percentage between guess name and answer name.
 * Returns 0-100. Exact match = 100. Empty names = 0.
 */
export function calculateNameSimilarity(
  guessName: unknown,
  answerName: unknown
): NameSimilarityResult {
  const g = normalizeName(guessName);
  const a = normalizeName(answerName);

  if (g.length === 0 && a.length === 0) {
    return { percentage: 0 };
  }
  if (g.length === 0 || a.length === 0) {
    return { percentage: 0 };
  }

  const distance = levenshteinDistance(g, a);
  const maxLen = Math.max(g.length, a.length);
  const percentage = Math.round(100 * (1 - distance / maxLen));

  return { percentage: Math.max(0, Math.min(100, percentage)) };
}
