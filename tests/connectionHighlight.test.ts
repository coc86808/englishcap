import { describe, expect, it } from "vitest";
import {
  buildConnectionSummary,
  collectConnectedTermsForDrawer,
  extractPrepositionChartHint,
  splitHighlightedText,
} from "@/lib/connectionHighlight";
import type { AdmissionWordMatch } from "@/lib/bookLinkerPure";

describe("Connection Highlighting & Chart Hint Engine", () => {
  const lastingMatch: AdmissionWordMatch = {
    questionId: "adm-ru-1",
    topicSlug: "vocabulary",
    topicName: "Vocabulary (Synonyms, Antonyms & Word Meaning)",
    questionNumber: 35,
    university: "RU",
    unitLabel: "B",
    sessionLabel: "25-26",
    sourceTag: "RU B 25-26",
    questionText: "What is the antonym of 'temporary'?",
    options: [
      { letter: "A", text: "short" },
      { letter: "B", text: "lasting" },
      { letter: "C", text: "sudden" },
      { letter: "D", text: "momentary" },
    ],
    correctOption: "B",
    correctText: "lasting",
    explanation: "'Temporary' means lasting for a limited time; its antonym is 'lasting' (or permanent).",
    linkCategory: "SYN_ANT",
    targetWord: "temporary",
    matchRole: "ANSWER",
  };

  const properMatch: AdmissionWordMatch = {
    questionId: "adm-du-1",
    topicSlug: "vocabulary",
    topicName: "Vocabulary (Synonyms, Antonyms & Word Meaning)",
    questionNumber: 204,
    university: "DU",
    unitLabel: "C",
    sessionLabel: "01-02",
    sourceTag: "DU C 01-02",
    questionText: "Choose the word opposite in meaning to 'DECOROUS':",
    options: [
      { letter: "A", text: "Appropriate" },
      { letter: "B", text: "Befitting" },
      { letter: "C", text: "Decent" },
      { letter: "D", text: "Unsuitable" },
    ],
    correctOption: "D",
    correctText: "Unsuitable",
    explanation: "'Decorous' means proper, seemly, and tasteful; its opposite is 'unsuitable'.",
    linkCategory: "SYN_ANT",
    targetWord: "decorous",
    matchRole: "SYNONYM",
  };

  it("collects 'temporary' from lasting's RU B 25-26 question to blue-highlight Antonyms", () => {
    const map = collectConnectedTermsForDrawer("lasting", [], [lastingMatch], []);
    expect(map.has("temporary")).toBe(true);
    expect(map.get("temporary")).toEqual(["RU B 25-26"]);
    expect(map.has("lasting")).toBe(false);
  });

  it("explains how 'proper' links to DU C 01-02 via 'decorous' and shared option 'appropriate'", () => {
    const info = buildConnectionSummary(
      "proper",
      properMatch,
      ["appropriate", "becoming", "correct"],
      ["improper", "wrong"]
    );
    expect(info.summaryText).toContain("synonym of the exam word 'decorous'");
    expect(info.summaryText).toContain("DU C 01-02");
    expect(info.sharedLookupTerms).toContain("appropriate");
    expect(info.cardHighlightTerms).toEqual(
      expect.arrayContaining(["proper", "decorous", "appropriate", "unsuitable"])
    );
  });

  it("highlights whole connected words case-insensitively without splitting substrings", () => {
    const segs = splitHighlightedText(
      "'Decorous' means proper, seemly; property is different.",
      ["proper", "decorous", "appropriate"],
      "proper"
    );
    const highlighted = segs.filter((s) => s.highlighted).map((s) => ({ text: s.text, kind: s.kind }));
    expect(highlighted).toEqual([
      { text: "Decorous", kind: "bridge" },
      { text: "proper", kind: "primary" },
    ]);
  });

  it("extracts Preposition chart lookup hints from MCQs cleanly", () => {
    expect(
      extractPrepositionChartHint(
        "He is averse ___ hard work.",
        "Correct usage is 'averse to'."
      )
    ).toBe("averse to");

    expect(
      extractPrepositionChartHint(
        "You should abide ___ the law.",
        "Follow the rule strictly."
      )
    ).toBe("abide");
  });
});
