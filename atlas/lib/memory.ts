import type {
  Country,
  ItemStats,
  Progress,
  QuestionType,
  ReviewItem,
} from "./types";
import { QUESTION_TYPES } from "./types";

/** Two consecutive correct answers and the item is learned. That is the bar. */
export const LEARNED_THRESHOLD = 2;

export function itemKey(countryId: string, type: QuestionType): string {
  return `${countryId}:${type}`;
}

export function emptyStats(): ItemStats {
  return { seen: 0, correct: 0, consecutiveCorrect: 0, lastSeen: 0 };
}

export function getStats(
  progress: Progress,
  countryId: string,
  type: QuestionType,
): ItemStats {
  return progress[itemKey(countryId, type)] ?? emptyStats();
}

export function isLearned(stats: ItemStats): boolean {
  return stats.consecutiveCorrect >= LEARNED_THRESHOLD;
}

export function isCountryLearned(progress: Progress, countryId: string): boolean {
  return QUESTION_TYPES.every((type) =>
    isLearned(getStats(progress, countryId, type)),
  );
}

/**
 * The whole algorithm: a right answer adds one to the streak, a wrong answer
 * puts it back to zero. No intervals, no ease factors.
 */
export function recordAnswer(
  progress: Progress,
  countryId: string,
  type: QuestionType,
  wasCorrect: boolean,
  now: number,
): Progress {
  const previous = getStats(progress, countryId, type);
  const next: ItemStats = {
    seen: previous.seen + 1,
    correct: previous.correct + (wasCorrect ? 1 : 0),
    consecutiveCorrect: wasCorrect ? previous.consecutiveCorrect + 1 : 0,
    lastSeen: now,
  };
  return { ...progress, [itemKey(countryId, type)]: next };
}

/**
 * Everything not yet learned, oldest first. Never-seen items carry lastSeen 0,
 * so they naturally come before anything already attempted.
 */
export function reviewQueue(
  progress: Progress,
  countries: readonly Country[],
): ReviewItem[] {
  const queue: ReviewItem[] = [];
  for (const country of countries) {
    for (const type of QUESTION_TYPES) {
      const stats = getStats(progress, country.id, type);
      if (!isLearned(stats)) queue.push({ countryId: country.id, type, stats });
    }
  }
  return queue.sort(
    (a, b) =>
      a.stats.lastSeen - b.stats.lastSeen ||
      a.countryId.localeCompare(b.countryId) ||
      a.type.localeCompare(b.type),
  );
}

/** A country counts as learned only when both of its question types are. */
export function learnedCount(
  progress: Progress,
  countries: readonly Country[],
): number {
  return countries.filter((country) => isCountryLearned(progress, country.id))
    .length;
}

export function accuracyByType(
  progress: Progress,
): Record<QuestionType, { seen: number; correct: number; accuracy: number }> {
  const totals = {
    FLAG_TO_COUNTRY: { seen: 0, correct: 0, accuracy: 0 },
    COUNTRY_TO_CAPITAL: { seen: 0, correct: 0, accuracy: 0 },
  };
  for (const [key, stats] of Object.entries(progress)) {
    const type = key.slice(key.indexOf(":") + 1) as QuestionType;
    const bucket = totals[type];
    if (!bucket) continue;
    bucket.seen += stats.seen;
    bucket.correct += stats.correct;
  }
  for (const bucket of Object.values(totals)) {
    bucket.accuracy = bucket.seen === 0 ? 0 : bucket.correct / bucket.seen;
  }
  return totals;
}
