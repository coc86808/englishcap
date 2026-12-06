import { describe, expect, it } from "vitest";
import {
  BoardQuestionRecord,
  buildBoardWordIndex,
  extractLessonBoardWords,
  tokenizeLessonWithBoardIndex,
} from "@/lib/bookLinker";

describe("HSC Book & Board Question Word Linker", () => {
  const sampleQuestions: BoardQuestionRecord[] = [
    {
      id: "q1",
      boardCode: "DB",
      year: 2025,
      boardLabel: "DB 25",
      passageText: "A resilient youth can overcome adversity.",
      items: [
        { letter: "a", word: "resilient", askType: "SYNONYM", answer: "strong" },
        { letter: "b", word: "adversity", askType: "ANTONYM", answer: "prosperity" },
      ],
    },
    {
      id: "q2",
      boardCode: "JB",
      year: 2024,
      boardLabel: "JB 24",
      passageText: "Resilient communities rebuild faster.",
      items: [{ letter: "c", word: "Resilient", askType: "ANTONYM", answer: "fragile" }],
    },
  ];

  it("cross-references words appearing in multiple board questions across boards/years", () => {
    const index = buildBoardWordIndex(sampleQuestions);
    const resilientMatches = index.get("resilient") || [];
    expect(resilientMatches.length).toBe(2);
    expect(resilientMatches.map((m) => m.boardLabel)).toEqual(["DB 25", "JB 24"]);
    expect(resilientMatches.map((m) => m.askType)).toEqual(["SYNONYM", "ANTONYM"]);
  });

  it("highlights board words in lesson text while preserving punctuation and non-board words", () => {
    const index = buildBoardWordIndex(sampleQuestions);
    const passage = "Students stay Resilient despite adversity in exams.";
    const tokens = tokenizeLessonWithBoardIndex(passage, index);

    const boardTokens = tokens.filter((t) => t.type === "boardWord");
    expect(boardTokens.map((t) => t.normalized)).toEqual(["resilient", "adversity"]);
    expect(boardTokens[0].matches?.length).toBe(2);

    const uniqueWords = extractLessonBoardWords(passage, index);
    expect(uniqueWords).toEqual(["resilient", "adversity"]);
  });
});
