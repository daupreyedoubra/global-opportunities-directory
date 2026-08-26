import { describe, expect, it } from "vitest";
import { COUNTRIES, countriesInRegion, getCountry } from "../countries";
import {
  generateQuestion,
  isCorrectAnswer,
  optionLabel,
  pickCorrectIndex,
  selectDistractors,
} from "../quiz";
import { createRng } from "../random";
import { QUESTION_TYPES, REGIONS, type Country, type QuestionType } from "../types";

const ghana = getCountry("ghana")!;

describe("optionLabel", () => {
  it("shows country names for flag questions and capitals for capital questions", () => {
    expect(optionLabel(ghana, "FLAG_TO_COUNTRY")).toBe("Ghana");
    expect(optionLabel(ghana, "COUNTRY_TO_CAPITAL")).toBe("Accra");
  });
});

describe("selectDistractors", () => {
  it("draws three, all from the same region, never the answer itself", () => {
    const rng = createRng(1);
    for (const type of QUESTION_TYPES) {
      for (const country of COUNTRIES) {
        const distractors = selectDistractors(country, COUNTRIES, type, rng);
        expect(distractors).toHaveLength(3);
        expect(distractors.map((d) => d.id)).not.toContain(country.id);
        for (const distractor of distractors) {
          expect(distractor.region).toBe(country.region);
        }
      }
    }
  });

  it("never repeats a label", () => {
    const rng = createRng(2);
    for (const type of QUESTION_TYPES) {
      for (const country of COUNTRIES) {
        const labels = selectDistractors(country, COUNTRIES, type, rng).map((d) =>
          optionLabel(d, type),
        );
        expect(new Set(labels).size).toBe(labels.length);
        expect(labels).not.toContain(optionLabel(country, type));
      }
    }
  });

  it("tops up from outside the region when the region cannot fill four", () => {
    // A pool holding the answer plus one same-region country: two of the three
    // distractors have to come from elsewhere.
    const kenya = getCountry("kenya")!;
    const uganda = getCountry("uganda")!;
    const outsiders = COUNTRIES.filter((c) => c.region !== "east").slice(0, 5);
    const pool = [kenya, uganda, ...outsiders];

    const distractors = selectDistractors(kenya, pool, "FLAG_TO_COUNTRY", createRng(3));
    expect(distractors).toHaveLength(3);
    expect(distractors.map((d) => d.id)).toContain("uganda");
    expect(new Set(distractors.map((d) => d.id)).size).toBe(3);
  });

  it("returns what it can when the pool is genuinely too small", () => {
    const pool = [ghana, getCountry("mali")!];
    const distractors = selectDistractors(ghana, pool, "FLAG_TO_COUNTRY", createRng(4));
    expect(distractors).toHaveLength(1);
  });
});

describe("pickCorrectIndex", () => {
  it("never returns the avoided slot", () => {
    const rng = createRng(5);
    for (let avoid = 0; avoid < 4; avoid++) {
      for (let i = 0; i < 400; i++) {
        const index = pickCorrectIndex(rng, 4, avoid);
        expect(index).not.toBe(avoid);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(4);
      }
    }
  });

  it("reaches all four slots when nothing is avoided", () => {
    const rng = createRng(6);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(pickCorrectIndex(rng, 4));
    expect(seen).toEqual(new Set([0, 1, 2, 3]));
  });

  it("reaches the other three slots when one is avoided", () => {
    const rng = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(pickCorrectIndex(rng, 4, 2));
    expect(seen).toEqual(new Set([0, 1, 3]));
  });
});

describe("generateQuestion", () => {
  const everyCountryAndType: Array<[Country, QuestionType]> = COUNTRIES.flatMap(
    (country) => QUESTION_TYPES.map((type) => [country, type] as [Country, QuestionType]),
  );

  it("always builds four unique options containing the right answer", () => {
    const rng = createRng(8);
    for (const [country, type] of everyCountryAndType) {
      const question = generateQuestion({ country, type, pool: COUNTRIES, rng });

      expect(question.options).toHaveLength(4);
      expect(new Set(question.options.map((o) => o.label)).size).toBe(4);
      expect(new Set(question.options.map((o) => o.countryId)).size).toBe(4);

      const correct = question.options[question.correctIndex];
      expect(correct.countryId).toBe(country.id);
      expect(correct.label).toBe(optionLabel(country, type));
      expect(isCorrectAnswer(question, question.correctIndex)).toBe(true);
    }
  });

  it("shows a flag for FLAG_TO_COUNTRY and a country name for COUNTRY_TO_CAPITAL", () => {
    const rng = createRng(9);
    const flagQuestion = generateQuestion({
      country: ghana,
      type: "FLAG_TO_COUNTRY",
      pool: COUNTRIES,
      rng,
    });
    expect(flagQuestion.flagCode).toBe("GH");
    expect(flagQuestion.countryName).toBeUndefined();
    expect(flagQuestion.options.map((o) => o.label)).toContain("Ghana");

    const capitalQuestion = generateQuestion({
      country: ghana,
      type: "COUNTRY_TO_CAPITAL",
      pool: COUNTRIES,
      rng,
    });
    expect(capitalQuestion.countryName).toBe("Ghana");
    expect(capitalQuestion.flagCode).toBeUndefined();
    expect(capitalQuestion.options.map((o) => o.label)).toContain("Accra");
  });

  it("keeps every option inside the answer's region", () => {
    const rng = createRng(10);
    for (const [country, type] of everyCountryAndType) {
      const question = generateQuestion({ country, type, pool: COUNTRIES, rng });
      for (const option of question.options) {
        expect(getCountry(option.countryId)!.region).toBe(country.region);
      }
    }
  });

  it("never puts the correct answer in the same slot twice running", () => {
    const rng = createRng(11);
    let previousIndex: number | undefined;
    const slotsUsed = new Set<number>();

    for (let i = 0; i < 600; i++) {
      const country = COUNTRIES[i % COUNTRIES.length];
      const type = QUESTION_TYPES[i % QUESTION_TYPES.length];
      const question = generateQuestion({
        country,
        type,
        pool: COUNTRIES,
        rng,
        avoidIndex: previousIndex,
      });
      expect(question.correctIndex).not.toBe(previousIndex);
      slotsUsed.add(question.correctIndex);
      previousIndex = question.correctIndex;
    }

    // ...while still using all four slots over a run.
    expect(slotsUsed).toEqual(new Set([0, 1, 2, 3]));
  });

  it("works for every region, including the smallest", () => {
    const rng = createRng(12);
    for (const region of REGIONS) {
      const countries = countriesInRegion(region);
      expect(countries.length).toBeGreaterThanOrEqual(4);
      for (const country of countries) {
        const question = generateQuestion({
          country,
          type: "FLAG_TO_COUNTRY",
          pool: countries,
          rng,
        });
        expect(question.options).toHaveLength(4);
      }
    }
  });

  it("is reproducible for a given seed", () => {
    const first = generateQuestion({
      country: ghana,
      type: "FLAG_TO_COUNTRY",
      pool: COUNTRIES,
      rng: createRng(99),
    });
    const second = generateQuestion({
      country: ghana,
      type: "FLAG_TO_COUNTRY",
      pool: COUNTRIES,
      rng: createRng(99),
    });
    expect(first).toEqual(second);
  });
});
