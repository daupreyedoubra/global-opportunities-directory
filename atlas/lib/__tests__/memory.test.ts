import { describe, expect, it } from "vitest";
import { COUNTRIES, countriesInRegion } from "../countries";
import {
  accuracyByType,
  emptyStats,
  getStats,
  isCountryLearned,
  isLearned,
  itemKey,
  learnedCount,
  recordAnswer,
  reviewQueue,
} from "../memory";
import type { Progress } from "../types";


describe("itemKey", () => {
  it("keys by country and type", () => {
    expect(itemKey("ghana", "FLAG_TO_COUNTRY")).toBe("ghana:FLAG_TO_COUNTRY");
    expect(itemKey("ghana", "COUNTRY_TO_CAPITAL")).toBe("ghana:COUNTRY_TO_CAPITAL");
  });
});

describe("getStats", () => {
  it("gives fresh stats for an item never seen", () => {
    expect(getStats({}, "ghana", "FLAG_TO_COUNTRY")).toEqual(emptyStats());
  });
});

describe("recordAnswer", () => {
  it("counts a correct answer and extends the streak", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1000);
    expect(getStats(progress, "ghana", "FLAG_TO_COUNTRY")).toEqual({
      seen: 1,
      correct: 1,
      consecutiveCorrect: 1,
      lastSeen: 1000,
    });

    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 2000);
    expect(getStats(progress, "ghana", "FLAG_TO_COUNTRY")).toEqual({
      seen: 2,
      correct: 2,
      consecutiveCorrect: 2,
      lastSeen: 2000,
    });
  });

  it("resets the streak to zero on a miss but keeps the history", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1000);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 2000);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 3000);

    expect(getStats(progress, "ghana", "FLAG_TO_COUNTRY")).toEqual({
      seen: 3,
      correct: 2,
      consecutiveCorrect: 0,
      lastSeen: 3000,
    });
  });

  it("keeps the two question types independent", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1000);
    expect(getStats(progress, "ghana", "COUNTRY_TO_CAPITAL")).toEqual(emptyStats());
  });

  it("does not mutate the progress it is given", () => {
    const before: Progress = {};
    const after = recordAnswer(before, "ghana", "FLAG_TO_COUNTRY", true, 1000);
    expect(before).toEqual({});
    expect(after).not.toBe(before);
  });
});

describe("isLearned", () => {
  it("is true at two consecutive correct, not before", () => {
    expect(isLearned({ seen: 5, correct: 4, consecutiveCorrect: 1, lastSeen: 1 })).toBe(false);
    expect(isLearned({ seen: 5, correct: 4, consecutiveCorrect: 2, lastSeen: 1 })).toBe(true);
    expect(isLearned({ seen: 9, correct: 9, consecutiveCorrect: 9, lastSeen: 1 })).toBe(true);
  });

  it("goes back to false after a miss", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 2);
    expect(isLearned(getStats(progress, "ghana", "FLAG_TO_COUNTRY"))).toBe(true);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 3);
    expect(isLearned(getStats(progress, "ghana", "FLAG_TO_COUNTRY"))).toBe(false);
  });
});

describe("isCountryLearned", () => {
  it("needs both question types learned", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 2);
    expect(isCountryLearned(progress, "ghana")).toBe(false);

    progress = recordAnswer(progress, "ghana", "COUNTRY_TO_CAPITAL", true, 3);
    progress = recordAnswer(progress, "ghana", "COUNTRY_TO_CAPITAL", true, 4);
    expect(isCountryLearned(progress, "ghana")).toBe(true);
  });
});

describe("reviewQueue", () => {
  it("starts as every country under both types", () => {
    expect(reviewQueue({}, COUNTRIES)).toHaveLength(COUNTRIES.length * 2);
  });

  it("drops an item once it is learned and brings it back on a miss", () => {
    const west = countriesInRegion("west");
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 2);

    const afterLearning = reviewQueue(progress, west);
    expect(
      afterLearning.some((i) => i.countryId === "ghana" && i.type === "FLAG_TO_COUNTRY"),
    ).toBe(false);

    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 3);
    const afterMiss = reviewQueue(progress, west);
    expect(
      afterMiss.some((i) => i.countryId === "ghana" && i.type === "FLAG_TO_COUNTRY"),
    ).toBe(true);
  });

  it("sorts by lastSeen ascending, with never-seen items first", () => {
    const west = countriesInRegion("west");
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 5000);
    progress = recordAnswer(progress, "mali", "FLAG_TO_COUNTRY", false, 1000);
    progress = recordAnswer(progress, "togo", "FLAG_TO_COUNTRY", false, 3000);

    const queue = reviewQueue(progress, west);
    const timestamps = queue.map((item) => item.stats.lastSeen);
    expect(timestamps).toEqual(timestamps.slice().sort((a, b) => a - b));

    const seenItems = queue.filter((item) => item.stats.lastSeen > 0);
    expect(seenItems.map((item) => item.countryId)).toEqual(["mali", "togo", "ghana"]);
    expect(queue[0].stats.lastSeen).toBe(0);
  });

  it("is deterministic when timestamps tie", () => {
    const west = countriesInRegion("west");
    const first = reviewQueue({}, west).map((i) => `${i.countryId}:${i.type}`);
    const second = reviewQueue({}, west).map((i) => `${i.countryId}:${i.type}`);
    expect(first).toEqual(second);
  });

  it("empties once everything is learned", () => {
    const north = countriesInRegion("north");
    let progress: Progress = {};
    for (const country of north) {
      for (const type of ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const) {
        progress = recordAnswer(progress, country.id, type, true, 1);
        progress = recordAnswer(progress, country.id, type, true, 2);
      }
    }
    expect(reviewQueue(progress, north)).toEqual([]);
  });
});

describe("learnedCount", () => {
  it("counts only countries learned on both types", () => {
    let progress: Progress = {};
    expect(learnedCount(progress, COUNTRIES)).toBe(0);

    for (const type of ["FLAG_TO_COUNTRY", "COUNTRY_TO_CAPITAL"] as const) {
      progress = recordAnswer(progress, "ghana", type, true, 1);
      progress = recordAnswer(progress, "ghana", type, true, 2);
    }
    progress = recordAnswer(progress, "mali", "FLAG_TO_COUNTRY", true, 3);
    progress = recordAnswer(progress, "mali", "FLAG_TO_COUNTRY", true, 4);

    expect(learnedCount(progress, COUNTRIES)).toBe(1);
    expect(learnedCount(progress, countriesInRegion("west"))).toBe(1);
    expect(learnedCount(progress, countriesInRegion("north"))).toBe(0);
  });
});

describe("accuracyByType", () => {
  it("reports zero accuracy before anything is answered", () => {
    expect(accuracyByType({})).toEqual({
      FLAG_TO_COUNTRY: { seen: 0, correct: 0, accuracy: 0 },
      COUNTRY_TO_CAPITAL: { seen: 0, correct: 0, accuracy: 0 },
    });
  });

  it("totals each type separately", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 2);
    progress = recordAnswer(progress, "mali", "FLAG_TO_COUNTRY", true, 3);
    progress = recordAnswer(progress, "mali", "COUNTRY_TO_CAPITAL", false, 4);

    const totals = accuracyByType(progress);
    expect(totals.FLAG_TO_COUNTRY).toEqual({ seen: 3, correct: 2, accuracy: 2 / 3 });
    expect(totals.COUNTRY_TO_CAPITAL).toEqual({ seen: 1, correct: 0, accuracy: 0 });
  });
});

describe("the loop this all exists for", () => {
  it("keeps five countries in the queue until each is right twice running", () => {
    const five = countriesInRegion("west").slice(0, 5);
    let progress: Progress = {};

    // One correct pass: nothing is learned yet, everything is still queued.
    for (const country of five) {
      progress = recordAnswer(progress, country.id, "FLAG_TO_COUNTRY", true, 1);
    }
    expect(reviewQueue(progress, five).filter((i) => i.type === "FLAG_TO_COUNTRY")).toHaveLength(5);

    // Second correct pass clears them.
    for (const country of five) {
      progress = recordAnswer(progress, country.id, "FLAG_TO_COUNTRY", true, 2);
    }
    expect(reviewQueue(progress, five).filter((i) => i.type === "FLAG_TO_COUNTRY")).toHaveLength(0);

    // A miss on one sends that one back, and only that one.
    progress = recordAnswer(progress, five[2].id, "FLAG_TO_COUNTRY", false, 3);
    const back = reviewQueue(progress, five).filter((i) => i.type === "FLAG_TO_COUNTRY");
    expect(back).toHaveLength(1);
    expect(back[0].countryId).toBe(five[2].id);
  });
});
