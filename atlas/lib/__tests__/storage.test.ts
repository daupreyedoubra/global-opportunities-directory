import { describe, expect, it } from "vitest";
import { recordAnswer } from "../memory";
import { sanitiseProgress } from "../storage";
import type { Progress } from "../types";

const validStats = { seen: 3, correct: 2, consecutiveCorrect: 1, lastSeen: 1000 };

describe("sanitiseProgress", () => {
  it("passes through a record this app wrote", () => {
    let progress: Progress = {};
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", true, 1000);
    progress = recordAnswer(progress, "ghana", "FLAG_TO_COUNTRY", false, 2000);
    progress = recordAnswer(progress, "mali", "COUNTRY_TO_CAPITAL", true, 3000);

    expect(sanitiseProgress(progress)).toEqual(progress);
  });

  it("returns empty progress for anything that is not an object", () => {
    for (const value of [null, undefined, 4, "progress", true, []]) {
      expect(sanitiseProgress(value)).toEqual({});
    }
  });

  it("drops keys for countries and question types it does not know", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": validStats,
      "atlantis:FLAG_TO_COUNTRY": validStats,
      "ghana:FLAG_TO_CURRENCY": validStats,
      "ghana": validStats,
      "": validStats,
    };
    expect(Object.keys(sanitiseProgress(raw))).toEqual(["ghana:FLAG_TO_COUNTRY"]);
  });

  it("drops records with missing or non-numeric fields", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": { seen: 1, correct: 1, consecutiveCorrect: 1 },
      "mali:FLAG_TO_COUNTRY": { ...validStats, seen: "three" },
      "togo:FLAG_TO_COUNTRY": null,
      "benin:FLAG_TO_COUNTRY": "learned",
      "niger:FLAG_TO_COUNTRY": validStats,
    };
    expect(Object.keys(sanitiseProgress(raw))).toEqual(["niger:FLAG_TO_COUNTRY"]);
  });

  it("drops negative, fractional and non-finite numbers", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": { ...validStats, seen: -1 },
      "mali:FLAG_TO_COUNTRY": { ...validStats, correct: 1.5 },
      "togo:FLAG_TO_COUNTRY": { ...validStats, lastSeen: Number.NaN },
      "benin:FLAG_TO_COUNTRY": { ...validStats, lastSeen: Number.POSITIVE_INFINITY },
      "niger:FLAG_TO_COUNTRY": { ...validStats, lastSeen: -5 },
    };
    expect(sanitiseProgress(raw)).toEqual({});
  });

  it("drops records that break the memory model's invariants", () => {
    const raw = {
      // More correct than seen.
      "ghana:FLAG_TO_COUNTRY": { seen: 1, correct: 2, consecutiveCorrect: 1, lastSeen: 1 },
      // A streak longer than the number of correct answers.
      "mali:FLAG_TO_COUNTRY": { seen: 5, correct: 2, consecutiveCorrect: 3, lastSeen: 1 },
    };
    expect(sanitiseProgress(raw)).toEqual({});
  });

  it("keeps the good records in a partly corrupt store", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": validStats,
      "mali:COUNTRY_TO_CAPITAL": { seen: 9, correct: 99, consecutiveCorrect: 0, lastSeen: 1 },
      "togo:COUNTRY_TO_CAPITAL": { seen: 2, correct: 2, consecutiveCorrect: 2, lastSeen: 7 },
    };
    expect(sanitiseProgress(raw)).toEqual({
      "ghana:FLAG_TO_COUNTRY": validStats,
      "togo:COUNTRY_TO_CAPITAL": { seen: 2, correct: 2, consecutiveCorrect: 2, lastSeen: 7 },
    });
  });

  it("accepts a never-seen record", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": { seen: 0, correct: 0, consecutiveCorrect: 0, lastSeen: 0 },
    };
    expect(sanitiseProgress(raw)).toEqual(raw);
  });

  it("ignores extra fields on an otherwise valid record", () => {
    const raw = {
      "ghana:FLAG_TO_COUNTRY": { ...validStats, ease: 2.5, interval: 6 },
    };
    expect(sanitiseProgress(raw)).toEqual({ "ghana:FLAG_TO_COUNTRY": validStats });
  });
});
