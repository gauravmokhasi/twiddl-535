/**
 * Feedback calculations for guesses vs the puzzle answer.
 *
 * All calculations are pure functions of politician attributes — no DB,
 * no network, no UI. Easy to unit test exhaustively.
 */

import { closenessColor, directionIndicator, Thresholds, DEFAULT_AGE_THRESHOLDS, DEFAULT_TENURE_THRESHOLDS } from "./thresholds";
import { areStatesAdjacent } from "./adjacency";
import {
  calculateTenureYearsAsOf,
  CongressionalTerm,
} from "./tenure";

export type FeedbackColor = "green" | "orange" | "red";
export type Direction = "older" | "younger" | "same";

export interface PoliticianAttributes {
  id: string;
  name: string;
  state: string;
  party: string;
  chamber: string;
  gender: string;
  born_on: string | Date | null;
  terms: CongressionalTerm[];
}

export interface StateFeedback {
  color: FeedbackColor;
  detail: "same" | "bordering" | "other";
}

export interface PartyFeedback {
  color: FeedbackColor;
  match: boolean;
}

export interface ChamberFeedback {
  color: FeedbackColor;
  match: boolean;
}

export interface AgeFeedback {
  color: FeedbackColor;
  direction: Direction;
  yearsDifference: number;
}

export interface GenderFeedback {
  color: FeedbackColor;
  match: boolean;
}

export interface TenureFeedback {
  color: FeedbackColor;
  direction: Direction;
  yearsDifference: number;
}

export interface GuessFeedback {
  state: StateFeedback;
  party: PartyFeedback;
  chamber: ChamberFeedback;
  age: AgeFeedback;
  gender: GenderFeedback;
  tenure: TenureFeedback;
  correct: boolean;
}

/**
 * Calculate all feedback for a guess against the answer.
 * Pure function — no side effects.
 */
export function calculateFeedback(
  guess: PoliticianAttributes,
  answer: PoliticianAttributes,
  asOf: Date,
  ageThresholds: Thresholds = DEFAULT_AGE_THRESHOLDS,
  tenureThresholds: Thresholds = DEFAULT_TENURE_THRESHOLDS
): GuessFeedback {
  const correct = guess.id === answer.id;

  const state = calculateStateFeedback(guess.state, answer.state);
  const party = calculatePartyFeedback(guess.party, answer.party);
  const chamber = calculateChamberFeedback(guess.chamber, answer.chamber);
  const age = calculateAgeFeedback(
    guess.born_on,
    answer.born_on,
    asOf,
    ageThresholds
  );
  const gender = calculateGenderFeedback(guess.gender, answer.gender);
  const tenure = calculateTenureFeedback(
    guess.terms,
    answer.terms,
    asOf,
    tenureThresholds
  );

  return { state, party, chamber, age, gender, tenure, correct };
}

function calculateStateFeedback(
  guessState: string,
  answerState: string
): StateFeedback {
  if (guessState === answerState) {
    return { color: "green", detail: "same" };
  }
  if (areStatesAdjacent(guessState, answerState)) {
    return { color: "orange", detail: "bordering" };
  }
  return { color: "red", detail: "other" };
}

function calculatePartyFeedback(
  guessParty: string,
  answerParty: string
): PartyFeedback {
  const match = guessParty === answerParty;
  return { color: match ? "green" : "red", match };
}

function calculateChamberFeedback(
  guessChamber: string,
  answerChamber: string
): ChamberFeedback {
  const match = guessChamber === answerChamber;
  return { color: match ? "green" : "red", match };
}

function calculateAgeFeedback(
  guessBornOn: string | Date | null,
  answerBornOn: string | Date | null,
  asOf: Date,
  thresholds: { greenMax: number; orangeMax: number }
): AgeFeedback {
  const guessAge = calculateAge(guessBornOn, asOf);
  const answerAge = calculateAge(answerBornOn, asOf);

  if (guessAge === null || answerAge === null) {
    return { color: "red", direction: "same", yearsDifference: 0 };
  }

  const diff = guessAge - answerAge; // positive = guess is older
  return {
    color: closenessColor(diff, thresholds),
    direction: directionIndicator(diff),
    yearsDifference: Math.round(Math.abs(diff)),
  };
}

function calculateGenderFeedback(
  guessGender: string,
  answerGender: string
): GenderFeedback {
  const match = guessGender === answerGender;
  return { color: match ? "green" : "red", match };
}

function calculateTenureFeedback(
  guessTerms: CongressionalTerm[],
  answerTerms: CongressionalTerm[],
  asOf: Date,
  thresholds: { greenMax: number; orangeMax: number }
): TenureFeedback {
  const guessTenure = calculateTenureYearsAsOf(guessTerms, asOf);
  const answerTenure = calculateTenureYearsAsOf(answerTerms, asOf);

  const diff = guessTenure - answerTenure; // positive = guess has more tenure
  return {
    color: closenessColor(diff, thresholds),
    direction: directionIndicator(diff),
    yearsDifference: Math.round(Math.abs(diff)),
  };
}

/**
 * Calculate age in years as of a given date.
 * Returns null if born_on is missing or invalid.
 */
function calculateAge(
  bornOn: string | Date | null,
  asOf: Date
): number | null {
  if (!bornOn) return null;

  const birth = new Date(bornOn);
  if (isNaN(birth.getTime())) return null;

  let years = asOf.getFullYear() - birth.getFullYear();
  const monthDiff = asOf.getMonth() - birth.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && asOf.getDate() < birth.getDate())
  ) {
    years -= 1;
  }

  return years;
}