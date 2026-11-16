/**
 * Roster sources — server-only.
 *
 * Authoritative congressional sources are the sole basis for confirmed
 * membership. The unitedstates/congress-legislators dataset is used as a
 * structured reference only; it never confers confirmation by itself.
 * Projections, forecasts, and unverified media calls are never treated as
 * confirmed membership.
 *
 * Each fetcher returns normalized SourceMember records. Fetchers degrade
 * gracefully: when a source is unavailable they return an error so the
 * change-detection service can make no destructive change.
 */

import { load } from "js-yaml";
import type { Chamber, Gender, SourceMember } from "./types";

export interface SourceResult {
  members: SourceMember[];
  error?: string;
}

/* ------------------------------------------------------------------ */
/* Source: unitedstates/congress-legislators (reference only)         */
/* ------------------------------------------------------------------ */

const REFERENCE_DATASET_URL =
  "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml";

/**
 * Fetch the current legislators reference dataset.
 *
 * Status from this source is always 'pending' — it is a useful structured
 * reference, not an authority for confirmation.
 */
export async function fetchReferenceDataset(): Promise<SourceResult> {
  try {
    const response = await fetch(REFERENCE_DATASET_URL, {
      signal: AbortSignal.timeout(20000),
      headers: { Accept: "application/yaml, text/yaml, */*" },
    });

    if (!response.ok) {
      return {
        members: [],
        error: `reference dataset HTTP ${response.status}`,
      };
    }

    const text = await response.text();
    let data: unknown;
    try {
      data = load(text);
    } catch {
      return { members: [], error: "reference dataset: failed to parse YAML" };
    }

    const legislators = Array.isArray(data) ? data : [];
    const members: SourceMember[] = [];

    for (const entry of legislators) {
      const idObj: any = entry?.id ?? {};
      const nameObj: any = entry?.name ?? {};
      const bio: any = entry?.bio ?? {};
      const terms: any[] = Array.isArray(entry?.terms) ? entry.terms : [];
      const latest = terms[terms.length - 1] ?? {};

      const bioGuideId: string | undefined = idObj.bioguide;
      if (!bioGuideId) continue;

      members.push({
        externalId: bioGuideId,
        bioGuideId,
        name: `${nameObj.first ?? ""} ${nameObj.last ?? ""}`.trim() || "Unknown",
        state: String(latest.state ?? "").toUpperCase(),
        chamber: (latest.type === "sen" ? "senate" : "house") as Chamber,
        party: String(latest.party ?? "").toUpperCase(),
        gender: (bio.gender as Gender) ?? undefined,
        bornOn: bio.birthday ?? undefined,
        termStart: String(latest.start ?? ""),
        termEnd: latest.end ?? undefined,
        sourceUrl: REFERENCE_DATASET_URL,
        sourceName: "unitedstates/congress-legislators",
        confirmationStatus: "pending",
        confirmationReason:
          "Seen in unitedstates/congress-legislators reference dataset; not authoritative confirmation",
      });
    }

    return { members };
  } catch (err) {
    return {
      members: [],
      error: `reference dataset fetch failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Source: congress.gov (authoritative membership)                    */
/* ------------------------------------------------------------------ */

/**
 * Fetch members from congress.gov.
 *
 * congress.gov requires an API key (https://api.congress.gov). The key is a
 * server secret and must never be in the browser or in Git. This fetcher is
 * a placeholder until an API key is configured via CONGRESS_GOV_API_KEY;
 * it returns a "not configured" error rather than failing silently.
 */
export async function fetchCongressGov(): Promise<SourceResult> {
  const apiKey = process.env.CONGRESS_GOV_API_KEY;
  if (!apiKey) {
    return {
      members: [],
      error: "congress.gov: API key not configured (CONGRESS_GOV_API_KEY)",
    };
  }

  // Implementation left for when a congress.gov API key is provisioned.
  // Example endpoint: https://api.congress.gov/v3/members?api_key=...
  return {
    members: [],
    error: "congress.gov: fetcher not yet implemented",
  };
}

/* ------------------------------------------------------------------ */
/* Source: FEC (election confirmation)                                */
/* ------------------------------------------------------------------ */

/**
 * FEC election result confirmation.
 *
 * FEC.gov provides candidate/election results used to confirm election
 * outcomes for new members. open.fec.gov requires an API key; the FEC
 * candidate bulk data files are public. Implementation is left provisioned
 * per the sources above — never treat a media projection as confirmed.
 */
export async function fetchFecElectionResults(): Promise<SourceResult> {
  return {
    members: [],
    error: "FEC election confirmation fetcher not yet implemented",
  };
}

/**
 * All configured roster sources, in order of authority.
 */
export const ROSTER_SOURCES: Array<{
  name: string;
  fetch: () => Promise<SourceResult>;
  authoritative: boolean;
}> = [
  {
    name: "congress.gov",
    fetch: fetchCongressGov,
    authoritative: true,
  },
  {
    name: "FEC",
    fetch: fetchFecElectionResults,
    authoritative: true,
  },
  {
    name: "unitedstates/congress-legislators",
    fetch: fetchReferenceDataset,
    authoritative: false,
  },
];

/** A confirmation only counts when it comes from an authoritative source. */
export function isAuthoritativeConfirmation(
  status: SourceMember["confirmationStatus"],
  sourceAuthoritative: boolean
): boolean {
  return status === "confirmed" && sourceAuthoritative;
}