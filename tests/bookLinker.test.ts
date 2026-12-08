import { describe, expect, it } from "vitest";
import {
  AdmissionQuestionLinkRecord,
  BoardQuestionRecord,
  buildAdmissionWordIndexes,
  buildBoardWordIndex,
  extractLessonBoardWords,
  tokenizeLessonEnriched,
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

describe("University Admission Syn/Ant & Spelling Cross-Linker", () => {
  const admissionSample: AdmissionQuestionLinkRecord[] = [
    {
      id: "adm-voc-1",
      topicSlug: "vocabulary",
      topicName: "Vocabulary (Synonyms, Antonyms & Word Meaning)",
      questionNumber: 2,
      university: "DU",
      unitLabel: "C",
      sessionLabel: "25-26",
      sourceTag: "DU C 25-26",
      questionText: "What is the antonym of 'bellicose'?",
      options: [
        { letter: "A", text: "Martial" },
        { letter: "B", text: "Belligerent" },
        { letter: "C", text: "Peaceful" },
        { letter: "D", text: "Happy" },
      ],
      correctOption: "C",
      correctText: "Peaceful",
      explanation: "Bellicose means eager to fight; its antonym is peaceful.",
      linkCategory: "SYN_ANT",
      targetWord: "bellicose",
      linkedWords: [
        { word: "bellicose", role: "HEADWORD" },
        { word: "peaceful", role: "ANSWER" },
        { word: "aggressive", role: "RELATED", via: "hostile" },
      ],
    },
    {
      id: "adm-spell-1",
      topicSlug: "spelling",
      topicName: "Spelling",
      questionNumber: 5,
      university: "DU",
      unitLabel: "C",
      sessionLabel: "20-21",
      sourceTag: "DU C 20-21",
      questionText: "Which word is wrongly spelt?",
      options: [
        { letter: "A", text: "Deceive" },
        { letter: "B", text: "Receive" },
        { letter: "C", text: "Recede" },
        { letter: "D", text: "Reciept" },
      ],
      correctOption: "D",
      correctText: "Reciept",
      explanation: "The correct spelling is 'Receipt'.",
      linkCategory: "SPELLING",
      targetWord: "receipt",
      linkedWords: [
        { word: "receipt", role: "SPELLING" },
        { word: "receive", role: "SPELLING_OPTION" },
      ],
    },
    {
      id: "adm-prep-1",
      topicSlug: "prepositions",
      topicName: "Prepositions & Appropriate Prepositions",
      questionNumber: 1,
      university: "DU",
      unitLabel: "C",
      sessionLabel: "24-25",
      sourceTag: "DU C 24-25",
      questionText: "He abided ___ the rules.",
      options: [
        { letter: "A", text: "by" },
        { letter: "B", text: "in" },
        { letter: "C", text: "on" },
        { letter: "D", text: "at" },
      ],
      correctOption: "A",
      correctText: "by",
      explanation: "Abide by means follow.",
      linkCategory: "NONE",
      targetWord: "",
      linkedWords: [{ word: "abided", role: "HEADWORD" }],
    },
  ];

  const boardSample: BoardQuestionRecord[] = [
    {
      id: "bq-1",
      boardCode: "DB",
      year: 2025,
      boardLabel: "DB 25",
      passageText: "Stay peaceful and honest.",
      items: [{ letter: "a", word: "peaceful", askType: "SYNONYM", answer: "calm" }],
    },
  ];

  it("indexes Syn/Ant (including 2-hop related words) and Spelling while strictly ignoring NONE topics", () => {
    const boardIndex = buildBoardWordIndex(boardSample);
    const { synAntIndex, spellingIndex } = buildAdmissionWordIndexes(admissionSample);

    expect(synAntIndex.has("abided")).toBe(false);
    expect(spellingIndex.has("abided")).toBe(false);

    const passage = "A peaceful Receipt can calm an aggressive student who abided here.";
    const tokens = tokenizeLessonEnriched(passage, boardIndex, synAntIndex, spellingIndex);

    const highlighted = tokens.filter((t) => t.type === "highlight");
    expect(highlighted.map((t) => t.normalized)).toEqual([
      "peaceful",
      "receipt",
      "aggressive",
    ]);

    // Overlap: 'peaceful' matches both HSC Board and Admission Syn/Ant
    expect(highlighted[0].boardMatches?.length).toBe(1);
    expect(highlighted[0].admissionSynAntMatches?.length).toBe(1);

    // Direct Spelling match: 'Receipt'
    expect(highlighted[1].admissionSpellingMatches?.[0].sourceTag).toBe("DU C 20-21");
    expect(highlighted[1].admissionSpellingMatches?.[0].targetWord).toBe("receipt");

    // 2-hop RELATED Syn/Ant match: 'aggressive'
    expect(highlighted[2].admissionSynAntMatches?.[0].matchRole).toBe("RELATED");
    expect(highlighted[2].admissionSynAntMatches?.[0].viaWord).toBe("hostile");
  });
});

