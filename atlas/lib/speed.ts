import { COUNTRIES, countriesInRegion, getCountry } from "./countries";
import { recordAnswer } from "./memory";
import { generateQuestion } from "./quiz";
import { shuffle, type Rng } from "./random";
import type { Progress, Question } from "./types";

/** Africa 60: sixty seconds, flags only, as many as possible. */
export const SPEED_DURATION_MS = 60_000;
export const SPEED_QUESTION_TYPE = "FLAG_TO_COUNTRY" as const;

export interface SpeedAnswer {
  chosenIndex: number;
  wasCorrect: boolean;
}

export interface SpeedRun {
  /** Epoch ms the run ends. Compared against a clock the caller supplies. */
  endsAt: number;
  /** Countries not yet asked this run; reshuffled when it empties. */
  deck: string[];
  question: Question | null;
  answer: SpeedAnswer | null;
  progress: Progress;
  asked: number;
  correct: number;
  streak: number;
  bestStreak: number;
  /** Country ids missed, in order, without repeats. */
  missed: string[];
  lastCorrectIndex?: number;
  finished: boolean;
}

function freshDeck(rng: Rng): string[] {
  return shuffle(COUNTRIES, rng).map((country) => country.id);
}

/** Draws the next flag. An empty deck reshuffles rather than ending the run. */
export function nextSpeedQuestion(run: SpeedRun, rng: Rng): SpeedRun {
  const deck = run.deck.length > 0 ? run.deck.slice() : freshDeck(rng);
  const countryId = deck.shift()!;
  const country = getCountry(countryId)!;

  return {
    ...run,
    deck,
    answer: null,
    question: generateQuestion({
      country,
      type: SPEED_QUESTION_TYPE,
      pool: countriesInRegion(country.region),
      rng,
      avoidIndex: run.lastCorrectIndex,
    }),
  };
}

export function startSpeedRun(params: {
  progress: Progress;
  rng: Rng;
  now: number;
}): SpeedRun {
  const { progress, rng, now } = params;
  return nextSpeedQuestion(
    {
      endsAt: now + SPEED_DURATION_MS,
      deck: freshDeck(rng),
      question: null,
      answer: null,
      progress,
      asked: 0,
      correct: 0,
      streak: 0,
      bestStreak: 0,
      missed: [],
      finished: false,
    },
    rng,
  );
}

export function remainingMs(run: SpeedRun, now: number): number {
  return Math.max(0, run.endsAt - now);
}

export function isTimeUp(run: SpeedRun, now: number): boolean {
  return now >= run.endsAt;
}

/**
 * Records an answer and holds it for feedback. Answers landing after the
 * buzzer do not count — the run is simply over.
 */
export function answerSpeedQuestion(
  run: SpeedRun,
  chosenIndex: number,
  now: number,
): SpeedRun {
  const question = run.question;
  if (!question || run.answer || run.finished) return run;
  if (isTimeUp(run, now)) return finishSpeedRun(run);

  const wasCorrect = chosenIndex === question.correctIndex;
  const streak = wasCorrect ? run.streak + 1 : 0;

  return {
    ...run,
    // Speed answers feed the same memory model as the learn loop, so a flag
    // missed here comes back in the review queue.
    progress: recordAnswer(
      run.progress,
      question.countryId,
      question.type,
      wasCorrect,
      now,
    ),
    answer: { chosenIndex, wasCorrect },
    asked: run.asked + 1,
    correct: run.correct + (wasCorrect ? 1 : 0),
    streak,
    bestStreak: Math.max(run.bestStreak, streak),
    missed:
      wasCorrect || run.missed.includes(question.countryId)
        ? run.missed
        : [...run.missed, question.countryId],
    lastCorrectIndex: question.correctIndex,
  };
}

/** Clears feedback and draws the next flag, or ends the run if time is up. */
export function advanceSpeed(run: SpeedRun, rng: Rng, now: number): SpeedRun {
  if (run.finished) return run;
  if (isTimeUp(run, now)) return finishSpeedRun(run);
  if (!run.answer) return run;
  return nextSpeedQuestion(run, rng);
}

export function finishSpeedRun(run: SpeedRun): SpeedRun {
  if (run.finished) return run;
  return { ...run, finished: true, question: null, answer: null };
}

export function speedAccuracy(run: SpeedRun): number {
  return run.asked === 0 ? 0 : run.correct / run.asked;
}

/** Country ids missed, ordered as the data file orders them. */
export function missedCountries(run: SpeedRun) {
  return run.missed
    .map((id) => getCountry(id))
    .filter((country) => country !== undefined);
}
