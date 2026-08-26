import { randomInt, sampleSize, type Rng } from "./random";
import type { Country, Question, QuestionOption, QuestionType } from "./types";

/** What the learner reads on an option button, for a given question type. */
export function optionLabel(country: Country, type: QuestionType): string {
  return type === "FLAG_TO_COUNTRY" ? country.name : country.capital;
}

/**
 * Three distractors for `country`, drawn from its own region.
 *
 * Same region is the point: "which of these four West African flags is Ghana"
 * is a real question, "Ghana or Egypt or Kenya or Morocco" is not. If a region
 * somehow cannot supply three (the data validator forbids it, but a filtered
 * pool might), we top up from the rest of the pool rather than return short.
 *
 * No option label ever repeats — countries whose label collides with the
 * answer's, or with each other's, are dropped before sampling.
 */
export function selectDistractors(
  country: Country,
  pool: readonly Country[],
  type: QuestionType,
  rng: Rng,
  count = 3,
): Country[] {
  const answerLabel = optionLabel(country, type);
  const usedLabels = new Set([answerLabel]);

  const eligible = (candidates: readonly Country[], sameRegionOnly: boolean) =>
    candidates.filter((candidate) => {
      if (candidate.id === country.id) return false;
      if (sameRegionOnly && candidate.region !== country.region) return false;
      return !usedLabels.has(optionLabel(candidate, type));
    });

  const dedupe = (candidates: Country[]) => {
    const seen = new Set<string>();
    return candidates.filter((candidate) => {
      const label = optionLabel(candidate, type);
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    });
  };

  const chosen = sampleSize(dedupe(eligible(pool, true)), count, rng);
  for (const candidate of chosen) usedLabels.add(optionLabel(candidate, type));

  if (chosen.length < count) {
    const topUp = sampleSize(
      dedupe(eligible(pool, false)),
      count - chosen.length,
      rng,
    );
    chosen.push(...topUp);
  }

  return chosen;
}

/**
 * Where the correct answer sits. Random, except it never lands in the slot it
 * occupied on the previous question — two in a row in the same place teaches
 * the position instead of the country.
 */
export function pickCorrectIndex(
  rng: Rng,
  optionCount: number,
  avoidIndex?: number,
): number {
  if (avoidIndex === undefined || avoidIndex < 0 || avoidIndex >= optionCount) {
    return randomInt(rng, optionCount);
  }
  const index = randomInt(rng, optionCount - 1);
  return index >= avoidIndex ? index + 1 : index;
}

export function generateQuestion(params: {
  country: Country;
  type: QuestionType;
  pool: readonly Country[];
  rng: Rng;
  /** correctIndex of the question just asked, so this one lands elsewhere. */
  avoidIndex?: number;
}): Question {
  const { country, type, pool, rng, avoidIndex } = params;

  const distractors = selectDistractors(country, pool, type, rng);
  const optionCount = distractors.length + 1;
  const correctIndex = pickCorrectIndex(rng, optionCount, avoidIndex);

  const options: QuestionOption[] = distractors.map((distractor) => ({
    countryId: distractor.id,
    label: optionLabel(distractor, type),
  }));
  options.splice(correctIndex, 0, {
    countryId: country.id,
    label: optionLabel(country, type),
  });

  return {
    countryId: country.id,
    type,
    ...(type === "FLAG_TO_COUNTRY"
      ? { flagCode: country.flagCode }
      : { countryName: country.name }),
    options,
    correctIndex,
  };
}

export function isCorrectAnswer(question: Question, chosenIndex: number): boolean {
  return chosenIndex === question.correctIndex;
}
