export const REGIONS = ["north", "west", "central", "east", "southern"] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_LABELS: Record<Region, string> = {
  north: "North Africa",
  west: "West Africa",
  central: "Central Africa",
  east: "East Africa",
  southern: "Southern Africa",
};

export interface Country {
  id: string;
  name: string;
  capital: string;
  region: Region;
  flagCode: string;
}

/** The only two question types in V1. */
export const QUESTION_TYPES = ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface QuestionOption {
  /** The country this option stands for — the answer key, not the display text. */
  countryId: string;
  label: string;
}

export interface Question {
  countryId: string;
  type: QuestionType;
  /** Set for FLAG_TO_COUNTRY: the flag to show. */
  flagCode?: string;
  /** Set for COUNTRY_TO_CAPITAL: the country name to show. */
  countryName?: string;
  options: QuestionOption[];
  correctIndex: number;
}

/** What we remember about one country under one question type. Nothing more. */
export interface ItemStats {
  seen: number;
  correct: number;
  consecutiveCorrect: number;
  /** Epoch ms of the last answer. 0 means never seen. */
  lastSeen: number;
}

/** Keyed by `${countryId}:${questionType}`. */
export type Progress = Record<string, ItemStats>;

/** One country/type pair the learner still owes us. */
export interface ReviewItem {
  countryId: string;
  type: QuestionType;
  stats: ItemStats;
}

/**
 * What a learn session covers: one region, or the review queue across all of
 * Africa. Both run the same screen and the same loop.
 */
export type LearnScope = Region | "review";
