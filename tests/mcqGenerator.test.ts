import { describe, expect, it } from "vitest";
import { generateMcqQuestions, StudyWord } from "@/lib/mcqGenerator";

function makeWord(idx: number, overrides: Partial<StudyWord> = {}): StudyWord {
  return {
    word: `word_${idx}`,
    phonetic: `/w${idx}/`,
    audioUrl: "",
    partOfSpeech: "noun",
    englishMeaning: `English definition number ${idx}`,
    banglaMeaning: `বাংলা অর্থ ${idx}`,
    synonyms: [`synA_${idx}`, `synB_${idx}`],
    antonyms: [`antA_${idx}`, `antB_${idx}`],
    exampleSentence: `Sentence using word_${idx}.`,
    boardTags: ["DB 25"],
    ...overrides,
  };
}

describe("generateMcqQuestions", () => {
  const pool: StudyWord[] = Array.from({ length: 12 }, (_, i) => makeWord(i + 1));

  it("generates balanced MIXED MCQs with 4 unique options and exact correctIndex", () => {
    const questions = generateMcqQuestions({
      targetWords: pool,
      distractorPool: pool,
      format: "MIXED",
      count: 12,
      rng: () => 0.25,
    });

    expect(questions.length).toBe(12);
    const fmtCounts: Record<string, number> = {};
    for (const q of questions) {
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correctIndex]).toBe(q.correctAnswer);
      fmtCounts[q.format] = (fmtCounts[q.format] || 0) + 1;
    }

    expect(fmtCounts.BANGLA).toBe(3);
    expect(fmtCounts.SYNONYM).toBe(3);
    expect(fmtCounts.ANTONYM).toBe(3);
    expect(fmtCounts.DEFINITION).toBe(3);
  });

  it("prevents valid synonyms or antonyms from appearing as wrong options", () => {
    const customTarget = makeWord(99, {
      word: "diligent",
      synonyms: ["hardworking", "industrious", "attentive"],
      antonyms: ["lazy", "idle", "negligent"],
    });
    const questions = generateMcqQuestions({
      targetWords: [customTarget],
      distractorPool: [
        customTarget,
        makeWord(1, { word: "industrious", synonyms: ["attentive"] }),
        makeWord(2, { word: "lazy", antonyms: ["idle"] }),
        ...pool.slice(0, 6),
      ],
      format: "SYNONYM",
      count: 1,
    });

    expect(questions.length).toBe(1);
    const q = questions[0];
    const wrongOptions = q.options.filter((_, idx) => idx !== q.correctIndex).map((o) => o.toLowerCase());
    expect(wrongOptions).not.toContain("diligent");
    expect(wrongOptions).not.toContain("hardworking");
    expect(wrongOptions).not.toContain("industrious");
    expect(wrongOptions).not.toContain("attentive");
    expect(wrongOptions).not.toContain("lazy");
  });

  it("skips formats missing for a word and expands small lessons across unique (word, format) pairs", () => {
    const partialLesson = Array.from({ length: 5 }, (_, i) =>
      makeWord(i + 1, {
        antonyms: i === 0 ? [] : [`ant_${i}`],
        synonyms: i === 1 ? [] : [`syn_${i}`],
      })
    );
    const questions = generateMcqQuestions({
      targetWords: partialLesson,
      distractorPool: pool,
      format: "MIXED",
      count: 10,
    });

    expect(questions.length).toBe(10);
    const pairKeys = new Set(questions.map((q) => `${q.word.word}::${q.format}`));
    expect(pairKeys.size).toBe(10);
    expect(questions.some((q) => q.word.word === "word_1" && q.format === "ANTONYM")).toBe(false);
    expect(questions.some((q) => q.word.word === "word_2" && q.format === "SYNONYM")).toBe(false);
  });
});
