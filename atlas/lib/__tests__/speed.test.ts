import { describe, expect, it } from "vitest";
import { COUNTRIES, getCountry } from "../countries";
import { getStats, reviewQueue } from "../memory";
import { createRng } from "../random";
import {
  SPEED_DURATION_MS,
  advanceSpeed,
  answerSpeedQuestion,
  finishSpeedRun,
  isTimeUp,
  missedCountries,
  remainingMs,
  speedAccuracy,
  startSpeedRun,
  type SpeedRun,
} from "../speed";

const START = 1_000_000;
const rng = () => createRng(4242);

function run(answers: (run: SpeedRun) => boolean, ticksOf = 1000, from = START) {
  const random = rng();
  let current = startSpeedRun({ progress: {}, rng: random, now: from });
  let now = from;

  while (!current.finished) {
    now += ticksOf;
    if (isTimeUp(current, now)) {
      current = finishSpeedRun(current);
      break;
    }
    const question = current.question!;
    const chosen = answers(current)
      ? question.correctIndex
      : (question.correctIndex + 1) % question.options.length;
    current = answerSpeedQuestion(current, chosen, now);
    current = advanceSpeed(current, random, now);
  }

  return current;
}

describe("startSpeedRun", () => {
  it("runs for sixty seconds and opens with a flag question", () => {
    const speed = startSpeedRun({ progress: {}, rng: rng(), now: START });
    expect(speed.endsAt).toBe(START + SPEED_DURATION_MS);
    expect(SPEED_DURATION_MS).toBe(60_000);
    expect(speed.question?.type).toBe("FLAG_TO_COUNTRY");
    expect(speed.question?.flagCode).toBeTruthy();
    expect(speed.question?.countryName).toBeUndefined();
    expect(speed.question?.options).toHaveLength(4);
    expect(speed.finished).toBe(false);
  });

  it("reports time remaining, floored at zero", () => {
    const speed = startSpeedRun({ progress: {}, rng: rng(), now: START });
    expect(remainingMs(speed, START)).toBe(60_000);
    expect(remainingMs(speed, START + 20_000)).toBe(40_000);
    expect(remainingMs(speed, START + 90_000)).toBe(0);
    expect(isTimeUp(speed, START + 59_999)).toBe(false);
    expect(isTimeUp(speed, START + 60_000)).toBe(true);
  });
});

describe("question selection", () => {
  it("asks flags only, always four same-region options", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });

    for (let i = 0; i < 120; i++) {
      const question = speed.question!;
      expect(question.type).toBe("FLAG_TO_COUNTRY");
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options.map((o) => o.label)).size).toBe(4);

      const answerRegion = getCountry(question.countryId)!.region;
      for (const option of question.options) {
        expect(getCountry(option.countryId)!.region).toBe(answerRegion);
      }

      speed = answerSpeedQuestion(speed, question.correctIndex, START + i);
      speed = advanceSpeed(speed, random, START + i);
    }
  });

  it("works through every country before repeating one", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    const asked: string[] = [];

    for (let i = 0; i < COUNTRIES.length; i++) {
      asked.push(speed.question!.countryId);
      speed = answerSpeedQuestion(speed, speed.question!.correctIndex, START + i);
      speed = advanceSpeed(speed, random, START + i);
    }

    expect(new Set(asked).size).toBe(COUNTRIES.length);
  });

  it("reshuffles rather than running out", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    for (let i = 0; i < COUNTRIES.length + 10; i++) {
      expect(speed.question).not.toBeNull();
      speed = answerSpeedQuestion(speed, speed.question!.correctIndex, START + i);
      speed = advanceSpeed(speed, random, START + i);
    }
    expect(speed.finished).toBe(false);
  });

  it("never repeats the correct slot between consecutive questions", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    let previous: number | undefined;

    for (let i = 0; i < 100; i++) {
      expect(speed.question!.correctIndex).not.toBe(previous);
      previous = speed.question!.correctIndex;
      speed = answerSpeedQuestion(speed, speed.question!.correctIndex, START + i);
      speed = advanceSpeed(speed, random, START + i);
    }
  });
});

describe("scoring", () => {
  it("counts every answer and its accuracy", () => {
    const finished = run((r) => r.asked % 2 === 0, 1000);
    expect(finished.asked).toBe(59);
    expect(finished.correct).toBe(30);
    expect(speedAccuracy(finished)).toBeCloseTo(30 / 59);
  });

  it("is zero accuracy with nothing answered", () => {
    const speed = startSpeedRun({ progress: {}, rng: rng(), now: START });
    expect(speedAccuracy(speed)).toBe(0);
  });

  it("tracks the best streak, not just the last one", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    // Right, right, right, wrong, right, right.
    const pattern = [true, true, true, false, true, true];
    pattern.forEach((correct, i) => {
      const question = speed.question!;
      const chosen = correct
        ? question.correctIndex
        : (question.correctIndex + 1) % 4;
      speed = answerSpeedQuestion(speed, chosen, START + i);
      speed = advanceSpeed(speed, random, START + i);
    });

    expect(speed.streak).toBe(2);
    expect(speed.bestStreak).toBe(3);
  });
});

describe("missed countries", () => {
  it("collects each missed country once, in order", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    const expected: string[] = [];

    for (let i = 0; i < 8; i++) {
      const question = speed.question!;
      const missIt = i % 2 === 0;
      if (missIt) expected.push(question.countryId);
      speed = answerSpeedQuestion(
        speed,
        missIt ? (question.correctIndex + 1) % 4 : question.correctIndex,
        START + i,
      );
      speed = advanceSpeed(speed, random, START + i);
    }

    expect(speed.missed).toEqual(expected);
    expect(missedCountries(speed).map((c) => c.id)).toEqual(expected);
  });

  it("does not list a country twice when missed twice", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    const first = speed.question!.countryId;

    // Miss it, then walk the deck round until it comes back and miss it again.
    speed = answerSpeedQuestion(speed, (speed.question!.correctIndex + 1) % 4, START);
    speed = advanceSpeed(speed, random, START);

    let guard = 0;
    while (speed.question!.countryId !== first && guard++ < 200) {
      speed = answerSpeedQuestion(speed, speed.question!.correctIndex, START + guard);
      speed = advanceSpeed(speed, random, START + guard);
    }
    speed = answerSpeedQuestion(speed, (speed.question!.correctIndex + 1) % 4, START + 500);

    expect(speed.missed.filter((id) => id === first)).toHaveLength(1);
  });
});

describe("the memory model", () => {
  it("records speed answers, so a missed flag returns to the review queue", () => {
    const random = rng();
    let speed = startSpeedRun({ progress: {}, rng: random, now: START });
    const missedId = speed.question!.countryId;

    // Miss the first, then answer four correctly.
    speed = answerSpeedQuestion(speed, (speed.question!.correctIndex + 1) % 4, START);
    speed = advanceSpeed(speed, random, START);
    for (let i = 1; i <= 4; i++) {
      speed = answerSpeedQuestion(speed, speed.question!.correctIndex, START + i);
      speed = advanceSpeed(speed, random, START + i);
    }

    expect(getStats(speed.progress, missedId, "FLAG_TO_COUNTRY")).toMatchObject({
      seen: 1,
      correct: 0,
      consecutiveCorrect: 0,
    });
    expect(
      reviewQueue(speed.progress, COUNTRIES).some(
        (item) => item.countryId === missedId && item.type === "FLAG_TO_COUNTRY",
      ),
    ).toBe(true);
  });

  it("does not touch COUNTRY_TO_CAPITAL", () => {
    const finished = run(() => true, 5000);
    for (const key of Object.keys(finished.progress)) {
      expect(key.endsWith(":FLAG_TO_COUNTRY")).toBe(true);
    }
  });
});

describe("the buzzer", () => {
  it("ends the run once sixty seconds are up", () => {
    const finished = run(() => true, 7000);
    expect(finished.finished).toBe(true);
    expect(finished.question).toBeNull();
    expect(finished.answer).toBeNull();
  });

  it("refuses answers after time is up", () => {
    const random = rng();
    const speed = startSpeedRun({ progress: {}, rng: random, now: START });
    const late = answerSpeedQuestion(speed, speed.question!.correctIndex, START + 60_001);

    expect(late.finished).toBe(true);
    expect(late.asked).toBe(0);
    expect(late.correct).toBe(0);
  });

  it("ignores a second answer while feedback is showing", () => {
    const speed = startSpeedRun({ progress: {}, rng: rng(), now: START });
    const answered = answerSpeedQuestion(speed, speed.question!.correctIndex, START + 1);
    expect(answerSpeedQuestion(answered, 0, START + 2)).toBe(answered);
  });

  it("does nothing further once finished", () => {
    const finished = finishSpeedRun(
      startSpeedRun({ progress: {}, rng: rng(), now: START }),
    );
    expect(finishSpeedRun(finished)).toBe(finished);
    expect(advanceSpeed(finished, rng(), START + 1)).toBe(finished);
    expect(answerSpeedQuestion(finished, 0, START + 1)).toBe(finished);
  });
});
