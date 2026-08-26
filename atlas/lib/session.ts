import { COUNTRIES, countriesInRegion } from "./countries";
import { isLearned, getStats, recordAnswer, reviewQueue } from "./memory";
import { generateQuestion } from "./quiz";
import type { Rng } from "./random";
import type {
  Country,
  LearnScope,
  Progress,
  Question,
  QuestionType,
} from "./types";
import { QUESTION_TYPES } from "./types";

/** Countries per learn session. */
export const BATCH_SIZE = 5;

export type SessionPhase = "study" | "quiz" | "complete";

export interface SessionAnswer {
  chosenIndex: number;
  wasCorrect: boolean;
}

export interface Session {
  scope: LearnScope;
  phase: SessionPhase;
  /** The countries this session is about. */
  batch: Country[];
  /** Which study card is showing, during the study phase. */
  studyIndex: number;
  /** Session-local progress. Merged into stored progress by the caller. */
  progress: Progress;
  current: Question | null;
  /** Set while feedback is on screen, cleared by advance(). */
  answer: SessionAnswer | null;
  /** Where the last correct answer sat, so the next one lands elsewhere. */
  lastCorrectIndex?: number;
  asked: number;
  correct: number;
}

/** Every country a scope covers: one region, or all of Africa for review. */
export function scopeCountries(scope: LearnScope): Country[] {
  return scope === "review" ? COUNTRIES : countriesInRegion(scope);
}

/**
 * The five countries this scope owes us most: the review queue restricted to
 * the scope, deduplicated to countries, oldest first. A scope with nothing
 * outstanding falls back to its first five so the screen still works as
 * practice.
 */
export function selectBatch(
  scope: LearnScope,
  progress: Progress,
  size = BATCH_SIZE,
  /** Restrict to these country ids — how "Review these" from Africa 60 works. */
  only?: readonly string[],
): Country[] {
  const allowed = only ? new Set(only) : null;
  const countries = scopeCountries(scope).filter(
    (country) => !allowed || allowed.has(country.id),
  );
  const byId = new Map(countries.map((country) => [country.id, country]));

  const batch: Country[] = [];
  const taken = new Set<string>();
  for (const item of reviewQueue(progress, countries)) {
    if (taken.has(item.countryId)) continue;
    taken.add(item.countryId);
    const country = byId.get(item.countryId);
    if (country) batch.push(country);
    if (batch.length === size) break;
  }

  if (batch.length === 0) return countries.slice(0, size);
  return batch;
}

/** Every country/type pair in the batch that is not yet learned, oldest first. */
export function sessionQueue(session: Session): Array<{
  countryId: string;
  type: QuestionType;
}> {
  return reviewQueue(session.progress, session.batch).map(
    ({ countryId, type }) => ({ countryId, type }),
  );
}

/** How many of the batch's items (countries x types) are done. */
export function sessionTotals(session: Session): {
  learned: number;
  total: number;
} {
  let learned = 0;
  for (const country of session.batch) {
    for (const type of QUESTION_TYPES) {
      if (isLearned(getStats(session.progress, country.id, type))) learned++;
    }
  }
  return { learned, total: session.batch.length * QUESTION_TYPES.length };
}

export function startSession(params: {
  scope: LearnScope;
  progress: Progress;
  size?: number;
  only?: readonly string[];
}): Session {
  const { scope, progress, size, only } = params;
  return {
    scope,
    phase: "study",
    batch: selectBatch(scope, progress, size, only),
    studyIndex: 0,
    progress,
    current: null,
    answer: null,
    asked: 0,
    correct: 0,
  };
}

/** Advances the study cards; the last card starts the quiz. */
export function nextStudyCard(session: Session, rng: Rng): Session {
  if (session.phase !== "study") return session;
  if (session.studyIndex < session.batch.length - 1) {
    return { ...session, studyIndex: session.studyIndex + 1 };
  }
  return beginQuiz(session, rng);
}

export function beginQuiz(session: Session, rng: Rng): Session {
  return nextQuestion({ ...session, phase: "quiz", answer: null }, rng);
}

/**
 * Pulls the head of the queue and builds a question for it. An empty queue
 * means every item in the batch is learned, and the session is done.
 */
export function nextQuestion(session: Session, rng: Rng): Session {
  const [head] = sessionQueue(session);
  if (!head) {
    return { ...session, phase: "complete", current: null, answer: null };
  }

  const country = session.batch.find((c) => c.id === head.countryId);
  if (!country) {
    return { ...session, phase: "complete", current: null, answer: null };
  }

  const question = generateQuestion({
    country,
    type: head.type,
    // Distractors come from the answer's own region, not just the batch of
    // five — otherwise the same four names cycle all session. In a review
    // session the batch spans regions, so this is per question, not per
    // session.
    pool: countriesInRegion(country.region),
    rng,
    avoidIndex: session.lastCorrectIndex,
  });

  return { ...session, current: question, answer: null };
}

/**
 * Records an answer and holds it on screen. The caller shows feedback, then
 * calls advance(). A wrong answer resets that item's streak, which is what
 * puts it back in the queue.
 */
export function answerCurrent(
  session: Session,
  chosenIndex: number,
  now: number,
): Session {
  const question = session.current;
  if (!question || session.answer) return session;

  const wasCorrect = chosenIndex === question.correctIndex;
  return {
    ...session,
    progress: recordAnswer(
      session.progress,
      question.countryId,
      question.type,
      wasCorrect,
      now,
    ),
    answer: { chosenIndex, wasCorrect },
    lastCorrectIndex: question.correctIndex,
    asked: session.asked + 1,
    correct: session.correct + (wasCorrect ? 1 : 0),
  };
}

/** Clears feedback and moves to the next question, or completes the session. */
export function advance(session: Session, rng: Rng): Session {
  if (!session.answer) return session;
  return nextQuestion(session, rng);
}

/** How long the answer stays on screen, in ms. */
export const FEEDBACK_MS = { correct: 400, wrong: 1500 } as const;

export function feedbackDelay(answer: SessionAnswer): number {
  return answer.wasCorrect ? FEEDBACK_MS.correct : FEEDBACK_MS.wrong;
}
