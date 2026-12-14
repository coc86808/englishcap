import {
  ChartTermHighlight,
  EnrichedMasterChartEntry,
  MasterChartType,
  splitChartTerms,
} from "@/lib/masterChartEnricher";
import { buildEmbeddedFontCss, escapeHtml } from "@/lib/pdfTemplate";
import {
  buildMasterChartFilename,
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
} from "@/lib/pdfLayout";
import {
  DEFAULT_PRINT_STYLE_OPTIONS,
  MasterChartHighlightStyle,
  MasterChartMarginPreset,
  MasterChartPrintStyleOptions,
  MasterChartPrintTheme,
} from "@/lib/masterChartPrintConfig";

export { buildMasterChartFilename };
export type {
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
};

export interface MasterChartPrintSection {
  chartType: MasterChartType;
  title: string;
  subtitle: string;
  entries: EnrichedMasterChartEntry[];
}

export interface BuildMasterChartPdfHtmlOptions {
  sections: MasterChartPrintSection[];
  orientation: MasterChartPrintOrientation;
  /** Legacy compatibility: maps to theme="bw" or "notebook" when style.theme is omitted */
  colorMode?: MasterChartPrintColorMode;
  /** Legacy compatibility: maps to showInlineBadges & showLegend when style is omitted */
  showBadges?: boolean;
  style?: Partial<MasterChartPrintStyleOptions>;
  filterLabel: string;
  searchQuery?: string;
  generatedDate?: string;
  previewMode?: boolean;
  autoPrint?: boolean;
  downloadPdfUrl?: string;
}

interface PaperPalette {
  ink: string;
  inkMuted: string;
  accent: string;
  accentLine: string;
  tableHeadBg: string;
  tableHeadInk: string;
  tableHeadBorder: string;
  border: string;
  zebraBg: string;
  chipBg: string;
  chipBorder: string;
  chipInk: string;
  sectionBg: string;
  wordPlain: string;
  wordSpell: string;
  numInk: string;
  numBoardInk: string;
  directBg: string;
  directBorder: string;
  directInk: string;
  alsoBg: string;
  alsoBorder: string;
  alsoInk: string;
  boardBg: string;
  boardBorder: string;
  boardInk: string;
  admPillBg: string;
  admPillBorder: string;
  admPillInk: string;
  logoBg: string;
  logoTassel: string;
  previewBackdrop: string;
}

/**
 * Paper-calibrated palettes designed for physical A4 printing & notebook study:
 * light tinted headers (no heavy ink-soaking dark bars), crisp dark ink, and
 * readable pastel highlight grading that photocopies and prints cleanly.
 */
export function resolvePaperPalette(
  theme: MasterChartPrintTheme,
  highlightStyle: MasterChartHighlightStyle = "subtle"
): PaperPalette {
  const vivid = highlightStyle === "vivid";

  if (theme === "bw") {
    return {
      ink: "#111111",
      inkMuted: "#4A4A4A",
      accent: "#111111",
      accentLine: "#111111",
      tableHeadBg: "#F1F1F1",
      tableHeadInk: "#111111",
      tableHeadBorder: "#111111",
      border: "#C4C4C4",
      zebraBg: "#FAFAFA",
      chipBg: "#F4F4F4",
      chipBorder: "#888888",
      chipInk: "#111111",
      sectionBg: "#F3F3F3",
      wordPlain: "#111111",
      wordSpell: "#111111",
      numInk: "#333333",
      numBoardInk: "#111111",
      directBg: vivid ? "#DCDCDC" : "#EFEFEF",
      directBorder: "#222222",
      directInk: "#111111",
      alsoBg: "#FFFFFF",
      alsoBorder: "#444444",
      alsoInk: "#111111",
      boardBg: "#FFFFFF",
      boardBorder: "#555555",
      boardInk: "#111111",
      admPillBg: "#F5F5F5",
      admPillBorder: "#777777",
      admPillInk: "#111111",
      logoBg: "#222222",
      logoTassel: "#D4D4D4",
      previewBackdrop: "#EAEAEA",
    };
  }

  if (theme === "warm_book") {
    return {
      ink: "#261F1B",
      inkMuted: "#5E5047",
      accent: "#5C3D2E",
      accentLine: "#7C5C3E",
      tableHeadBg: "#F5EFE4",
      tableHeadInk: "#2D221B",
      tableHeadBorder: "#7C5C3E",
      border: "#DDD3C4",
      zebraBg: "#FCF9F4",
      chipBg: "#F7F2E8",
      chipBorder: "#CBBBA3",
      chipInk: "#4A3525",
      sectionBg: "#F5EFE4",
      wordPlain: "#3A281E",
      wordSpell: "#2C4257",
      numInk: "#6D5E53",
      numBoardInk: "#8F2D28",
      directBg: vivid ? "#FCE4A6" : "#FBF1D9",
      directBorder: vivid ? "#B7791F" : "#CFA04C",
      directInk: "#6B3E07",
      alsoBg: vivid ? "#DCE8F7" : "#F0F4F9",
      alsoBorder: vivid ? "#3B6EA5" : "#8AA6C7",
      alsoInk: "#23436D",
      boardBg: vivid ? "#FADAD6" : "#FAF0EE",
      boardBorder: vivid ? "#B83B35" : "#D9A09B",
      boardInk: "#8C2924",
      admPillBg: "#F6F0E6",
      admPillBorder: "#CFC0AA",
      admPillInk: "#4D3929",
      logoBg: "#5C3D2E",
      logoTassel: "#D49B54",
      previewBackdrop: "#ECE7DF",
    };
  }

  if (theme === "academic_navy") {
    return {
      ink: "#162032",
      inkMuted: "#4B5B73",
      accent: "#16325C",
      accentLine: "#1E4079",
      tableHeadBg: "#EBF1F9",
      tableHeadInk: "#15325B",
      tableHeadBorder: "#1E4079",
      border: "#CBD7E8",
      zebraBg: "#F7FAFE",
      chipBg: "#EEF4FB",
      chipBorder: "#B3C7E2",
      chipInk: "#15325B",
      sectionBg: "#ECF2FA",
      wordPlain: "#15325B",
      wordSpell: "#1E4E8C",
      numInk: "#556680",
      numBoardInk: "#9B2226",
      directBg: vivid ? "#FDE69E" : "#FEF6DF",
      directBorder: vivid ? "#C07A12" : "#D8A138",
      directInk: "#7A4507",
      alsoBg: vivid ? "#D7E8FF" : "#EEF5FF",
      alsoBorder: vivid ? "#2563EB" : "#78A4E0",
      alsoInk: "#1D468A",
      boardBg: vivid ? "#FCDAD9" : "#FDF2F2",
      boardBorder: vivid ? "#C53030" : "#E0A2A2",
      boardInk: "#961E1E",
      admPillBg: "#EEF3FA",
      admPillBorder: "#B9CBE2",
      admPillInk: "#1C3B6E",
      logoBg: "#16325C",
      logoTassel: "#D69E2E",
      previewBackdrop: "#E5ECF4",
    };
  }

  if (theme === "soft_sage") {
    return {
      ink: "#1A241E",
      inkMuted: "#4D5E54",
      accent: "#1B4332",
      accentLine: "#2D6A4F",
      tableHeadBg: "#ECF4EE",
      tableHeadInk: "#1B4332",
      tableHeadBorder: "#2D6A4F",
      border: "#CFE0D5",
      zebraBg: "#F7FBF8",
      chipBg: "#EFF6F1",
      chipBorder: "#B6D0BF",
      chipInk: "#1B4332",
      sectionBg: "#EDF5EF",
      wordPlain: "#1B4332",
      wordSpell: "#1E4E8C",
      numInk: "#53645A",
      numBoardInk: "#9B1C1C",
      directBg: vivid ? "#FDE69E" : "#FEF6DF",
      directBorder: vivid ? "#C27803" : "#D69E2E",
      directInk: "#7C470A",
      alsoBg: vivid ? "#D7E8FF" : "#EEF5FF",
      alsoBorder: vivid ? "#2563EB" : "#7AA4DE",
      alsoInk: "#1E4B8C",
      boardBg: vivid ? "#FCDAD9" : "#FDF2F2",
      boardBorder: vivid ? "#C53030" : "#E2A3A3",
      boardInk: "#991B1B",
      admPillBg: "#EEF5F0",
      admPillBorder: "#B9D2C2",
      admPillInk: "#1F4D36",
      logoBg: "#2D6A4F",
      logoTassel: "#D98A4E",
      previewBackdrop: "#E7EEE9",
    };
  }

  // Default: "notebook" (Classic Paper — crisp slate + paper-safe subtle grading)
  return {
    ink: "#18181B",
    inkMuted: "#52525B",
    accent: "#1E293B",
    accentLine: "#334155",
    tableHeadBg: "#EEF2F6",
    tableHeadInk: "#1E293B",
    tableHeadBorder: "#334155",
    border: "#CBD5E1",
    zebraBg: "#F8FAFC",
    chipBg: "#F1F5F9",
    chipBorder: "#CBD5E1",
    chipInk: "#334155",
    sectionBg: "#F1F5F9",
    wordPlain: "#1E293B",
    wordSpell: "#1E40AF",
    numInk: "#64748B",
    numBoardInk: "#991B1B",
    directBg: vivid ? "#FDE69E" : "#FEF6E0",
    directBorder: vivid ? "#B7791F" : "#D99B38",
    directInk: "#7C470A",
    alsoBg: vivid ? "#DBEAFE" : "#F0F5FF",
    alsoBorder: vivid ? "#2563EB" : "#7AA2DC",
    alsoInk: "#1E40AF",
    boardBg: vivid ? "#FEE2E2" : "#FDF3F2",
    boardBorder: vivid ? "#DC2626" : "#E2A6A6",
    boardInk: "#991B1B",
    admPillBg: "#F1F5F9",
    admPillBorder: "#CBD5E1",
    admPillInk: "#334155",
    logoBg: "#1E293B",
    logoTassel: "#D99B38",
    previewBackdrop: "#E8ECEF",
  };
}

export function resolvePdfPageMargins(marginPreset: MasterChartMarginPreset): {
  top: string;
  right: string;
  bottom: string;
  left: string;
} {
  if (marginPreset === "narrow") {
    return { top: "12mm", right: "6mm", bottom: "12mm", left: "6mm" };
  }
  if (marginPreset === "binding") {
    return { top: "14mm", right: "8mm", bottom: "14mm", left: "15mm" };
  }
  return { top: "14mm", right: "9mm", bottom: "14mm", left: "9mm" };
}

export function buildMasterChartRunningHeaderHtml(
  title: string,
  themeOrColorMode: MasterChartPrintTheme | MasterChartPrintColorMode
): string {
  const theme: MasterChartPrintTheme =
    themeOrColorMode === "color" ? "notebook" : themeOrColorMode;
  const pal = resolvePaperPalette(theme, "subtle");

  return `<div style="width:100%;padding:0 9mm 2mm;font-family:'Plus Jakarta Sans','Hind Siliguri',Arial,sans-serif;font-size:8px;color:${pal.inkMuted};display:flex;align-items:center;justify-content:space-between;border-bottom:0.5pt solid ${pal.border};box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
  <span style="font-weight:700;color:${pal.accent};letter-spacing:0.03em;">ENGLISHCAP · STUDY SHEET</span>
  <span style="font-weight:600;color:${pal.ink};">${escapeHtml(title)}</span>
</div>`;
}

export function buildMasterChartRunningFooterHtml(
  themeOrColorMode: MasterChartPrintTheme | MasterChartPrintColorMode
): string {
  const theme: MasterChartPrintTheme =
    themeOrColorMode === "color" ? "notebook" : themeOrColorMode;
  const pal = resolvePaperPalette(theme, "subtle");

  return `<div style="width:100%;padding:2mm 9mm 0;font-family:'Plus Jakarta Sans','Hind Siliguri',Arial,sans-serif;font-size:8px;color:${pal.inkMuted};display:flex;align-items:center;justify-content:space-between;border-top:0.5pt solid ${pal.border};box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
  <span>EnglishCap · Printable Study Sheet (englishcap.vercel.app)</span>
  <span style="font-weight:600;color:${pal.ink};">Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
</div>`;
}

function renderSynAntTermsHtml(
  text: string,
  highlights: ChartTermHighlight[] | undefined,
  highlightStyle: MasterChartHighlightStyle
): string {
  const terms = splitChartTerms(text);
  if (terms.length === 0) return `<span class="muted-dash">—</span>`;

  if (highlightStyle === "none") {
    return terms
      .map((term, idx) => {
        const comma = idx < terms.length - 1 ? `<span class="term-comma">, </span>` : "";
        return `<span class="term-plain">${escapeHtml(term)}</span>${comma}`;
      })
      .join("");
  }

  const hiMap = new Map<string, ChartTermHighlight>();
  for (const h of highlights || []) {
    hiMap.set(h.term.trim().toLowerCase(), h);
  }

  return terms
    .map((term, idx) => {
      const hi = hiMap.get(term.trim().toLowerCase());
      const comma = idx < terms.length - 1 ? `<span class="term-comma">, </span>` : "";
      if (!hi) {
        return `<span class="term-plain">${escapeHtml(term)}</span>${comma}`;
      }
      const cls = hi.kind === "direct" ? "term-direct" : "term-also";
      return `<span class="${cls}">${escapeHtml(term)}</span>${comma}`;
    })
    .join("");
}

function dedupeLabels(labels: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of labels) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

/**
 * Normalizes active column weight array into percentage strings summing to 100%.
 * Guarantees the `#` column preserves its safe minimum width when visible.
 */
function buildProportionalColgroup(
  columns: Array<{ weight: number; fixedPct?: number }>
): string {
  const fixedTotal = columns.reduce((s, c) => s + (c.fixedPct || 0), 0);
  const flexTotal = columns.reduce((s, c) => s + (c.fixedPct ? 0 : c.weight), 0);
  const remaining = Math.max(10, 100 - fixedTotal);

  const widths = columns.map((c) => {
    if (c.fixedPct) return `${c.fixedPct}%`;
    const pct = (c.weight / Math.max(1, flexTotal)) * remaining;
    return `${Number(pct.toFixed(1))}%`;
  });

  return `<colgroup>${widths.map((w) => `<col style="width:${w};" />`).join("")}</colgroup>`;
}

function renderBlankPracticeLines(lines = 2): string {
  return `<div class="practice-lines">${Array.from({ length: lines })
    .map(() => `<div class="practice-line"></div>`)
    .join("")}</div>`;
}

function renderSynAntSection(
  section: MasterChartPrintSection,
  style: MasterChartPrintStyleOptions,
  orientation: MasterChartPrintOrientation
): string {
  const isPortrait = orientation === "portrait";
  const showBadges = style.showInlineBadges && style.highlightStyle !== "none";
  const numPct = isPortrait ? 11.5 : 8.5;

  const cols: Array<{ key: string; label: string; isBn?: boolean; weight: number; fixedPct?: number }> =
    [];
  if (style.showRowNum) {
    cols.push({ key: "num", label: "#", weight: 0, fixedPct: numPct });
  }
  cols.push({ key: "word", label: "Word", weight: isPortrait ? 17.5 : 16 });
  if (style.showSynonyms) {
    cols.push({ key: "syn", label: "Synonyms", weight: isPortrait ? 27 : 29.5 });
  }
  if (style.showAntonyms) {
    cols.push({ key: "ant", label: "Antonyms", weight: isPortrait ? 26 : 28 });
  }
  if (style.showBangla) {
    cols.push({ key: "bn", label: "বাংলা অর্থ", isBn: true, weight: 18 });
  }

  const rowsHtml = section.entries
    .map((entry) => {
      const isBoardRow = entry.part === "BOARD";
      const rowCode = isBoardRow
        ? `HSC-${entry.rowNumber}`
        : `${entry.part}-${entry.rowNumber}`;

      const useHeadAdmHighlight =
        entry.headwordCameAtAdmission && style.highlightStyle !== "none";
      const headwordHtml = useHeadAdmHighlight
        ? `<span class="kw-head-adm">${escapeHtml(entry.word)}</span>`
        : `<span class="kw-head-plain">${escapeHtml(entry.word)}</span>`;

      const hscTagHtml =
        showBadges && entry.boardBadges.length > 0
          ? `<div class="head-tags"><span class="tag-hsc-board">HSC BOARD</span></div>`
          : "";

      const synAdmLabels = dedupeLabels(entry.synBadges);
      const synBoardLabels = dedupeLabels(entry.boardSynBadges.map((b) => b.label));
      const synTerms = renderSynAntTermsHtml(
        entry.synonymsText,
        entry.synTermHighlights,
        style.highlightStyle
      );
      const synSubBadges =
        showBadges && (synAdmLabels.length > 0 || synBoardLabels.length > 0)
          ? `<div class="cell-badges">${synAdmLabels
              .map((b) => `<span class="pill-adm">Syn: ${escapeHtml(b)}</span>`)
              .join("")}${synBoardLabels
              .map((b) => `<span class="pill-board">Syn: ${escapeHtml(b)}</span>`)
              .join("")}</div>`
          : "";

      const antAdmLabels = dedupeLabels(entry.antBadges);
      const antBoardLabels = dedupeLabels(entry.boardAntBadges.map((b) => b.label));
      const antTerms = renderSynAntTermsHtml(
        entry.antonymsText,
        entry.antTermHighlights,
        style.highlightStyle
      );
      const antSubBadges =
        showBadges && (antAdmLabels.length > 0 || antBoardLabels.length > 0)
          ? `<div class="cell-badges">${antAdmLabels
              .map((b) => `<span class="pill-adm">Ant: ${escapeHtml(b)}</span>`)
              .join("")}${antBoardLabels
              .map((b) => `<span class="pill-board">Ant: ${escapeHtml(b)}</span>`)
              .join("")}</div>`
          : "";

      const cells: string[] = [];
      if (style.showRowNum) {
        cells.push(
          `<td class="col-num ${isBoardRow ? "num-board" : ""}">${escapeHtml(rowCode)}</td>`
        );
      }
      cells.push(`<td class="col-word">${headwordHtml}${hscTagHtml}</td>`);
      if (style.showSynonyms) {
        cells.push(
          `<td class="col-syn">${
            style.practiceMode === "blank_syn_ant"
              ? renderBlankPracticeLines(2)
              : `${synTerms}${synSubBadges}`
          }</td>`
        );
      }
      if (style.showAntonyms) {
        cells.push(
          `<td class="col-ant">${
            style.practiceMode === "blank_syn_ant"
              ? renderBlankPracticeLines(2)
              : `${antTerms}${antSubBadges}`
          }</td>`
        );
      }
      if (style.showBangla) {
        cells.push(
          `<td class="col-bn bn-text">${
            style.practiceMode === "blank_bangla"
              ? renderBlankPracticeLines(1)
              : escapeHtml(entry.banglaMeaning || "—")
          }</td>`
        );
      }

      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  return `<table class="chart-table">
    ${buildProportionalColgroup(cols)}
    <thead>
      <tr>
        ${cols
          .map((c) => `<th${c.isBn ? ' class="bn-text"' : ""}>${c.label}</th>`)
          .join("")}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

function renderSpellingSection(
  section: MasterChartPrintSection,
  style: MasterChartPrintStyleOptions,
  orientation: MasterChartPrintOrientation
): string {
  const isPortrait = orientation === "portrait";
  const cols: Array<{ key: string; label: string; isBn?: boolean; weight: number; fixedPct?: number }> =
    [];
  if (style.showRowNum) {
    cols.push({ key: "num", label: "#", weight: 0, fixedPct: isPortrait ? 10 : 8 });
  }
  cols.push({ key: "word", label: "Correct Spelling", weight: 23 });
  cols.push({ key: "tip", label: "Spelling Tip / Tricky Spot", weight: isPortrait ? 40 : 42 });
  if (style.showBangla) {
    cols.push({ key: "bn", label: "বাংলা অর্থ", isBn: true, weight: 27 });
  }

  const rowsHtml = section.entries
    .map((entry) => {
      const rowCode = `${entry.part}-${entry.rowNumber}`;
      const cells: string[] = [];
      if (style.showRowNum) {
        cells.push(`<td class="col-num">${escapeHtml(rowCode)}</td>`);
      }
      cells.push(`<td class="col-word"><span class="kw-spell">${escapeHtml(entry.word)}</span></td>`);
      cells.push(`<td>${escapeHtml(entry.tipOrUsage || "—")}</td>`);
      if (style.showBangla) {
        cells.push(
          `<td class="col-bn bn-text">${
            style.practiceMode === "blank_bangla"
              ? renderBlankPracticeLines(1)
              : escapeHtml(entry.banglaMeaning || "—")
          }</td>`
        );
      }
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  return `<table class="chart-table">
    ${buildProportionalColgroup(cols)}
    <thead>
      <tr>
        ${cols
          .map((c) => `<th${c.isBn ? ' class="bn-text"' : ""}>${c.label}</th>`)
          .join("")}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

function renderPrepositionSection(
  section: MasterChartPrintSection,
  style: MasterChartPrintStyleOptions,
  orientation: MasterChartPrintOrientation
): string {
  const isPortrait = orientation === "portrait";
  const cols: Array<{ key: string; label: string; weight: number; fixedPct?: number }> = [];
  if (style.showRowNum) {
    cols.push({ key: "num", label: "#", weight: 0, fixedPct: isPortrait ? 9 : 8 });
  }
  cols.push({ key: "word", label: "Appropriate Preposition", weight: 33 });
  cols.push({ key: "usage", label: "Meaning / Usage", weight: 58 });

  const rowsHtml = section.entries
    .map((entry) => {
      const cells: string[] = [];
      if (style.showRowNum) {
        cells.push(`<td class="col-num">${entry.rowNumber}</td>`);
      }
      cells.push(
        `<td class="col-word"><span class="kw-head-plain">${escapeHtml(entry.word)}</span></td>`
      );
      cells.push(
        `<td>${
          style.practiceMode === "blank_bangla" || style.practiceMode === "blank_syn_ant"
            ? renderBlankPracticeLines(1)
            : escapeHtml(entry.tipOrUsage || "—")
        }</td>`
      );
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  return `<table class="chart-table">
    ${buildProportionalColgroup(cols)}
    <thead>
      <tr>
        ${cols.map((c) => `<th>${c.label}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

export function buildMasterChartPdfHtml(
  options: BuildMasterChartPdfHtmlOptions
): string {
  const {
    sections,
    orientation,
    colorMode,
    showBadges,
    style: styleInput,
    filterLabel,
    searchQuery,
    generatedDate = new Date().toISOString().slice(0, 10),
    previewMode = false,
    autoPrint = false,
    downloadPdfUrl = "",
  } = options;

  const resolvedTheme: MasterChartPrintTheme =
    styleInput?.theme ?? (colorMode === "bw" ? "bw" : DEFAULT_PRINT_STYLE_OPTIONS.theme);

  const style: MasterChartPrintStyleOptions = {
    ...DEFAULT_PRINT_STYLE_OPTIONS,
    ...styleInput,
    theme: resolvedTheme,
    showInlineBadges:
      styleInput?.showInlineBadges ??
      (typeof showBadges === "boolean" ? showBadges : DEFAULT_PRINT_STYLE_OPTIONS.showInlineBadges),
    showLegend:
      styleInput?.showLegend ??
      (typeof showBadges === "boolean" ? showBadges : DEFAULT_PRINT_STYLE_OPTIONS.showLegend),
  };

  const isPortrait = orientation === "portrait";
  const pal = resolvePaperPalette(style.theme, style.highlightStyle);
  const margins = resolvePdfPageMargins(style.marginPreset);
  const fontCss = buildEmbeddedFontCss();
  const totalRows = sections.reduce((sum, s) => sum + s.entries.length, 0);

  const customTitleClean = (style.customTitle || "").trim();
  const mainHeading =
    customTitleClean ||
    (sections.length === 1 ? sections[0].title : "Complete Master Study Charts");
  const pageTitle = `${mainHeading} — EnglishCap Study Sheet`;

  // Typography & spacing scales calibrated for paper legibility
  const fontScaleMult =
    style.fontScale === "compact" ? 0.9 : style.fontScale === "large" ? 1.12 : 1;
  const pt = (base: number) => `${(base * fontScaleMult).toFixed(2)}pt`;

  const padY =
    style.density === "tight"
      ? isPortrait
        ? "1.15mm"
        : "1.35mm"
      : style.density === "spacious"
        ? isPortrait
          ? "2.35mm"
          : "2.7mm"
        : isPortrait
          ? "1.6mm"
          : "1.9mm";
  const padX = isPortrait ? "1.5mm" : "2mm";

  const sheetMaxWidth = orientation === "landscape" ? "277mm" : "192mm";
  const hasSynAnt = sections.some((s) => s.chartType === "SYN_ANT");

  const sectionsHtml = sections
    .map((sec, idx) => {
      const breakClass = idx > 0 ? " section-break" : "";
      const tableHtml =
        sec.chartType === "SYN_ANT"
          ? renderSynAntSection(sec, style, orientation)
          : sec.chartType === "SPELLING"
            ? renderSpellingSection(sec, style, orientation)
            : renderPrepositionSection(sec, style, orientation);

      return `<section class="chart-section${breakClass}">
        ${
          sections.length > 1 || idx > 0
            ? `<div class="section-banner">
                <div>
                  <h2 class="section-heading">${escapeHtml(sec.title)}</h2>
                  <p class="section-sub">${escapeHtml(sec.subtitle)}</p>
                </div>
                <span class="meta-chip">${sec.entries.length} entries</span>
              </div>`
            : ""
        }
        ${tableHtml}
      </section>`;
    })
    .join("");

  const legendHtml =
    hasSynAnt && style.showLegend && style.highlightStyle !== "none" && style.practiceMode === "none"
      ? `<div class="legend-strip">
          <span class="legend-item"><span class="sw sw-direct"></span>Came at Admission (Exact Answer)</span>
          <span class="legend-item"><span class="sw sw-also"></span>Also Asked in Admission</span>
          <span class="legend-item"><span class="sw sw-board"></span>HSC Board Question</span>
        </div>`
      : "";

  const practiceBannerHtml =
    style.practiceMode !== "none"
      ? `<div class="practice-banner">
          <strong>Self-Test Practice Sheet:</strong>
          <span>${
            style.practiceMode === "blank_bangla"
              ? "Write the Bangla meaning for each entry on the dotted lines."
              : "Write matching synonyms and antonyms for each headword on the dotted lines."
          }</span>
        </div>`
      : "";

  const themeBadgeLabel =
    style.theme === "bw"
      ? "Laser B&W"
      : style.theme === "warm_book"
        ? "Warm Book"
        : style.theme === "academic_navy"
          ? "Academic Navy"
          : style.theme === "soft_sage"
            ? "Soft Sage"
            : "Classic Paper";

  const toolbarHtml = previewMode
    ? `<div class="no-print toolbar-bar">
        <div class="toolbar-inner">
          <div class="toolbar-title">
            <strong>EnglishCap Study Print Preview</strong>
            <span>${escapeHtml(filterLabel)} · ${totalRows} rows · A4 ${
              orientation === "landscape" ? "Landscape" : "Portrait"
            } · ${themeBadgeLabel}</span>
          </div>
          <div class="toolbar-actions">
            <button type="button" class="tb-btn tb-btn-primary" onclick="window.print()">Print Now (Ctrl+P)</button>
            ${
              downloadPdfUrl
                ? `<a href="${escapeHtml(downloadPdfUrl)}" class="tb-btn tb-btn-secondary">Download PDF</a>`
                : ""
            }
            <button type="button" class="tb-btn tb-btn-ghost" onclick="window.close()">Close</button>
          </div>
        </div>
      </div>`
    : "";

  const autoPrintScript =
    previewMode && autoPrint
      ? `<script>
window.addEventListener("load", function () {
  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(function () {
    setTimeout(function () { window.print(); }, 180);
  });
});
</script>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(pageTitle)}</title>
<style>
${fontCss}

@page {
  size: A4 ${orientation};
  margin: ${margins.top} ${margins.right} ${margins.bottom} ${margins.left};
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: 'Plus Jakarta Sans', 'Hind Siliguri', Arial, sans-serif;
  color: ${pal.ink};
  background: ${previewMode ? pal.previewBackdrop : "#FFFFFF"};
  font-size: ${pt(8.3)};
  line-height: 1.38;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

.bn-text {
  font-family: 'Hind Siliguri', 'Plus Jakarta Sans', Arial, sans-serif;
}

.sheet-shell {
  width: 100%;
  ${
    previewMode
      ? `max-width: ${sheetMaxWidth}; margin: 16px auto 28px; background: #FFFFFF; padding: 9mm 10mm; border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);`
      : "padding: 0;"
  }
}

.doc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 3.2mm;
  margin-bottom: 3.2mm;
  border-bottom: 1.3pt solid ${pal.accentLine};
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 8px;
}

.brand-title {
  font-size: 13pt;
  font-weight: 700;
  color: ${pal.accent};
  line-height: 1.15;
}

.brand-sub {
  font-size: 8pt;
  color: ${pal.inkMuted};
  margin-top: 1.5px;
}

.meta-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  max-width: 50%;
}

.meta-chip {
  display: inline-block;
  padding: 1.5px 7px;
  border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 6.9pt;
  font-weight: 600;
  background: ${pal.chipBg};
  border: 0.55pt solid ${pal.chipBorder};
  color: ${pal.chipInk};
}

.legend-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 3mm;
  padding: 2mm 2.8mm;
  border-radius: 4px;
  background: ${pal.sectionBg};
  border: 0.5pt solid ${pal.border};
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 7.2pt;
  font-weight: 600;
  color: ${pal.inkMuted};
}

.sw {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.sw-direct {
  background: ${pal.directBg};
  border: 0.9pt solid ${pal.directBorder};
}

.sw-also {
  background: ${pal.alsoBg};
  border: 0.9pt dashed ${pal.alsoBorder};
}

.sw-board {
  background: ${pal.boardBg};
  border: 0.9pt solid ${pal.boardBorder};
}

.practice-banner {
  margin-bottom: 3mm;
  padding: 2mm 3mm;
  border-radius: 4px;
  background: ${pal.sectionBg};
  border: 0.6pt dashed ${pal.accentLine};
  font-size: 7.6pt;
  color: ${pal.ink};
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.chart-section {
  width: 100%;
}

.section-break {
  page-break-before: always;
  break-before: page;
}

.section-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 2.5mm;
  padding: 2mm 2.8mm;
  border-radius: 4px;
  background: ${pal.sectionBg};
  border-left: 2.4pt solid ${pal.accentLine};
}

.section-heading {
  font-size: 10.2pt;
  font-weight: 700;
  color: ${pal.accent};
}

.section-sub {
  font-size: 7.4pt;
  color: ${pal.inkMuted};
}

.chart-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}

.chart-table thead {
  display: table-header-group;
}

.chart-table th {
  text-align: left;
  padding: ${isPortrait ? "1.9mm 1.5mm" : "2.1mm 2mm"};
  font-size: ${pt(isPortrait ? 6.8 : 7.2)};
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  background: ${pal.tableHeadBg};
  color: ${pal.tableHeadInk};
  border: 0.45pt solid ${pal.border};
  border-bottom: 1.25pt solid ${pal.tableHeadBorder};
  vertical-align: middle;
  overflow: hidden;
}

.chart-table td {
  padding: ${padY} ${padX};
  border: 0.45pt solid ${pal.border};
  vertical-align: top;
  word-break: break-word;
  overflow-wrap: anywhere;
  overflow: hidden;
  font-size: ${pt(isPortrait ? 7.5 : 8.1)};
}

.chart-table tbody tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

${
  style.zebraRows
    ? `.chart-table tbody tr:nth-child(even) {
  background: ${pal.zebraBg};
}`
    : ""
}

.col-num {
  font-family: 'JetBrains Mono', monospace;
  font-size: ${pt(isPortrait ? 6.6 : 7.2)};
  font-weight: 600;
  color: ${pal.numInk};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.num-board {
  color: ${pal.numBoardInk};
  font-weight: 700;
}

.kw-head-adm {
  display: inline-block;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  padding: 1px 4.5px;
  border-radius: 3.5px;
  font-weight: 700;
  font-size: ${pt(isPortrait ? 7.9 : 8.5)};
  background: ${pal.directBg};
  border: 0.65pt solid ${pal.directBorder};
  color: ${pal.directInk};
}

.kw-head-plain {
  display: inline-block;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-weight: 700;
  font-size: ${pt(isPortrait ? 7.9 : 8.5)};
  color: ${pal.wordPlain};
}

.kw-spell {
  display: inline-block;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-weight: 700;
  font-size: ${pt(isPortrait ? 8 : 8.6)};
  color: ${pal.wordSpell};
}

.head-tags {
  margin-top: 2px;
  max-width: 100%;
}

.tag-hsc-board {
  display: inline-block;
  box-sizing: border-box;
  max-width: 100%;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
  line-height: 1.25;
  padding: ${isPortrait ? "0.8px 4px" : "0.5px 4.5px"};
  border-radius: 3.5px;
  font-size: ${pt(isPortrait ? 5.7 : 6.1)};
  font-weight: 700;
  letter-spacing: 0.02em;
  background: ${pal.boardBg};
  border: 0.55pt solid ${pal.boardBorder};
  color: ${pal.boardInk};
}

.term-direct {
  display: inline-block;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  padding: 0.5px 4px;
  border-radius: 3px;
  font-weight: 700;
  background: ${pal.directBg};
  border: 0.6pt solid ${pal.directBorder};
  color: ${pal.directInk};
}

.term-also {
  display: inline-block;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  padding: 0.5px 3.5px;
  border-radius: 3px;
  font-weight: 600;
  background: ${pal.alsoBg};
  border: 0.6pt dashed ${pal.alsoBorder};
  color: ${pal.alsoInk};
}

.cell-badges {
  margin-top: 2.5px;
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  min-width: 0;
  max-width: 100%;
}

.pill-adm {
  display: inline-block;
  box-sizing: border-box;
  max-width: 100%;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
  line-height: 1.25;
  padding: ${isPortrait ? "0.8px 4px" : "1px 4.5px"};
  border-radius: 3.5px;
  font-family: 'JetBrains Mono', monospace;
  font-size: ${pt(isPortrait ? 5.8 : 6.3)};
  font-weight: 600;
  background: ${pal.admPillBg};
  border: 0.5pt solid ${pal.admPillBorder};
  color: ${pal.admPillInk};
}

.pill-board {
  display: inline-block;
  box-sizing: border-box;
  max-width: 100%;
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
  line-height: 1.25;
  padding: ${isPortrait ? "0.8px 4px" : "1px 4.5px"};
  border-radius: 3.5px;
  font-family: 'JetBrains Mono', monospace;
  font-size: ${pt(isPortrait ? 5.8 : 6.3)};
  font-weight: 600;
  background: ${pal.boardBg};
  border: 0.5pt solid ${pal.boardBorder};
  color: ${pal.boardInk};
}

.col-bn {
  font-size: ${pt(isPortrait ? 7.6 : 8.2)};
  font-weight: 500;
  color: ${pal.ink};
}

.practice-lines {
  display: flex;
  flex-direction: column;
  gap: 5.5mm;
  padding-top: 3.5mm;
}

.practice-line {
  border-bottom: 0.6pt dotted ${pal.inkMuted};
  width: 100%;
  height: 1px;
}

.muted-dash {
  color: #888888;
}

.toolbar-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: #141B22;
  color: #F4F7F9;
  padding: 10px 16px;
  border-bottom: 1px solid #2A3540;
}

.toolbar-inner {
  max-width: ${sheetMaxWidth};
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.toolbar-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.86rem;
}

.toolbar-title span {
  font-size: 0.76rem;
  color: #B4C0CC;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 14px;
  border-radius: 7px;
  font-family: 'Plus Jakarta Sans', Arial, sans-serif;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid transparent;
}

.tb-btn-primary {
  background: #22C55E;
  color: #0B1912;
}

.tb-btn-secondary {
  background: #243240;
  color: #F1F5F9;
  border-color: #3D5064;
}

.tb-btn-ghost {
  background: transparent;
  color: #D2DCE6;
  border-color: #3D5064;
}

@media print {
  .no-print {
    display: none !important;
  }
  body {
    background: #FFFFFF !important;
  }
  .sheet-shell {
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    max-width: none !important;
  }
}
</style>
</head>
<body>
${toolbarHtml}
<main class="sheet-shell">
  <header class="doc-header">
    <div class="brand-lockup">
      <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="${pal.logoBg}"/>
        <path d="M12 25L32 15L52 25L32 35L12 25Z" fill="#FFFFFF"/>
        <path d="M21 30V41C21 44 26 47 32 47C38 47 43 44 43 41V30L32 35.5L21 30Z" fill="#E5EBF0"/>
        <path d="M50 26V39" stroke="${pal.logoTassel}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="50" cy="41.5" r="2.6" fill="${pal.logoTassel}"/>
      </svg>
      <div>
        <div class="brand-title">${escapeHtml(mainHeading)}</div>
        <div class="brand-sub">${escapeHtml(
          sections.length === 1
            ? sections[0].subtitle
            : "Synonym & Antonym, Spelling & Appropriate Prepositions — Printable Study Sheet"
        )}</div>
      </div>
    </div>
    <div class="meta-chips">
      <span class="meta-chip">${escapeHtml(filterLabel)}</span>
      <span class="meta-chip">${totalRows} entries</span>
      ${
        searchQuery
          ? `<span class="meta-chip">Filter: "${escapeHtml(searchQuery)}"</span>`
          : ""
      }
      <span class="meta-chip">${escapeHtml(generatedDate)}</span>
    </div>
  </header>
  ${practiceBannerHtml}
  ${legendHtml}
  ${sectionsHtml}
</main>
${autoPrintScript}
</body>
</html>`;
}
