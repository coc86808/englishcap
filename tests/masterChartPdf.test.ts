import { describe, expect, it } from "vitest";
import { EnrichedMasterChartEntry } from "@/lib/masterChartEnricher";
import {
  buildMasterChartFilename,
  buildMasterChartPdfHtml,
  buildMasterChartRunningFooterHtml,
  buildMasterChartRunningHeaderHtml,
} from "@/lib/masterChartPdfTemplate";

const SAMPLE_SYN_ENTRY: EnrichedMasterChartEntry = {
  id: "syn-1",
  chartType: "SYN_ANT",
  part: "A",
  rowNumber: 1,
  word: "Abjure",
  normalizedKey: "abjure",
  synonymsText: "Renounce, Forsake, Repudiate",
  antonymsText: "Champion, Espouse, Embrace",
  tipOrUsage: "",
  banglaMeaning: "শপথ করে ত্যাগ করা / পরিত্যাগ করা",
  synBadges: [],
  antBadges: ["JU E 19-20 Set-C"],
  examBadges: ["JU E 19-20 Set-C"],
  headwordCameAtAdmission: true,
  headwordAdmissionBadges: ["JU E 19-20 Set-C"],
  headwordAdmissionQuestionId: "adm-q1",
  synTermHighlights: [
    { term: "Renounce", kind: "also_adm", badges: ["DU C 11-12"], questionId: "adm-q2" },
  ],
  antTermHighlights: [
    { term: "Champion", kind: "direct", badges: ["JU E 19-20 Set-C"], questionId: "adm-q1" },
  ],
  boardSynBadges: [],
  boardAntBadges: [],
  boardBadges: [
    {
      label: "DB 25 (a)",
      fullLabel: "Q1 · DB 25",
      questionId: "hsc-1",
      letter: "a",
      word: "Abjure",
      askType: "SYNONYM",
    },
  ],
  orderIndex: 1,
};

const SAMPLE_SPELLING_ENTRY: EnrichedMasterChartEntry = {
  id: "spell-1",
  chartType: "SPELLING",
  part: "A",
  rowNumber: 1,
  word: "Acquaintance",
  normalizedKey: "acquaintance",
  synonymsText: "",
  antonymsText: "",
  tipOrUsage: "ac-quain-tance (single q, c before q)",
  banglaMeaning: "পরিচিতি / পরিচয়",
  synBadges: [],
  antBadges: [],
  examBadges: ["DU B 18-19"],
  headwordCameAtAdmission: true,
  headwordAdmissionBadges: ["DU B 18-19"],
  synTermHighlights: [],
  antTermHighlights: [],
  boardSynBadges: [],
  boardAntBadges: [],
  boardBadges: [],
  orderIndex: 1,
};

const SAMPLE_PREP_ENTRY: EnrichedMasterChartEntry = {
  id: "prep-1",
  chartType: "PREPOSITION",
  part: "A",
  rowNumber: 1,
  word: "Abstain from",
  normalizedKey: "abstain from",
  synonymsText: "",
  antonymsText: "",
  tipOrUsage: "বিরত থাকা — He abstains from smoking.",
  banglaMeaning: "বিরত থাকা",
  synBadges: [],
  antBadges: [],
  examBadges: ["RU A 20-21"],
  headwordCameAtAdmission: false,
  headwordAdmissionBadges: [],
  synTermHighlights: [],
  antTermHighlights: [],
  boardSynBadges: [],
  boardAntBadges: [],
  boardBadges: [],
  orderIndex: 1,
};

describe("masterChartPdfTemplate", () => {
  it("builds deterministic filenames for chart scopes and parts", () => {
    expect(buildMasterChartFilename("SYN_ANT", "ALL", "landscape")).toBe(
      "englishcap-master-chart-syn-ant-all.pdf"
    );
    expect(buildMasterChartFilename("SYN_ANT", "BOARD", "landscape")).toBe(
      "englishcap-master-chart-syn-ant-board.pdf"
    );
    expect(buildMasterChartFilename("SPELLING", "A", "portrait")).toBe(
      "englishcap-master-chart-spelling-a.pdf"
    );
    expect(buildMasterChartFilename("ALL", "ALL", "landscape")).toBe(
      "englishcap-master-charts-complete.pdf"
    );
  });

  it("renders Modern Study Cards style by default with cobalt header, crimson headwords, blue exam answers, crimson tags & bullets, and no ADMISSION/HSC BOARD pills", () => {
    const html = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Synonym & Antonym Master Chart",
          subtitle: "Admission & HSC Board Study Chart",
          entries: [SAMPLE_SYN_ENTRY],
        },
      ],
      orientation: "landscape",
      colorMode: "color",
      showBadges: true,
      filterLabel: "All Parts",
      generatedDate: "2026-12-14",
    });

    expect(html).toContain("size: A4 landscape");
    expect(html).toContain('class="chart-table table-cards"');
    expect(html).toContain("border-collapse: separate;");
    expect(html).toContain("background: #2147A8;");
    expect(html).toContain("border-left: 3.2pt solid #C8232C;");
    expect(html).toContain('class="card-headword">Abjure</span>');
    expect(html).toContain('class="term-direct">Champion</span>');
    expect(html).toContain('class="term-also">Renounce</span>');
    expect(html).toContain('class="card-tag"');
    expect(html).toContain("Ant: JU E 19-20 Set-C");
    expect(html).toContain('class="bn-dot">•</span>');
    expect(html).toContain("শপথ করে ত্যাগ করা / পরিত্যাগ করা");
    expect(html).not.toContain(">HSC BOARD<");
    expect(html).not.toContain("tag-hsc-board");
    expect(html).not.toContain("<th>Exam Tags</th>");
    expect(html).not.toContain(">ADMISSION<");
  });

  it("omits inline sub-badges and legend when showBadges is false", () => {
    const html = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Synonym & Antonym Master Chart",
          subtitle: "Sub",
          entries: [SAMPLE_SYN_ENTRY],
        },
      ],
      orientation: "landscape",
      colorMode: "color",
      showBadges: false,
      filterLabel: "Part A",
    });

    expect(html).not.toContain("<th>Exam Tags</th>");
    expect(html).not.toContain('class="pill-adm"');
    expect(html).not.toContain('class="tag-hsc-board"');
    expect(html).not.toContain('class="legend-strip"');
  });

  it("supports Black & White ink-saver mode, combined ALL sections with page breaks, and print preview auto-print", () => {
    const html = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Synonym & Antonym",
          subtitle: "Sub 1",
          entries: [SAMPLE_SYN_ENTRY],
        },
        {
          chartType: "SPELLING",
          title: "Spelling Chart",
          subtitle: "Sub 2",
          entries: [SAMPLE_SPELLING_ENTRY],
        },
        {
          chartType: "PREPOSITION",
          title: "Prepositions Chart",
          subtitle: "Sub 3",
          entries: [{ ...SAMPLE_PREP_ENTRY, word: 'Abstain <script>"alert"</script>' }],
        },
      ],
      orientation: "portrait",
      colorMode: "bw",
      showBadges: true,
      filterLabel: "All 3 Charts Combined",
      previewMode: true,
      autoPrint: true,
      downloadPdfUrl: "/api/master-charts/pdf?chart=ALL",
    });

    expect(html).toContain("size: A4 portrait");
    expect(html).toContain("section-break");
    expect(html).toContain("Acquaintance");
    expect(html).toContain("Print Now (Ctrl+P)");
    expect(html).toContain("window.print()");
    expect(html).toContain("Abstain &lt;script&gt;&quot;alert&quot;&lt;/script&gt;");
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<th>Exam Tags</th>");
    expect(html).not.toContain("<th>Exam</th>");
    expect(html).not.toContain("<th>University &amp; Session</th>");

    const hdr = buildMasterChartRunningHeaderHtml("Test Title <1>", "bw");
    const ftr = buildMasterChartRunningFooterHtml("color");
    expect(hdr).toContain("Test Title &lt;1&gt;");
    expect(ftr).toContain("pageNumber");
    expect(ftr).toContain("totalPages");
  });

  it("allocates wider portrait columns, contains cells, and deduplicates duplicate HSC board labels", () => {
    const html = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Board Chart",
          subtitle: "Sub",
          entries: [
            {
              ...SAMPLE_SYN_ENTRY,
              part: "BOARD",
              rowNumber: 164,
              word: "Measure",
              boardSynBadges: [
                {
                  label: "JB 23",
                  fullLabel: "Q1 · JB 23",
                  questionId: "hsc-1",
                  letter: "a",
                  word: "Measure",
                  askType: "SYNONYM",
                },
                {
                  label: "JB 23",
                  fullLabel: "Q2 · JB 23",
                  questionId: "hsc-2",
                  letter: "b",
                  word: "Measure",
                  askType: "SYNONYM",
                },
              ],
              boardBadges: [
                {
                  label: "JB 23",
                  fullLabel: "Q1 · JB 23",
                  questionId: "hsc-1",
                  letter: "a",
                  word: "Measure",
                  askType: "SYNONYM",
                },
                {
                  label: "JB 23",
                  fullLabel: "Q2 · JB 23",
                  questionId: "hsc-2",
                  letter: "b",
                  word: "Measure",
                  askType: "SYNONYM",
                },
              ],
            },
          ],
        },
      ],
      orientation: "portrait",
      style: { theme: "notebook" },
      showBadges: true,
      filterLabel: "HSC Board Questions",
    });

    expect(html).toContain('<col style="width:11.5%;" />');
    expect(html).toContain("overflow: hidden;");
    expect(html).toContain("max-width: 100%;");
    expect(html).toContain("HSC-164");
    expect(html).not.toContain("<th>Exam Tags</th>");
    expect(html).not.toContain('class="col-exam"');
    expect(html.match(/Syn: JB 23/g)).toHaveLength(1);
    // Paper-calibrated light header & slate ink highlights (zero website dark green or amber yellow)
    expect(html).toContain("background: #EEF1F5;");
    expect(html).toContain("background: #EDF2F7;");
    expect(html).not.toContain("#14532D");
    expect(html).not.toContain("#FEF3C7");
    expect(html).not.toContain("#F59E0B");
    expect(html).not.toContain("#FEF6E0");
  });

  it("supports paper-calibrated color themes, custom paper-graded accent colors, binding margins, plain highlight mode, custom title, and practice worksheet lines", () => {
    const html = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Synonym & Antonym Master Chart",
          subtitle: "Sub",
          entries: [SAMPLE_SYN_ENTRY],
        },
      ],
      orientation: "portrait",
      style: {
        theme: "warm_book",
        highlightStyle: "none",
        marginPreset: "binding",
        fontScale: "large",
        density: "spacious",
        showAntonyms: false,
        practiceMode: "blank_bangla",
        customTitle: "DU C-Unit Practice Sheet",
      },
      filterLabel: "Uni: DU · Session: 24-25",
    });

    expect(html).toContain("background: #F4EEE3;");
    expect(html).toContain("margin: 14mm 8mm 14mm 15mm;");
    expect(html).toContain("DU C-Unit Practice Sheet");
    expect(html).toContain("practice-lines");
    expect(html).not.toContain("<th>Antonyms</th>");
    expect(html).not.toContain('class="term-direct"');
    expect(html).not.toContain('class="legend-strip"');

    const customAccentHtml = buildMasterChartPdfHtml({
      sections: [
        {
          chartType: "SYN_ANT",
          title: "Custom Accent Sheet",
          subtitle: "Sub",
          entries: [SAMPLE_SYN_ENTRY],
        },
      ],
      orientation: "portrait",
      style: {
        theme: "notebook",
        accentColor: "#6D28D9",
      },
      filterLabel: "All Parts",
    });
    const expectedTone = derivePaperToneFromHex("#6D28D9", false);
    expect(customAccentHtml).toContain(`background: ${expectedTone.bg};`);
    expect(customAccentHtml).toContain(`color: ${expectedTone.ink};`);
  });
});

import {
  applyMasterChartPrintFilters,
  derivePaperToneFromHex,
  parseBoardPairsFromLabel,
  parseSessionFromTag,
  parseUniversityFromTag,
} from "@/lib/masterChartPrintConfig";

describe("masterChartPrintConfig filters", () => {
  it("parses university, session, and multi-board tags accurately", () => {
    expect(parseUniversityFromTag("Opt: DU C 24-25 (Re-Exam)")).toBe("DU");
    expect(parseUniversityFromTag("IBA-JU 23-24")).toBe("IBA-JU");
    expect(parseUniversityFromTag("JnU C 25-26")).toBe("JnU");
    expect(parseSessionFromTag("JU E 19-20 Set-C")).toBe("19-20");
    expect(parseBoardPairsFromLabel("JB 24, CB 19, DIN.B 19")).toEqual([
      { board: "JB", year: "24" },
      { board: "CB", year: "19" },
      { board: "DIN.B", year: "19" },
    ]);
  });

  it("filters by university + session, HSC board + year, alphabet range, and row slice", () => {
    const e1 = SAMPLE_SYN_ENTRY; // Abjure: JU 19-20, DU 11-12, DB 25
    const e2: EnrichedMasterChartEntry = {
      ...SAMPLE_SYN_ENTRY,
      id: "syn-2",
      rowNumber: 2,
      word: "Mercy",
      examBadges: ["RU B 24-25"],
      headwordAdmissionBadges: ["RU B 24-25"],
      synBadges: [],
      antBadges: ["RU B 24-25"],
      synTermHighlights: [],
      antTermHighlights: [],
      boardBadges: [
        {
          label: "CTG.B 25",
          fullLabel: "Q3 · CTG.B 25",
          questionId: "hsc-3",
          letter: "c",
          word: "Mercy",
          askType: "ANTONYM",
        },
      ],
    };
    const e3: EnrichedMasterChartEntry = {
      ...SAMPLE_SYN_ENTRY,
      id: "syn-3",
      rowNumber: 3,
      word: "Zenith",
      examBadges: ["DU C 24-25"],
      headwordAdmissionBadges: ["DU C 24-25"],
      synBadges: ["DU C 24-25"],
      antBadges: [],
      synTermHighlights: [],
      antTermHighlights: [],
      boardBadges: [],
    };

    const all = [e1, e2, e3];

    // Combined university + session matches tag-level accurately (DU + 24-25 -> only Zenith, NOT Abjure)
    expect(
      applyMasterChartPrintFilters(all, {
        universities: ["DU"],
        sessions: ["24-25"],
      }).map((x) => x.word)
    ).toEqual(["Zenith"]);

    // HSC Board + year
    expect(
      applyMasterChartPrintFilters(all, {
        boards: ["CTG.B"],
        boardYears: ["2025"],
      }).map((x) => x.word)
    ).toEqual(["Mercy"]);

    // Alphabet range
    expect(
      applyMasterChartPrintFilters(all, { letterRange: "K-O" }).map((x) => x.word)
    ).toEqual(["Mercy"]);

    // Row slice (1-based)
    expect(
      applyMasterChartPrintFilters(all, { fromRow: 2, toRow: 3 }).map((x) => x.word)
    ).toEqual(["Mercy", "Zenith"]);
  });
});
