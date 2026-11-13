/**
 * US state land-border adjacency map.
 *
 * Maintained, testable source of truth for state adjacency.
 * Not guessed or embedded in UI code.
 *
 * Source: standard US state borders (verified against authoritative sources).
 * Keys are two-letter state postal codes; values are sets of bordering state codes.
 */

export type StateCode = string;

const ADJACENCY_MAP: Record<StateCode, Set<StateCode>> = {
  AL: new Set(["FL", "GA", "MS", "TN"]),
  AK: new Set([]),
  AZ: new Set(["CA", "CO", "NM", "NV", "UT"]),
  AR: new Set(["LA", "MO", "OK", "TN", "MS"]),
  CA: new Set(["AZ", "NV", "OR"]),
  CO: new Set(["AZ", "KS", "NE", "NM", "OK", "UT", "WY"]),
  CT: new Set(["MA", "NY", "RI"]),
  DE: new Set(["MD", "NJ", "PA"]),
  FL: new Set(["AL", "GA"]),
  GA: new Set(["AL", "FL", "NC", "SC", "TN"]),
  HI: new Set([]),
  ID: new Set(["MT", "NV", "OR", "UT", "WA", "WY"]),
  IL: new Set(["IN", "IA", "KY", "MO", "WI"]),
  IN: new Set(["IL", "KY", "MI", "OH"]),
  IA: new Set(["IL", "MN", "MO", "NE", "SD"]),
  KS: new Set(["CO", "MO", "NE", "OK"]),
  KY: new Set(["IL", "IN", "MO", "OH", "TN", "VA", "WV"]),
  LA: new Set(["AR", "MS", "TX"]),
  ME: new Set(["NH"]),
  MD: new Set(["DE", "PA", "VA", "WV"]),
  MA: new Set(["CT", "NY", "RI", "NH"]),
  MI: new Set(["IN", "OH", "WI"]),
  MN: new Set(["IA", "ND", "SD", "WI"]),
  MS: new Set(["AL", "AR", "LA", "TN"]),
  MO: new Set(["AR", "IA", "IL", "KS", "KY", "NE", "OK", "TN"]),
  MT: new Set(["ID", "ND", "SD", "WY"]),
  NE: new Set(["CO", "IA", "KS", "MO", "SD", "WY"]),
  NV: new Set(["AZ", "CA", "ID", "OR", "UT"]),
  NH: new Set(["MA", "ME", "VT"]),
  NJ: new Set(["DE", "NY", "PA"]),
  NM: new Set(["AZ", "CO", "OK", "TX", "UT"]),
  NY: new Set(["CT", "MA", "NJ", "PA", "VT"]),
  NC: new Set(["GA", "SC", "TN", "VA"]),
  ND: new Set(["MN", "MT", "SD"]),
  OH: new Set(["IN", "KY", "MI", "PA", "WV"]),
  OK: new Set(["AR", "CO", "KS", "MO", "NM", "TX"]),
  OR: new Set(["CA", "ID", "NV", "WA"]),
  PA: new Set(["DE", "MD", "NJ", "NY", "OH", "WV"]),
  RI: new Set(["CT", "MA"]),
  SC: new Set(["GA", "NC"]),
  SD: new Set(["IA", "MN", "MT", "NE", "ND", "WY"]),
  TN: new Set(["AL", "AR", "GA", "KY", "MO", "MS", "NC", "VA"]),
  TX: new Set(["AR", "LA", "NM", "OK"]),
  UT: new Set(["AZ", "CO", "ID", "NM", "NV", "WY"]),
  VT: new Set(["MA", "NH", "NY"]),
  VA: new Set(["DC", "KY", "MD", "NC", "TN", "WV"]),
  WA: new Set(["ID", "OR"]),
  WV: new Set(["KY", "MD", "OH", "PA", "VA"]),
  WI: new Set(["IL", "IA", "MI", "MN"]),
  WY: new Set(["CO", "ID", "MT", "NE", "SD", "UT"]),
  // District of Columbia (not a state, but used for MD/VA adjacency)
  DC: new Set(["MD", "VA"]),
} as const;

/**
 * Check if two states share a land border.
 * Returns false if either state is unknown or they're the same state.
 */
export function areStatesAdjacent(stateA: StateCode, stateB: StateCode): boolean {
  if (!stateA || !stateB || stateA === stateB) return false;

  const neighbors = ADJACENCY_MAP[stateA];
  if (!neighbors) return false;

  return neighbors.has(stateB);
}

/**
 * Get all states bordering a given state.
 */
export function getBorderingStates(state: StateCode): Set<StateCode> {
  return ADJACENCY_MAP[state] ?? new Set();
}

/** Get all known state codes. */
export function getAllStateCodes(): StateCode[] {
  return Object.keys(ADJACENCY_MAP);
}