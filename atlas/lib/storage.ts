import { del, get, set } from "idb-keyval";
import { COUNTRIES } from "./countries";
import { QUESTION_TYPES, type ItemStats, type Progress } from "./types";

/**
 * Versioned so a future shape change can be recognised rather than
 * misread. Anything that fails sanitiseProgress is dropped, not repaired.
 */
export const PROGRESS_KEY = "atlas:progress:v1";
export const BEST_SPEED_KEY = "atlas:best-speed:v1";

const VALID_KEYS = new Set(
  COUNTRIES.flatMap((country) =>
    QUESTION_TYPES.map((type) => `${country.id}:${type}`),
  ),
);

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function toStats(value: unknown): ItemStats | null {
  if (value === null || typeof value !== "object") return null;
  const { seen, correct, consecutiveCorrect, lastSeen } = value as Record<
    string,
    unknown
  >;

  if (![seen, correct, consecutiveCorrect].every(isCount)) return null;
  if (typeof lastSeen !== "number" || !Number.isFinite(lastSeen) || lastSeen < 0) {
    return null;
  }
  // Invariants the memory model guarantees. A record breaking them was not
  // written by this app.
  if ((correct as number) > (seen as number)) return null;
  if ((consecutiveCorrect as number) > (correct as number)) return null;

  return {
    seen: seen as number,
    correct: correct as number,
    consecutiveCorrect: consecutiveCorrect as number,
    lastSeen,
  };
}

/**
 * Turns whatever came out of storage into Progress we can trust. Unknown
 * countries, unknown question types and malformed records are dropped;
 * everything else is kept. Never throws.
 */
export function sanitiseProgress(raw: unknown): Progress {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return {};

  const clean: Progress = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_KEYS.has(key)) continue;
    const stats = toStats(value);
    if (stats) clean[key] = stats;
  }
  return clean;
}

function storageAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export async function loadProgress(): Promise<Progress> {
  if (!storageAvailable()) return {};
  try {
    return sanitiseProgress(await get(PROGRESS_KEY));
  } catch {
    // A blocked or broken database should cost the learner their history,
    // not the app.
    return {};
  }
}

export async function saveProgress(progress: Progress): Promise<void> {
  if (!storageAvailable()) return;
  try {
    await set(PROGRESS_KEY, progress);
  } catch {
    // Ignore: a failed write must not interrupt a quiz.
  }
}

export async function clearProgress(): Promise<void> {
  if (!storageAvailable()) return;
  try {
    await del(PROGRESS_KEY);
  } catch {
    // Ignore.
  }
}

/** Best Africa 60 score. Anything that is not a sane count reads as zero. */
export function sanitiseBestSpeed(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) return 0;
  return raw;
}

export async function loadBestSpeed(): Promise<number> {
  if (!storageAvailable()) return 0;
  try {
    return sanitiseBestSpeed(await get(BEST_SPEED_KEY));
  } catch {
    return 0;
  }
}

/** Writes only when the score actually beats what is stored. */
export async function saveBestSpeed(score: number): Promise<number> {
  const best = await loadBestSpeed();
  if (score <= best) return best;
  if (!storageAvailable()) return score;
  try {
    await set(BEST_SPEED_KEY, score);
  } catch {
    // Ignore: a failed write must not interrupt the end card.
  }
  return score;
}
