/**
 * Roster ingestion types — server-only.
 *
 * SourceMember is the normalized shape produced by any roster source
 * (congress.gov, FEC, reference dataset, manual admin entry). Confirmation
 * status reflects how strongly the source establishes membership:
 *   - 'confirmed'   — authoritative source confirms membership (eligible)
 *   - 'pending'     — result observed but not yet authoritative
 *   - 'projected'   — media/forecast call only; never treated as confirmed
 *   - 'rejected'    — source explicitly rules the person out
 */

export type ConfirmationStatus = "confirmed" | "pending" | "projected" | "rejected";
export type Chamber = "house" | "senate";
export type Gender = "male" | "female" | "nonbinary" | "other" | "unknown";

export interface SourceMember {
  /** Stable external identifier where available (e.g. Bioguide ID). */
  externalId: string;
  bioGuideId?: string;
  name: string;
  state: string;
  chamber: Chamber;
  party: string;
  gender?: Gender;
  bornOn?: string; // YYYY-MM-DD
  termStart: string; // YYYY-MM-DD
  termEnd?: string; // YYYY-MM-DD, omitted for ongoing terms
  sourceUrl: string;
  sourceName: string;
  confirmationStatus: ConfirmationStatus;
  confirmationReason: string;
}

export interface RosterStateMember {
  id: string;
  externalId: string | null;
  name: string;
  state: string;
  chamber: Chamber | null;
  party: string | null;
  confirmationStatus: ConfirmationStatus | null;
  inEligibleRoster: boolean;
  inQueue: boolean; // unpublished_queue, status 'pending'
  published: boolean; // already has a published daily_puzzle this cycle
}

export interface ChangeAction {
  type: "add" | "remove" | "reactivate" | "correct" | "none";
  politician: SourceMember;
  reason: string;
  sourceUrl: string;
  /** Auto-applicable without admin review when clearly verified. */
  autoApply: boolean;
}

export interface ChangePlan {
  cycleId: string;
  actions: ChangeAction[];
  summary: string;
}

export interface VerificationRecord {
  cycleId: string;
  checkedAt: string;
  status: "success" | "failure" | "ambiguous";
  sourcesChecked: string[];
  summary: string;
  errorMessage?: string;
}

/** A confirmation only counts when it comes from an authoritative source. */
export function isAuthoritativeConfirmation(
  status: SourceMember["confirmationStatus"],
  sourceAuthoritative: boolean
): boolean {
  return status === "confirmed" && sourceAuthoritative;
}

/** Threshold for how many matching attributes make two records "the same person". */
export function samePerson(a: SourceMember, b: RosterStateMember): boolean {
  if (a.bioGuideId && b.externalId && a.bioGuideId === b.externalId) return true;
  if (a.externalId && b.externalId && a.externalId === b.externalId) return true;
  const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  if (
    nameKey(a.name) === nameKey(b.name) &&
    a.state.toUpperCase() === (b.state ?? "").toUpperCase()
  ) {
    return true;
  }
  return false;
}