import { EnrichedMasterChartEntry } from "@/lib/masterChartEnricher";

export type MasterChartPrintTheme =
  | "study_cards"
  | "notebook"
  | "academic_navy"
  | "warm_book"
  | "soft_teal"
  | "royal_plum"
  | "soft_sage"
  | "bw";

export type MasterChartHighlightStyle = "subtle" | "vivid" | "none";
export type MasterChartFontScale = "compact" | "standard" | "large";
export type MasterChartRowDensity = "tight" | "comfortable" | "spacious";
export type MasterChartMarginPreset = "narrow" | "standard" | "binding";
export type MasterChartPracticeMode = "none" | "blank_bangla" | "blank_syn_ant";

export interface PrintThemeOption {
  id: MasterChartPrintTheme;
  nameEn: string;
  nameBn: string;
  descEn: string;
  descBn: string;
  swatches: [string, string, string];
}

export const PRINT_THEME_OPTIONS: PrintThemeOption[] = [
  {
    id: "study_cards",
    nameEn: "Modern Cards",
    nameBn: "মডার্ন কার্ড",
    descEn: "Royal blue header, crimson headwords, blue exam answers & rounded row cards (Default)",
    descBn: "রয়্যাল ব্লু হেডার, লাল হেডওয়ার্ড, নীল হাইলাইট ও রাউন্ডেড রো কার্ড (ডিফল্ট)",
    swatches: ["#2147A8", "#C8232C", "#FFFFFF"],
  },
  {
    id: "notebook",
    nameEn: "Classic Paper",
    nameBn: "ক্লাসিক পেপার",
    descEn: "Ink-saving pale slate header & soft charcoal highlights",
    descBn: "কালি-সাশ্রয়ী হালকা স্লেট হেডার ও পরিষ্কার পেপার গ্রেডিং",
    swatches: ["#EEF1F5", "#1E293B", "#475569"],
  },
  {
    id: "academic_navy",
    nameEn: "Academic Navy",
    nameBn: "অ্যাকাডেমিক নেভি",
    descEn: "Clean university handout cobalt & royal blue print ink",
    descBn: "বিশ্ববিদ্যালয় হ্যান্ডআউটের মতো পরিষ্কার নেভি-ব্লু প্রিন্ট",
    swatches: ["#EBF1F9", "#153A75", "#4A7AC2"],
  },
  {
    id: "warm_book",
    nameEn: "Warm Book",
    nameBn: "বই স্টাইল",
    descEn: "Soft parchment & terracotta textbook tone — gentle on eyes",
    descBn: "চোখের আরামের জন্য হালকা বইয়ের মতো সেপিয়া ও টেরাকোটা টোন",
    swatches: ["#F4EEE3", "#6B2D1A", "#B86B52"],
  },
  {
    id: "royal_plum",
    nameEn: "Editorial Plum",
    nameBn: "রয়্যাল প্লাম",
    descEn: "Refined lavender-plum highlights for quick visual scanning",
    descBn: "সহজে শব্দ চিহ্নিত করার জন্য মার্জিত প্লাম-পার্পল গ্রেডিং",
    swatches: ["#F3EEF6", "#581C6B", "#9E6CB3"],
  },
  {
    id: "bw",
    nameEn: "Laser B&W",
    nameBn: "সাদা-কালো",
    descEn: "Zero color ink — crisp laser & photocopy ready",
    descBn: "সম্পূর্ণ সাদা-কালো — ফটোকপি ও লেজার প্রিন্টারের জন্য",
    swatches: ["#F0F0F0", "#111111", "#666666"],
  },
];

export interface PrintAccentColorPreset {
  id: string;
  hex: string; // empty string means "Match Theme Default"
  labelEn: string;
  labelBn: string;
}

export const PRINT_ACCENT_PRESETS: PrintAccentColorPreset[] = [
  { id: "auto", hex: "", labelEn: "Theme Auto", labelBn: "থিম অনুযায়ী" },
  { id: "slate", hex: "#334155", labelEn: "Ink Slate", labelBn: "স্লেট" },
  { id: "navy", hex: "#1D4ED8", labelEn: "Royal Blue", labelBn: "নেভি ব্লু" },
  { id: "teal", hex: "#0F766E", labelEn: "Study Teal", labelBn: "টিল" },
  { id: "plum", hex: "#6D28D9", labelEn: "Plum", labelBn: "বেগুনি" },
  { id: "wine", hex: "#9F1239", labelEn: "Burgundy", labelBn: "বার্গান্ডি" },
  { id: "espresso", hex: "#7C4A27", labelEn: "Sepia Brown", labelBn: "সেপিয়া" },
  { id: "charcoal", hex: "#18181B", labelEn: "Ink Black", labelBn: "কালো" },
];

export function sanitizeHexColor(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return "";
}

/**
 * Converts any user-chosen hex color into print-suitable paper grading:
 * - soft pastel fill (90% white blend, or 82% in vivid mode) so ink never bleeds
 * - refined mid-tone border (35% white blend)
 * - darkened high-contrast ink text (45% charcoal blend) for crisp readability on A4 paper
 */
export function derivePaperToneFromHex(
  hex: string,
  vivid = false
): { bg: string; border: string; ink: string } {
  const safe = sanitizeHexColor(hex) || "#334155";
  const r = Number.parseInt(safe.slice(1, 3), 16);
  const g = Number.parseInt(safe.slice(3, 5), 16);
  const b = Number.parseInt(safe.slice(5, 7), 16);

  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  const mix = (
    c1: [number, number, number],
    c2: [number, number, number],
    w2: number
  ) => {
    const w1 = 1 - w2;
    return `#${toHex(c1[0] * w1 + c2[0] * w2)}${toHex(
      c1[1] * w1 + c2[1] * w2
    )}${toHex(c1[2] * w1 + c2[2] * w2)}`;
  };

  const base: [number, number, number] = [r, g, b];
  const white: [number, number, number] = [255, 255, 255];
  const darkInk: [number, number, number] = [18, 22, 26];

  return {
    bg: mix(base, white, vivid ? 0.81 : 0.9),
    border: mix(base, white, vivid ? 0.18 : 0.36),
    ink: mix(base, darkInk, 0.42),
  };
}

export const ADMISSION_UNIVERSITY_OPTIONS = [
  "DU",
  "JU",
  "RU",
  "CU",
  "GST",
  "IBA-JU",
  "JnU",
  "BUP",
  "CoU",
  "HSTU",
  "IBA-DU",
  "KU",
  "SUST",
] as const;

export const ADMISSION_SESSION_OPTIONS = [
  "25-26",
  "24-25",
  "23-24",
  "22-23",
  "21-22",
  "20-21",
  "19-20",
  "18-19",
  "17-18",
  "16-17",
  "15-16",
  "14-15",
  "13-14",
  "12-13",
  "11-12",
  "10-11",
  "09-10",
  "08-09",
  "07-08",
  "06-07",
  "04-05",
  "03-04",
  "02-03",
  "01-02",
] as const;

export const RECENT_5_SESSIONS = ["25-26", "24-25", "23-24", "22-23", "21-22"];
export const RECENT_10_SESSIONS = [
  "25-26",
  "24-25",
  "23-24",
  "22-23",
  "21-22",
  "20-21",
  "19-20",
  "18-19",
  "17-18",
  "16-17",
];

export const HSC_BOARD_OPTIONS: Array<{ code: string; labelEn: string; labelBn: string }> = [
  { code: "DB", labelEn: "DB (Dhaka)", labelBn: "DB (ঢাকা)" },
  { code: "RB", labelEn: "RB (Rajshahi)", labelBn: "RB (রাজশাহী)" },
  { code: "CB", labelEn: "CB (Cumilla)", labelBn: "CB (কুমিল্লা)" },
  { code: "JB", labelEn: "JB (Jashore)", labelBn: "JB (যশোর)" },
  { code: "CTG.B", labelEn: "CTG.B (Chattogram)", labelBn: "CTG.B (চট্টগ্রাম)" },
  { code: "BB", labelEn: "BB (Barishal)", labelBn: "BB (বরিশাল)" },
  { code: "SB", labelEn: "SB (Sylhet)", labelBn: "SB (সিলেট)" },
  { code: "DIN.B", labelEn: "DIN.B (Dinajpur)", labelBn: "DIN.B (দিনাজপুর)" },
  { code: "MB", labelEn: "MB (Mymensingh)", labelBn: "MB (ময়মনসিংহ)" },
];

export const HSC_BOARD_YEAR_OPTIONS = ["2025", "2024", "2023", "2019", "2017"] as const;

export const LETTER_RANGE_OPTIONS = [
  { value: "", labelEn: "All (A–Z)", labelBn: "সব (A–Z)" },
  { value: "A-E", labelEn: "A – E", labelBn: "A – E" },
  { value: "F-J", labelEn: "F – J", labelBn: "F – J" },
  { value: "K-O", labelEn: "K – O", labelBn: "K – O" },
  { value: "P-T", labelEn: "P – T", labelBn: "P – T" },
  { value: "U-Z", labelEn: "U – Z", labelBn: "U – Z" },
] as const;

export interface MasterChartPrintFilterOptions {
  universities?: string[];
  sessions?: string[];
  boards?: string[];
  boardYears?: string[];
  letterRange?: string;
  fromRow?: number;
  toRow?: number;
}

export interface MasterChartPrintStyleOptions {
  theme: MasterChartPrintTheme;
  /** Optional hex color override (e.g. "#1D4ED8") automatically paper-graded for highlights & accent */
  accentColor?: string;
  highlightStyle: MasterChartHighlightStyle;
  fontScale: MasterChartFontScale;
  density: MasterChartRowDensity;
  marginPreset: MasterChartMarginPreset;
  showRowNum: boolean;
  showSynonyms: boolean;
  showAntonyms: boolean;
  showBangla: boolean;
  showInlineBadges: boolean;
  showLegend: boolean;
  zebraRows: boolean;
  practiceMode: MasterChartPracticeMode;
  customTitle?: string;
}

export const DEFAULT_PRINT_STYLE_OPTIONS: MasterChartPrintStyleOptions = {
  theme: "study_cards",
  accentColor: "",
  highlightStyle: "subtle",
  fontScale: "standard",
  density: "comfortable",
  marginPreset: "standard",
  showRowNum: false,
  showSynonyms: true,
  showAntonyms: true,
  showBangla: true,
  showInlineBadges: true,
  showLegend: true,
  zebraRows: true,
  practiceMode: "none",
  customTitle: "",
};

export function parsePrintThemeParam(
  themeParam: string | null,
  legacyColorMode: string | null
): MasterChartPrintTheme {
  const t = (themeParam || "").trim().toLowerCase();
  if (
    t === "study_cards" ||
    t === "notebook" ||
    t === "warm_book" ||
    t === "academic_navy" ||
    t === "soft_teal" ||
    t === "royal_plum" ||
    t === "soft_sage" ||
    t === "bw"
  ) {
    return t;
  }
  if ((legacyColorMode || "").trim().toLowerCase() === "bw") {
    return "bw";
  }
  return "study_cards";
}

export function parseCsvParam(raw: string | null, maxItems = 30): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part.trim();
    if (!clean) continue;
    const key = clean.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function parsePositiveIntParam(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(n) || n < 1) return undefined;
  return Math.min(n, 5000);
}

/**
 * Extracts canonical university code from an admission source tag, e.g.
 * "Opt: DU C 24-25 (Re-Exam)" -> "DU"
 * "IBA-JU 23-24" -> "IBA-JU"
 * "BUP FBS 20-21" -> "BUP"
 */
export function parseUniversityFromTag(tag: string): string | null {
  const cleaned = tag.replace(/^Opt:\s*/i, "").trim();
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  // Match longer hyphenated prefixes first so IBA-JU / IBA-DU don't collide with JU/DU
  const ordered: Array<[string, string]> = [
    ["IBA-JU", "IBA-JU"],
    ["IBA-DU", "IBA-DU"],
    ["HSTU", "HSTU"],
    ["SUST", "SUST"],
    ["BUP", "BUP"],
    ["GST", "GST"],
    ["JNU", "JnU"],
    ["COU", "CoU"],
    ["DU", "DU"],
    ["JU", "JU"],
    ["RU", "RU"],
    ["CU", "CU"],
    ["KU", "KU"],
  ];

  for (const [prefix, canonical] of ordered) {
    if (
      upper === prefix ||
      upper.startsWith(`${prefix} `) ||
      upper.startsWith(`${prefix}-`) ||
      upper.startsWith(`${prefix}(`)
    ) {
      return canonical;
    }
  }
  return null;
}

/**
 * Extracts session code (YY-YY) from an admission tag, e.g. "JU E 19-20 Set-C" -> "19-20"
 */
export function parseSessionFromTag(tag: string): string | null {
  const match = tag.match(/\b(\d{2}-\d{2})\b/);
  return match ? match[1] : null;
}

/**
 * Extracts { boardCode, yearShort } pairs from an HSC board label like
 * "JB 24, CB 19, DIN.B 19" -> [{ board: "JB", year: "24" }, { board: "CB", year: "19" }, { board: "DIN.B", year: "19" }]
 */
export function parseBoardPairsFromLabel(
  label: string
): Array<{ board: string; year: string | null }> {
  const pairs: Array<{ board: string; year: string | null }> = [];
  const regex = /\b(CTG\.B|DIN\.B|DB|RB|CB|JB|BB|SB|MB)\b(?:\s*['’]?(\d{2,4}))?/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(label)) !== null) {
    const board = m[1].toUpperCase();
    const rawYear = m[2] || null;
    const yearShort = rawYear ? rawYear.slice(-2) : null;
    pairs.push({ board, year: yearShort });
  }
  return pairs;
}

function collectAdmissionTags(entry: EnrichedMasterChartEntry): string[] {
  const set = new Set<string>();
  const add = (t: string) => {
    const clean = t.trim();
    if (clean) set.add(clean);
  };
  for (const b of entry.examBadges) add(b);
  for (const b of entry.headwordAdmissionBadges) add(b);
  for (const b of entry.synBadges) add(b);
  for (const b of entry.antBadges) add(b);
  for (const h of entry.synTermHighlights) {
    for (const b of h.badges) add(b);
  }
  for (const h of entry.antTermHighlights) {
    for (const b of h.badges) add(b);
  }
  return Array.from(set);
}

function collectBoardLabels(entry: EnrichedMasterChartEntry): string[] {
  const set = new Set<string>();
  for (const b of entry.boardBadges) if (b.label) set.add(b.label);
  for (const b of entry.boardSynBadges) if (b.label) set.add(b.label);
  for (const b of entry.boardAntBadges) if (b.label) set.add(b.label);
  return Array.from(set);
}

function matchesLetterRange(word: string, letterRange: string): boolean {
  const range = letterRange.trim().toUpperCase();
  if (!range) return true;
  const firstChar = word
    .trim()
    .replace(/^[^a-zA-Z]+/, "")
    .charAt(0)
    .toUpperCase();
  if (!firstChar) return false;
  if (/^[A-Z]-[A-Z]$/.test(range)) {
    const [start, end] = range.split("-");
    return firstChar >= start && firstChar <= end;
  }
  if (/^[A-Z]$/.test(range)) {
    return firstChar === range;
  }
  return true;
}

/**
 * Applies advanced print filters (Admission University, Session, HSC Board, Board Year,
 * Alphabet range, and 1-based Row Range) to a Master Chart entry array.
 */
export function applyMasterChartPrintFilters(
  entries: EnrichedMasterChartEntry[],
  filters: MasterChartPrintFilterOptions
): EnrichedMasterChartEntry[] {
  const uniSet = new Set((filters.universities || []).map((u) => u.trim().toUpperCase()).filter(Boolean));
  const sessionSet = new Set((filters.sessions || []).map((s) => s.trim()).filter(Boolean));
  const boardSet = new Set((filters.boards || []).map((b) => b.trim().toUpperCase()).filter(Boolean));
  const boardYearSet = new Set(
    (filters.boardYears || [])
      .map((y) => y.trim().slice(-2))
      .filter((y) => /^\d{2}$/.test(y))
  );
  const letterRange = (filters.letterRange || "").trim();

  const hasAdmFilter = uniSet.size > 0 || sessionSet.size > 0;
  const hasBoardFilter = boardSet.size > 0 || boardYearSet.size > 0;

  let filtered = entries.filter((entry) => {
    if (letterRange && !matchesLetterRange(entry.word, letterRange)) {
      return false;
    }

    let admOk = true;
    if (hasAdmFilter) {
      const tags = collectAdmissionTags(entry);
      admOk = tags.some((tag) => {
        const u = parseUniversityFromTag(tag);
        const s = parseSessionFromTag(tag);
        const uMatch = uniSet.size === 0 || (u !== null && uniSet.has(u.toUpperCase()));
        const sMatch = sessionSet.size === 0 || (s !== null && sessionSet.has(s));
        return uMatch && sMatch;
      });
    }

    let boardOk = true;
    if (hasBoardFilter) {
      const labels = collectBoardLabels(entry);
      boardOk = labels.some((label) => {
        const pairs = parseBoardPairsFromLabel(label);
        return pairs.some((p) => {
          const bMatch = boardSet.size === 0 || boardSet.has(p.board);
          const yMatch = boardYearSet.size === 0 || (p.year !== null && boardYearSet.has(p.year));
          return bMatch && yMatch;
        });
      });
    }

    // If user selected BOTH admission filters AND HSC board filters, include rows matching either
    // so they can combine e.g. "DU 24-25 + Dhaka Board 2025" into one study sheet!
    if (hasAdmFilter && hasBoardFilter) {
      return admOk || boardOk;
    }
    return admOk && boardOk;
  });

  const fromIdx =
    filters.fromRow && filters.fromRow > 1 ? filters.fromRow - 1 : 0;
  const toIdx =
    filters.toRow && filters.toRow >= 1 ? filters.toRow : filtered.length;

  if (fromIdx > 0 || toIdx < filtered.length) {
    filtered = filtered.slice(fromIdx, Math.max(fromIdx, toIdx));
  }

  return filtered;
}

export function buildActiveFilterSummary(
  basePartLabel: string,
  filters: MasterChartPrintFilterOptions
): string {
  const parts: string[] = [basePartLabel];
  if (filters.universities && filters.universities.length > 0) {
    parts.push(`Uni: ${filters.universities.join(", ")}`);
  }
  if (filters.sessions && filters.sessions.length > 0) {
    const sLabel =
      filters.sessions.length <= 3
        ? filters.sessions.join(", ")
        : `${filters.sessions[filters.sessions.length - 1]}–${filters.sessions[0]} (${filters.sessions.length})`;
    parts.push(`Session: ${sLabel}`);
  }
  if (filters.boards && filters.boards.length > 0) {
    parts.push(`Board: ${filters.boards.join(", ")}`);
  }
  if (filters.boardYears && filters.boardYears.length > 0) {
    parts.push(`Year: ${filters.boardYears.join(", ")}`);
  }
  if (filters.letterRange) {
    parts.push(`Letters: ${filters.letterRange}`);
  }
  if (filters.fromRow || filters.toRow) {
    parts.push(`Rows: ${filters.fromRow || 1}–${filters.toRow || "End"}`);
  }
  return parts.join(" · ");
}

export function estimateMasterChartPages(
  rowCount: number,
  orientation: "landscape" | "portrait",
  fontScale: MasterChartFontScale,
  density: MasterChartRowDensity
): number {
  if (rowCount <= 0) return 0;
  const basePerPage = orientation === "portrait" ? 18 : 12;
  const fontMult = fontScale === "compact" ? 1.25 : fontScale === "large" ? 0.78 : 1;
  const densityMult = density === "tight" ? 1.22 : density === "spacious" ? 0.78 : 1;
  const perPage = Math.max(5, Math.round(basePerPage * fontMult * densityMult));
  return Math.max(1, Math.ceil(rowCount / perPage));
}
