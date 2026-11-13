/**
 * Daily puzzle resolution using America/New_York timezone.
 *
 * The server runs in UTC; we convert to America/New_York for the daily
 * midnight reset, including DST transitions.
 */


/**
 * Get today's date in America/New_York timezone.
 * Returns a YYYY-MM-DD string representing the current NY date.
 */
export function getTodayNewYorkDate(): string {
  return formatDateInTimezone(new Date(), "America/New_York");
}

/**
 * Format a Date as YYYY-MM-DD in the given IANA timezone.
 */
export function formatDateInTimezone(
  date: Date,
  timezone: string = "America/New_York"
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Get the start of today (midnight) in America/New_York as a UTC Date.
 * This is the boundary between daily puzzles.
 */
export function getTodayMidnightNewYorkUtc(): Date {
  const nyDate = getTodayNewYorkDate();
  // Parse the NY date as midnight NY time, then convert to UTC
  const nyMidnight = new Date(`${nyDate}T00:00:00`);
  // The above creates a local-time interpretation; we need to treat it as NY time
  // Intl approach: get the UTC offset for NY at this date
  return parseNYDateToUtc(nyDate);
}

/**
 * Parse a YYYY-MM-DD NY date to a UTC Date representing midnight NY time.
 */
function parseNYDateToUtc(nyDateStr: string): Date {
  // Use Intl to get the offset. Create a date at midnight NY time.
  // We construct by taking the date components and applying NY timezone.
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "shortOffset",
  });

  // We need to find the UTC instant that corresponds to midnight NY on nyDateStr.
  // Strategy: start with noon UTC on that date, then iterate to find midnight NY.
  const [year, month, day] = nyDateStr.split("-").map(Number);

  // Try a range of UTC hours to find which one maps to midnight NY
  for (let hour = 0; hour < 24; hour++) {
    const candidate = new Date(Date.UTC(year, month - 1, day, hour, 0, 0));
    const parts = formatter.formatToParts(candidate);
    const hourPart = parts.find((p) => p.type === "hour")?.value;
    const minutePart = parts.find((p) => p.type === "minute")?.value;

    if (hourPart === "00" && minutePart === "00") {
      return candidate;
    }
  }

  // Fallback: construct directly (may be off by an hour during DST transitions)
  return new Date(Date.UTC(year, month - 1, day, 5, 0, 0)); // EST is UTC-5
}

/**
 * Get the date of the next midnight in America/New_York (UTC).
 * Used for determining when the daily puzzle resets.
 */
export function getNextMidnightNewYorkUtc(): Date {
  const todayMidnight = getTodayMidnightNewYorkUtc();
  return new Date(todayMidnight.getTime() + 24 * 60 * 60 * 1000);
}

/**
 * Get milliseconds until the next daily puzzle reset (midnight NY).
 */
export function msUntilNextReset(): number {
  return getNextMidnightNewYorkUtc().getTime() - Date.now();
}

/**
 * Check whether a given date string (YYYY-MM-DD) is the current NY date.
 */
export function isCurrentNyDate(dateStr: string): boolean {
  return dateStr === getTodayNewYorkDate();
}