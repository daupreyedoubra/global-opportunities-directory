import { describe, expect, it } from "vitest";
import { createRng, randomInt, sampleSize, shuffle } from "../random";

describe("createRng", () => {
  it("is deterministic for a given seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    const drawsA = Array.from({ length: 20 }, a);
    const drawsB = Array.from({ length: 20 }, b);
    expect(drawsA).toEqual(drawsB);
  });

  it("differs across seeds", () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });

  it("stays within [0, 1)", () => {
    const rng = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("randomInt", () => {
  it("covers every value in range and never exceeds it", () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const value = randomInt(rng, 4);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(4);
      seen.add(value);
    }
    expect(seen).toEqual(new Set([0, 1, 2, 3]));
  });
});

describe("shuffle", () => {
  it("keeps every element and does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5];
    const output = shuffle(input, createRng(9));
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(output.slice().sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("sampleSize", () => {
  it("returns distinct elements", () => {
    const rng = createRng(11);
    for (let i = 0; i < 200; i++) {
      const picked = sampleSize([1, 2, 3, 4, 5, 6, 7, 8], 3, rng);
      expect(picked).toHaveLength(3);
      expect(new Set(picked).size).toBe(3);
    }
  });

  it("returns everything when asked for more than it has", () => {
    const picked = sampleSize([1, 2], 5, createRng(1));
    expect(picked.slice().sort()).toEqual([1, 2]);
  });

  it("reaches every element over many draws", () => {
    const rng = createRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      for (const value of sampleSize([1, 2, 3, 4, 5], 2, rng)) seen.add(value);
    }
    expect(seen.size).toBe(5);
  });
});
