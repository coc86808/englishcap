import { describe, expect, it } from "vitest";
import {
  HERO_FREE_LIMIT,
  HERO_SAMPLE_CARDS,
  getNextHeroStep,
  getPrevHeroStep,
} from "../src/lib/heroDeck";

describe("heroDeck", () => {
  it("contains 10 free guest words and 15+ complete curated cards", () => {
    expect(HERO_FREE_LIMIT).toBe(10);
    expect(HERO_SAMPLE_CARDS.length).toBeGreaterThanOrEqual(15);

    const seen = new Set<string>();
    for (const item of HERO_SAMPLE_CARDS) {
      expect(item.card.word.trim().length).toBeGreaterThan(0);
      expect(item.card.banglaMeaning.trim().length).toBeGreaterThan(0);
      expect(item.card.englishMeaning.trim().length).toBeGreaterThan(0);
      expect(item.card.synonyms.length).toBeGreaterThan(0);
      expect(item.card.antonyms.length).toBeGreaterThan(0);
      expect(item.card.exampleSentence.trim().length).toBeGreaterThan(0);
      const lower = item.card.word.toLowerCase();
      expect(seen.has(lower)).toBe(false);
      seen.add(lower);
    }
  });

  it("allows guests to step through words 1-10 and gates past word 10", () => {
    for (let i = 0; i < HERO_FREE_LIMIT - 1; i++) {
      const step = getNextHeroStep(i, false, HERO_SAMPLE_CARDS.length);
      expect(step).toEqual({ nextIdx: i + 1, showAuthGate: false });
    }

    const blockedStep = getNextHeroStep(HERO_FREE_LIMIT - 1, false, HERO_SAMPLE_CARDS.length);
    expect(blockedStep).toEqual({ nextIdx: HERO_FREE_LIMIT - 1, showAuthGate: true });
  });

  it("unlocks words 11+ when authenticated and wraps cleanly at end", () => {
    const unlockedStep = getNextHeroStep(HERO_FREE_LIMIT - 1, true, HERO_SAMPLE_CARDS.length);
    expect(unlockedStep).toEqual({ nextIdx: HERO_FREE_LIMIT, showAuthGate: false });

    const wrapStep = getNextHeroStep(HERO_SAMPLE_CARDS.length - 1, true, HERO_SAMPLE_CARDS.length);
    expect(wrapStep).toEqual({ nextIdx: 0, showAuthGate: false });
  });

  it("dismisses auth gate and clamps previous card navigation at 0", () => {
    expect(getPrevHeroStep(9, true)).toEqual({ nextIdx: 9, showAuthGate: false });
    expect(getPrevHeroStep(5, false)).toEqual({ nextIdx: 4, showAuthGate: false });
    expect(getPrevHeroStep(0, false)).toEqual({ nextIdx: 0, showAuthGate: false });
  });
});
