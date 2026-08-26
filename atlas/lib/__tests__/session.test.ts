import { describe, expect, it } from "vitest";
import { COUNTRIES, countriesInRegion } from "../countries";
import { getStats, isLearned, recordAnswer, reviewQueue } from "../memory";
import { createRng } from "../random";
import {
  advance,
  answerCurrent,
  beginQuiz,
  feedbackDelay,
  nextStudyCard,
  selectBatch,
  sessionQueue,
  sessionTotals,
  startSession,
  type Session,
} from "../session";
import type { Progress } from "../types";

const rng = () => createRng(1234);

/** Plays a session through, answering correctly or not per the callback. */
function play(
  session: Session,
  answerCorrectly: (session: Session) => boolean,
  maxSteps = 500,
): { session: Session; steps: number } {
  const random = rng();
  let current = session;
  let steps = 0;

  while (current.phase !== "complete" && steps < maxSteps) {
    steps++;
    const question = current.current!;
    const wrongIndex = (question.correctIndex + 1) % question.options.length;
    const chosen = answerCorrectly(current) ? question.correctIndex : wrongIndex;
    current = answerCurrent(current, chosen, steps * 1000);
    current = advance(current, random);
  }

  return { session: current, steps };
}

describe("selectBatch", () => {
  it("takes five countries from the region", () => {
    const batch = selectBatch("west", {});
    expect(batch).toHaveLength(5);
    for (const country of batch) expect(country.region).toBe("west");
    expect(new Set(batch.map((c) => c.id)).size).toBe(5);
  });

  it("takes the whole region when it holds fewer than five", () => {
    // North has six, so ask for more than exist.
    expect(selectBatch("north", {}, 10)).toHaveLength(6);
  });

  it("prefers the countries owed longest", () => {
    const west = countriesInRegion("west");
    let progress: Progress = {};
    // Learn everything, then un-learn one country with a stale timestamp.
    for (const country of west) {
      for (const type of ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const) {
        progress = recordAnswer(progress, country.id, type, true, 5000);
        progress = recordAnswer(progress, country.id, type, true, 6000);
      }
    }
    progress = recordAnswer(progress, "togo", "FLAG_TO_COUNTRY", false, 100);

    const batch = selectBatch("west", progress);
    expect(batch[0].id).toBe("togo");
  });

  it("falls back to the region's first countries when nothing is owed", () => {
    const west = countriesInRegion("west");
    let progress: Progress = {};
    for (const country of west) {
      for (const type of ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const) {
        progress = recordAnswer(progress, country.id, type, true, 1);
        progress = recordAnswer(progress, country.id, type, true, 2);
      }
    }
    expect(reviewQueue(progress, west)).toEqual([]);
    expect(selectBatch("west", progress)).toHaveLength(5);
  });
});

describe("the study phase", () => {
  it("shows one card per country, then starts the quiz", () => {
    const random = rng();
    let session = startSession({ scope: "west", progress: {} });
    expect(session.phase).toBe("study");
    expect(session.studyIndex).toBe(0);
    expect(session.current).toBeNull();

    for (let i = 1; i < session.batch.length; i++) {
      session = nextStudyCard(session, random);
      expect(session.phase).toBe("study");
      expect(session.studyIndex).toBe(i);
    }

    session = nextStudyCard(session, random);
    expect(session.phase).toBe("quiz");
    expect(session.current).not.toBeNull();
  });
});

describe("the quiz loop", () => {
  it("asks about ten items — five countries, both types", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    expect(sessionQueue(session)).toHaveLength(10);
    expect(sessionTotals(session)).toEqual({ learned: 0, total: 10 });
  });

  it("only ever asks about the batch", () => {
    const session = beginQuiz(startSession({ scope: "east", progress: {} }), rng());
    const batchIds = new Set(session.batch.map((c) => c.id));
    const random = rng();

    let current = session;
    for (let i = 0; i < 60 && current.phase !== "complete"; i++) {
      expect(batchIds.has(current.current!.countryId)).toBe(true);
      current = answerCurrent(current, current.current!.correctIndex, (i + 1) * 1000);
      current = advance(current, random);
    }
  });

  it("completes in exactly twenty questions when every answer is right", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const { session: finished, steps } = play(session, () => true);

    expect(finished.phase).toBe("complete");
    expect(finished.current).toBeNull();
    expect(steps).toBe(20); // 10 items x 2 consecutive correct
    expect(finished.asked).toBe(20);
    expect(finished.correct).toBe(20);
    expect(sessionTotals(finished)).toEqual({ learned: 10, total: 10 });
  });

  it("does not finish on a single correct pass", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const random = rng();
    let current = session;

    for (let i = 0; i < 10; i++) {
      current = answerCurrent(current, current.current!.correctIndex, (i + 1) * 1000);
      current = advance(current, random);
    }

    expect(current.phase).toBe("quiz");
    expect(sessionTotals(current).learned).toBe(0);
  });

  it("sends a wrong answer back to the queue", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const random = rng();

    // Get one item to a streak of one.
    let current = answerCurrent(session, session.current!.correctIndex, 1000);
    const { countryId, type } = session.current!;
    expect(getStats(current.progress, countryId, type).consecutiveCorrect).toBe(1);

    // Walk to that item's next appearance and miss it.
    current = advance(current, random);
    let guard = 0;
    while (
      !(current.current!.countryId === countryId && current.current!.type === type) &&
      guard++ < 40
    ) {
      current = answerCurrent(current, current.current!.correctIndex, guard * 1000);
      current = advance(current, random);
    }

    const wrongIndex = (current.current!.correctIndex + 1) % 4;
    current = answerCurrent(current, wrongIndex, 99000);

    expect(current.answer).toEqual({ chosenIndex: wrongIndex, wasCorrect: false });
    expect(getStats(current.progress, countryId, type).consecutiveCorrect).toBe(0);
    expect(isLearned(getStats(current.progress, countryId, type))).toBe(false);
    expect(
      sessionQueue(current).some((i) => i.countryId === countryId && i.type === type),
    ).toBe(true);
  });

  it("still terminates when the first answer to everything is wrong", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const missed = new Set<string>();
    const { session: finished } = play(session, (current) => {
      const key = `${current.current!.countryId}:${current.current!.type}`;
      if (missed.has(key)) return true;
      missed.add(key);
      return false;
    });

    expect(finished.phase).toBe("complete");
    expect(finished.asked).toBe(30); // 10 misses + 20 correct
    expect(finished.correct).toBe(20);
    expect(sessionTotals(finished)).toEqual({ learned: 10, total: 10 });
  });

  it("never repeats the correct slot between consecutive questions", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const random = rng();
    let current = session;
    let previous: number | undefined;

    while (current.phase !== "complete") {
      expect(current.current!.correctIndex).not.toBe(previous);
      previous = current.current!.correctIndex;
      current = answerCurrent(current, current.current!.correctIndex, (current.asked + 1) * 1000);
      current = advance(current, random);
    }
  });

  it("draws options from the whole region, not just the batch", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const random = rng();
    const batchIds = new Set(session.batch.map((c) => c.id));
    const optionIds = new Set<string>();

    let current = session;
    while (current.phase !== "complete") {
      for (const option of current.current!.options) optionIds.add(option.countryId);
      current = answerCurrent(current, current.current!.correctIndex, (current.asked + 1) * 1000);
      current = advance(current, random);
    }

    expect(optionIds.size).toBeGreaterThan(batchIds.size);
  });

  it("carries prior progress in, so a half-learned batch is shorter", () => {
    const fresh = startSession({ scope: "west", progress: {} });
    let progress: Progress = {};
    for (const country of fresh.batch) {
      progress = recordAnswer(progress, country.id, "FLAG_TO_COUNTRY", true, 1);
      progress = recordAnswer(progress, country.id, "FLAG_TO_COUNTRY", true, 2);
    }

    const resumed = beginQuiz(startSession({ scope: "west", progress }), rng());
    expect(sessionTotals(resumed)).toEqual({ learned: 5, total: 10 });
    expect(play(resumed, () => true).steps).toBe(10);
  });
});

describe("answerCurrent", () => {
  it("ignores a second answer while feedback is showing", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const answered = answerCurrent(session, session.current!.correctIndex, 1000);
    const again = answerCurrent(answered, 0, 2000);
    expect(again).toBe(answered);
    expect(again.asked).toBe(1);
  });

  it("does not mutate the session it is given", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    const answered = answerCurrent(session, session.current!.correctIndex, 1000);
    expect(session.answer).toBeNull();
    expect(session.asked).toBe(0);
    expect(answered).not.toBe(session);
  });
});

describe("advance", () => {
  it("does nothing until an answer has been given", () => {
    const session = beginQuiz(startSession({ scope: "west", progress: {} }), rng());
    expect(advance(session, rng())).toBe(session);
  });
});

describe("feedbackDelay", () => {
  it("is 400ms for correct and 1500ms for wrong", () => {
    expect(feedbackDelay({ chosenIndex: 0, wasCorrect: true })).toBe(400);
    expect(feedbackDelay({ chosenIndex: 0, wasCorrect: false })).toBe(1500);
  });
});

describe("review sessions", () => {
  it("draws its batch from every region, not one", () => {
    const west = countriesInRegion("west");
    let progress: Progress = {};
    // Learn all of west, so the neediest countries lie elsewhere.
    for (const country of west) {
      for (const type of ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const) {
        progress = recordAnswer(progress, country.id, type, true, 1);
        progress = recordAnswer(progress, country.id, type, true, 2);
      }
    }

    const batch = selectBatch("review", progress);
    expect(batch).toHaveLength(5);
    for (const country of batch) expect(country.region).not.toBe("west");
  });

  it("still asks four same-region options for each country", () => {
    const session = beginQuiz(startSession({ scope: "review", progress: {} }), rng());
    const random = rng();
    let current = session;

    while (current.phase !== "complete") {
      const question = current.current!;
      const answerRegion = COUNTRIES.find((c) => c.id === question.countryId)!.region;
      for (const option of question.options) {
        expect(COUNTRIES.find((c) => c.id === option.countryId)!.region).toBe(
          answerRegion,
        );
      }
      current = answerCurrent(current, question.correctIndex, (current.asked + 1) * 1000);
      current = advance(current, random);
    }
  });

  it("completes like any other session", () => {
    const session = beginQuiz(startSession({ scope: "review", progress: {} }), rng());
    const { session: finished, steps } = play(session, () => true);
    expect(finished.phase).toBe("complete");
    expect(steps).toBe(20);
  });

  it("shrinks the global review queue when it finishes", () => {
    const before = reviewQueue({}, COUNTRIES).length;
    const session = beginQuiz(startSession({ scope: "review", progress: {} }), rng());
    const { session: finished } = play(session, () => true);
    expect(reviewQueue(finished.progress, COUNTRIES).length).toBe(before - 10);
  });
});
