import { describe, expect, it } from "vitest";
import {
  AdmissionSynAntSource,
  buildEnrichedSynAntChart,
  filterMasterChartEntries,
  findMasterChartHighlightId,
  formatShortBoardLabel,
  RawMasterChartRow,
  WordCacheLight,
} from "@/lib/masterChartEnricher";
import type { BoardQuestionRecord } from "@/lib/bookLinkerPure";

const sampleRawRows: RawMasterChartRow[] = [
  {
    id: "row-taint",
    chartType: "SYN_ANT",
    part: "A",
    rowNumber: 190,
    word: "Taint",
    normalizedKey: "taint",
    synonymsText: "Blemish, Stain, Contaminate",
    antonymsText: "Purify, Cleanse, Sanctify",
    tipOrUsage: "",
    banglaMeaning: "কলঙ্কিত করা / দূষিত করা",
    synBadges: ["GST C 23-24"],
    antBadges: [],
    examBadges: ["GST C 23-24"],
    orderIndex: 190,
  },
  {
    id: "row-temporary",
    chartType: "SYN_ANT",
    part: "A",
    rowNumber: 191,
    word: "Temporary",
    normalizedKey: "temporary",
    synonymsText: "Momentary, Transient, Brief",
    antonymsText: "Lasting, Permanent, Enduring",
    tipOrUsage: "",
    banglaMeaning: "অস্থায়ী / ক্ষণস্থায়ী",
    synBadges: [],
    antBadges: ["RU B 25-26"],
    examBadges: ["RU B 25-26"],
    orderIndex: 191,
  },
  {
    id: "row-pivotal",
    chartType: "SYN_ANT",
    part: "A",
    rowNumber: 153,
    word: "Pivotal",
    normalizedKey: "pivotal",
    synonymsText: "Most important, Crucial, Central",
    antonymsText: "Minor, Trivial, Unimportant",
    tipOrUsage: "",
    banglaMeaning: "অত্যন্ত গুরুত্বপূর্ণ",
    synBadges: ["DU C 06-07"],
    antBadges: [],
    examBadges: ["DU C 06-07"],
    orderIndex: 153,
  },
  {
    id: "row-beneficial",
    chartType: "SYN_ANT",
    part: "A",
    rowNumber: 27,
    word: "Beneficial",
    normalizedKey: "beneficial",
    synonymsText: "Salutary, Advantageous, Helpful",
    antonymsText: "Harmful, Detrimental, Deleterious",
    tipOrUsage: "",
    banglaMeaning: "উপকারী",
    synBadges: ["JU E 15-16 Set-2"],
    antBadges: [],
    examBadges: ["JU E 15-16 Set-2"],
    orderIndex: 27,
  },
  {
    id: "row-amity",
    chartType: "SYN_ANT",
    part: "B",
    rowNumber: 11,
    word: "Amity",
    normalizedKey: "amity",
    synonymsText: "Friendship, Harmony, Goodwill",
    antonymsText: "Enmity, Hostility, Animosity",
    tipOrUsage: "",
    banglaMeaning: "বন্ধুত্ব",
    synBadges: [],
    antBadges: [],
    examBadges: ["Opt: GST C 21-22"],
    orderIndex: 214,
  },
];

const sampleAdmissions: AdmissionSynAntSource[] = [
  {
    id: "adm-taint",
    sourceTag: "GST C 23-24",
    questionText: "In this sentence, 'taint' means —",
    correctText: "blemish",
    targetWord: "taint",
  },
  {
    id: "adm-temp",
    sourceTag: "RU B 25-26",
    questionText: "What is the antonym of 'temporary'?",
    correctText: "lasting",
    targetWord: "temporary",
  },
  {
    id: "adm-pivotal",
    sourceTag: "DU C 06-07",
    questionText: "'Pivotal question' means —",
    correctText: "The most important question",
    targetWord: "pivotal question",
  },
  {
    id: "adm-beneficial",
    sourceTag: "JU E 15-16 Set-2",
    questionText: "Synonym of BENEFICIAL:",
    correctText: "Salutary",
    targetWord: "beneficial",
  },
  {
    id: "adm-animosity",
    sourceTag: "JU E 17-18 Set-3",
    questionText: "What is the antonym of 'animosity'?",
    correctText: "Love",
    targetWord: "animosity",
  },
];

const sampleBoards: BoardQuestionRecord[] = [
  {
    id: "bq-db-25",
    boardCode: "DB",
    year: 2025,
    boardLabel: "Q1 · DB 25",
    passageText: "Sports bring progress and beneficial outcomes.",
    items: [
      { letter: "a", word: "progress", askType: "SYNONYM" },
      { letter: "b", word: "beneficial", askType: "ANTONYM" },
      { letter: "c", word: "disease", askType: "ANTONYM" },
    ],
  },
  {
    id: "bq-rb-25",
    boardCode: "RB",
    year: 2025,
    boardLabel: "Q2 · RB 25",
    passageText: "Amity removes animosity and helps progress.",
    items: [
      { letter: "a", word: "amity", askType: "SYNONYM" },
      { letter: "b", word: "progress", askType: "ANTONYM" },
    ],
  },
];

const sampleWordCache = new Map<string, WordCacheLight>([
  [
    "progress",
    {
      word: "progress",
      banglaMeaning: "অগ্রগতি, উন্নতি",
      synonyms: ["advancement", "improvement", "growth"],
      antonyms: ["regress", "decline"],
    },
  ],
  [
    "disease",
    {
      word: "disease",
      banglaMeaning: "রোগ, অসুখ",
      synonyms: [],
      antonyms: [],
    },
  ],
]);

describe("masterChartEnricher", () => {
  it("formats compact HSC board labels cleanly", () => {
    expect(formatShortBoardLabel("Q1 · DB 25")).toBe("DB 25");
    expect(formatShortBoardLabel("Q28 · JB 24, CB 19, DIN.B 19")).toBe(
      "JB 24, CB 19, DIN.B 19"
    );
  });

  it("highlights exact direct Admission answers in synonyms and antonyms (including phrase answers)", () => {
    const { entries } = buildEnrichedSynAntChart(
      sampleRawRows,
      sampleAdmissions,
      sampleBoards,
      sampleWordCache
    );

    const taint = entries.find((e) => e.normalizedKey === "taint")!;
    expect(taint.headwordCameAtAdmission).toBe(true);
    expect(taint.headwordAdmissionQuestionId).toBe("adm-taint");
    expect(taint.synTermHighlights).toEqual([
      {
        term: "Blemish",
        kind: "direct",
        badges: ["GST C 23-24"],
        questionId: "adm-taint",
      },
    ]);
    expect(taint.antTermHighlights).toEqual([]);

    const temporary = entries.find((e) => e.normalizedKey === "temporary")!;
    expect(temporary.synTermHighlights).toEqual([]);
    expect(temporary.antTermHighlights).toEqual([
      {
        term: "Lasting",
        kind: "direct",
        badges: ["RU B 25-26"],
        questionId: "adm-temp",
      },
    ]);

    const pivotal = entries.find((e) => e.normalizedKey === "pivotal")!;
    expect(pivotal.synTermHighlights).toEqual([
      {
        term: "Most important",
        kind: "direct",
        badges: ["DU C 06-07"],
        questionId: "adm-pivotal",
      },
    ]);
  });

  it("highlights cross-question Admission terms as also_adm and merges HSC Board badges onto overlapping rows", () => {
    const { entries, counts } = buildEnrichedSynAntChart(
      sampleRawRows,
      sampleAdmissions,
      sampleBoards,
      sampleWordCache
    );

    // Amity (Part B) has Animosity in antonyms, which came at Admission (JU E 17-18 Set-3), AND came in RB 25
    const amity = entries.find((e) => e.normalizedKey === "amity")!;
    expect(amity.part).toBe("B");
    expect(amity.antTermHighlights).toEqual([
      {
        term: "Animosity",
        kind: "also_adm",
        badges: ["JU E 17-18 Set-3"],
        questionId: "adm-animosity",
      },
    ]);
    expect(amity.boardSynBadges.map((b) => b.label)).toEqual(["RB 25"]);

    // Beneficial (Part A) came in BOTH Admission and HSC Board DB 25
    const beneficial = entries.find((e) => e.normalizedKey === "beneficial")!;
    expect(beneficial.headwordCameAtAdmission).toBe(true);
    expect(beneficial.boardAntBadges.map((b) => b.label)).toEqual(["DB 25"]);

    // Dedicated BOARD rows added for non-overlapping board words ("disease", "progress") sorted A-Z
    const boardOnlyRows = entries.filter((e) => e.part === "BOARD");
    expect(boardOnlyRows.map((r) => r.normalizedKey)).toEqual(["disease", "progress"]);

    // Fallback lexicon fills empty WordCache synonyms/antonyms for "disease"
    const disease = boardOnlyRows[0];
    expect(disease.synonymsText).toContain("Illness");
    expect(disease.antonymsText).toContain("Health");
    expect(disease.banglaMeaning).toBe("রোগ, অসুখ");
    expect(disease.boardAntBadges[0]?.label).toBe("DB 25");

    // WordCache fills "progress" and keeps both SYNONYM (DB 25) and ANTONYM (RB 25) badges
    const progress = boardOnlyRows[1];
    expect(progress.synonymsText).toBe("Advancement, Improvement, Growth");
    expect(progress.antonymsText).toBe("Regress, Decline");
    expect(progress.boardSynBadges.map((b) => b.label)).toEqual(["DB 25"]);
    expect(progress.boardAntBadges.map((b) => b.label)).toEqual(["RB 25"]);

    expect(counts).toEqual({
      SYN_ANT_A: 4,
      SYN_ANT_B: 1,
      SYN_ANT_BOARD: 4, // beneficial, amity, disease, progress
      SYN_ANT_BOARD_ONLY: 2,
      SYN_ANT_TOTAL: 7,
    });
  });

  it("filters by BOARD part (including overlapping rows), searches board labels, and resolves deep-link highlight IDs", () => {
    const { entries } = buildEnrichedSynAntChart(
      sampleRawRows,
      sampleAdmissions,
      sampleBoards,
      sampleWordCache
    );

    const boardFiltered = filterMasterChartEntries(entries, "BOARD", "");
    expect(boardFiltered.map((e) => e.normalizedKey)).toEqual([
      "beneficial",
      "amity",
      "disease",
      "progress",
    ]);

    const searchDb25 = filterMasterChartEntries(entries, "ALL", "DB 25");
    expect(searchDb25.map((e) => e.normalizedKey)).toEqual([
      "beneficial",
      "disease",
      "progress",
    ]);

    expect(findMasterChartHighlightId(entries, "progress")).toBe("hsc-board-progress");
    expect(findMasterChartHighlightId(entries, "temporary")).toBe("row-temporary");
  });
});
