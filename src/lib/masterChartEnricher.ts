import {
  BoardQuestionRecord,
  normalizeBookWord,
} from "@/lib/bookLinkerPure";

export type MasterChartType = "SYN_ANT" | "SPELLING" | "PREPOSITION";
export type MasterChartPart = "A" | "B" | "BOARD";

export interface RawMasterChartRow {
  id: string;
  chartType: string;
  part: string;
  rowNumber: number;
  word: string;
  normalizedKey: string;
  synonymsText: string;
  antonymsText: string;
  tipOrUsage: string;
  banglaMeaning: string;
  synBadges: string[];
  antBadges: string[];
  examBadges: string[];
  orderIndex: number;
}

export interface AdmissionSynAntSource {
  id: string;
  sourceTag: string;
  questionText: string;
  correctText: string;
  targetWord: string;
}

export interface WordCacheLight {
  word: string;
  banglaMeaning: string;
  synonyms: string[];
  antonyms: string[];
}

export interface ChartTermHighlight {
  term: string;
  kind: "direct" | "also_adm";
  badges: string[];
  questionId?: string;
}

export interface ChartBoardBadge {
  label: string;
  fullLabel: string;
  questionId: string;
  letter: string;
  word: string;
  askType: "SYNONYM" | "ANTONYM";
  answer?: string;
}

export interface EnrichedMasterChartEntry {
  id: string;
  chartType: MasterChartType;
  part: MasterChartPart;
  rowNumber: number;
  word: string;
  normalizedKey: string;
  synonymsText: string;
  antonymsText: string;
  tipOrUsage: string;
  banglaMeaning: string;
  synBadges: string[];
  antBadges: string[];
  examBadges: string[];
  headwordCameAtAdmission: boolean;
  headwordAdmissionBadges: string[];
  headwordAdmissionQuestionId?: string;
  synTermHighlights: ChartTermHighlight[];
  antTermHighlights: ChartTermHighlight[];
  boardSynBadges: ChartBoardBadge[];
  boardAntBadges: ChartBoardBadge[];
  boardBadges: ChartBoardBadge[];
  orderIndex: number;
}

/**
 * Curated HSC-standard fallbacks used ONLY when WordCache has an empty
 * synonyms or antonyms list for a word asked in an HSC Board Question.
 */
const HSC_BOARD_FALLBACK_LEXICON: Record<
  string,
  { synonyms?: string[]; antonyms?: string[] }
> = {
  beasts: { synonyms: ["Animals", "Creatures", "Brutes"], antonyms: ["Humans", "Mortals"] },
  because: { synonyms: ["Since", "As", "For"], antonyms: [] },
  considered: { antonyms: ["Ignored", "Neglected", "Disregarded"] },
  develop: { antonyms: ["Decline", "Deteriorate", "Decay"] },
  disease: { synonyms: ["Illness", "Malady", "Ailment"], antonyms: ["Health", "Wellness", "Fitness"] },
  easily: { antonyms: ["Hardly", "Difficultly", "Barely"] },
  education: { antonyms: ["Ignorance", "Illiteracy"] },
  entertainment: { antonyms: ["Boredom", "Tedium", "Monotony"] },
  entire: { antonyms: ["Partial", "Incomplete", "Fragmentary"] },
  etiquette: { synonyms: ["Manners", "Decorum", "Politeness"], antonyms: ["Rudeness", "Impoliteness"] },
  forgive: { synonyms: ["Pardon", "Excuse", "Absolve"], antonyms: ["Punish", "Blame", "Condemn"] },
  forgiveness: { antonyms: ["Revenge", "Vengeance", "Resentment"] },
  graves: { synonyms: ["Tombs", "Sepulchres", "Burial places"], antonyms: [] },
  guide: { antonyms: ["Mislead", "Misguide", "Follow"] },
  help: { antonyms: ["Hinder", "Obstruct", "Harm"] },
  instruct: { antonyms: ["Mislead", "Confuse", "Learn"] },
  knowledge: { antonyms: ["Ignorance", "Illiteracy", "Unawareness"] },
  laborious: { antonyms: ["Easy", "Effortless", "Simple"] },
  lazy: { antonyms: ["Active", "Diligent", "Industrious"] },
  leisure: { antonyms: ["Work", "Toil", "Labour"] },
  main: { antonyms: ["Minor", "Secondary", "Subordinate"] },
  materialise: { synonyms: ["Realize", "Actualize", "Happen"], antonyms: ["Vanish", "Fail", "Disappear"] },
  monetized: { synonyms: ["Commercialized", "Converted to money"], antonyms: ["Demonetized", "Unpaid", "Free"] },
  nearly: { antonyms: ["Far", "Distantly", "Remotely"] },
  never: { synonyms: ["Not ever", "At no time"], antonyms: ["Always", "Ever", "Constantly"] },
  nightmare: { antonyms: ["Dream", "Delight", "Pleasure"] },
  provides: { synonyms: ["Supplies", "Gives", "Offers"], antonyms: ["Withholds", "Deprives", "Takes"] },
  revealed: { antonyms: ["Concealed", "Hidden", "Covered"] },
  rules: { synonyms: ["Regulations", "Laws", "Guidelines"], antonyms: ["Lawlessness", "Anarchy"] },
  "self-centred": { antonyms: ["Selfless", "Altruistic", "Generous"] },
  sometimes: { antonyms: ["Always", "Never", "Constantly"] },
  spend: { antonyms: ["Save", "Hoard", "Conserve"] },
  struggle: { antonyms: ["Surrender", "Yield", "Peace"] },
  stylishly: { synonyms: ["Elegantly", "Fashionably", "Smartly"], antonyms: ["Plainly", "Shabbily", "Awkwardly"] },
  sufferings: { synonyms: ["Hardships", "Miseries", "Agony"], antonyms: ["Comfort", "Happiness", "Relief"] },
  teenager: { antonyms: ["Adult", "Elder", "Grown-up"] },
  unrecognized: { antonyms: ["Recognized", "Known", "Acknowledged"] },
  vast: { antonyms: ["Tiny", "Small", "Narrow"] },
  worries: { antonyms: ["Peace", "Calm", "Assurance"] },
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeChartPhrase(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9'\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitChartTerms(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatShortBoardLabel(boardLabel: string): string {
  const cleaned = boardLabel.replace(/^Q\d+\s*[·•\-:]\s*/i, "").trim();
  return cleaned || boardLabel.trim();
}

function toDisplayCase(word: string): string {
  const trimmed = word.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function cleanWordCacheTerms(terms: string[], headwordNorm: string, maxItems = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of terms) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) continue;
    const norm = normalizeChartPhrase(trimmed);
    if (!norm || norm === headwordNorm || seen.has(norm)) continue;
    // Skip overly long dictionary phrases so table cells stay crisp and readable
    if (trimmed.length > 26 || trimmed.split(/\s+/).length > 3) continue;
    seen.add(norm);
    out.push(toDisplayCase(trimmed));
    if (out.length >= maxItems) break;
  }
  return out;
}

function inferQuestionSide(
  q: AdmissionSynAntSource,
  synBadges: string[],
  antBadges: string[]
): "syn" | "ant" | "any" {
  const inSyn = synBadges.includes(q.sourceTag);
  const inAnt = antBadges.includes(q.sourceTag);
  if (inSyn && !inAnt) return "syn";
  if (inAnt && !inSyn) return "ant";
  const qt = q.questionText.toLowerCase();
  if (/\b(antonym|opposite|not to be)\b/.test(qt)) return "ant";
  if (/\b(synonym|closest in meaning|similar in meaning|means|replaces)\b/.test(qt)) {
    return "syn";
  }
  return "any";
}

function phraseMatchesAnswer(term: string, correctText: string): boolean {
  const normTerm = normalizeChartPhrase(term);
  const normAns = normalizeChartPhrase(correctText);
  if (!normTerm || !normAns) return false;
  if (normTerm === normAns) return true;
  if (normTerm.length >= 3 && normAns.length >= 3) {
    const termInAns = new RegExp(`\\b${escapeRegExp(normTerm)}\\b`, "i").test(normAns);
    if (termInAns) return true;
    const ansInTerm = new RegExp(`\\b${escapeRegExp(normAns)}\\b`, "i").test(normTerm);
    if (ansInTerm) return true;
  }
  return false;
}

function buildAdmissionIndexes(questions: AdmissionSynAntSource[]) {
  const byExactTarget = new Map<string, AdmissionSynAntSource[]>();
  const byTargetWordToken = new Map<string, AdmissionSynAntSource[]>();
  const bySourceTag = new Map<string, AdmissionSynAntSource[]>();
  const globalAsked = new Map<string, { badges: string[]; questionId: string }>();

  const pushGlobal = (rawTerm: string, sourceTag: string, questionId: string) => {
    const norm = normalizeChartPhrase(rawTerm);
    // Keep clean single words or short 2-word phrases (>=3 chars)
    if (!norm || norm.length < 3 || norm.split(" ").length > 2) return;
    const existing = globalAsked.get(norm);
    if (existing) {
      if (sourceTag && !existing.badges.includes(sourceTag)) {
        existing.badges.push(sourceTag);
      }
    } else {
      globalAsked.set(norm, {
        badges: sourceTag ? [sourceTag] : [],
        questionId,
      });
    }
  };

  for (const q of questions) {
    const targetPhrase = normalizeChartPhrase(q.targetWord);
    const targetSingle = normalizeBookWord(q.targetWord);

    if (targetPhrase) {
      const list = byExactTarget.get(targetPhrase) || [];
      list.push(q);
      byExactTarget.set(targetPhrase, list);
    }
    if (targetSingle && targetSingle !== targetPhrase) {
      const list = byExactTarget.get(targetSingle) || [];
      list.push(q);
      byExactTarget.set(targetSingle, list);
    }

    // Index individual words inside multi-word targetWord like "aspire for" or "pivotal question"
    if (targetPhrase.includes(" ")) {
      for (const tok of targetPhrase.split(" ")) {
        const cleanTok = normalizeBookWord(tok);
        if (cleanTok.length < 4) continue;
        const list = byTargetWordToken.get(cleanTok) || [];
        list.push(q);
        byTargetWordToken.set(cleanTok, list);
      }
    }

    if (q.sourceTag) {
      const list = bySourceTag.get(q.sourceTag.trim().toLowerCase()) || [];
      list.push(q);
      bySourceTag.set(q.sourceTag.trim().toLowerCase(), list);
    }

    pushGlobal(q.targetWord, q.sourceTag, q.id);
    pushGlobal(q.correctText, q.sourceTag, q.id);
  }

  return { byExactTarget, byTargetWordToken, bySourceTag, globalAsked };
}

function buildBoardBadgesByWord(boardQuestions: BoardQuestionRecord[]): Map<
  string,
  {
    displayWord: string;
    synBadges: ChartBoardBadge[];
    antBadges: ChartBoardBadge[];
    allBadges: ChartBoardBadge[];
  }
> {
  const map = new Map<
    string,
    {
      displayWord: string;
      synBadges: ChartBoardBadge[];
      antBadges: ChartBoardBadge[];
      allBadges: ChartBoardBadge[];
    }
  >();

  for (const bq of boardQuestions) {
    const shortLabel = formatShortBoardLabel(bq.boardLabel);
    for (const item of bq.items) {
      const key = normalizeBookWord(item.word);
      if (!key) continue;

      let bucket = map.get(key);
      if (!bucket) {
        bucket = {
          displayWord: toDisplayCase(item.word),
          synBadges: [],
          antBadges: [],
          allBadges: [],
        };
        map.set(key, bucket);
      }

      const badge: ChartBoardBadge = {
        label: shortLabel,
        fullLabel: bq.boardLabel,
        questionId: bq.id,
        letter: item.letter,
        word: item.word,
        askType: item.askType,
        answer: item.answer,
      };

      const targetSideList =
        item.askType === "ANTONYM" ? bucket.antBadges : bucket.synBadges;
      const dupInSide = targetSideList.some(
        (b) => b.fullLabel === badge.fullLabel && b.askType === badge.askType
      );
      if (!dupInSide) {
        targetSideList.push(badge);
      }

      const dupInAll = bucket.allBadges.some(
        (b) => b.fullLabel === badge.fullLabel && b.askType === badge.askType
      );
      if (!dupInAll) {
        bucket.allBadges.push(badge);
      }
    }
  }

  return map;
}

/**
 * Enriches SYN_ANT MasterChartEntry rows with:
 * 1. Exact Admission highlight metadata on headwords, synonyms, and antonyms.
 * 2. HSC Board Question badges merged onto overlapping Part A/B rows.
 * 3. Dedicated HSC Board rows (`part: "BOARD"`) for all HSC Board words not yet in Part A/B.
 */
export function buildEnrichedSynAntChart(
  rawEntries: RawMasterChartRow[],
  admissionQuestions: AdmissionSynAntSource[],
  boardQuestions: BoardQuestionRecord[],
  wordCacheMap: Map<string, WordCacheLight>
): {
  entries: EnrichedMasterChartEntry[];
  counts: {
    SYN_ANT_A: number;
    SYN_ANT_B: number;
    SYN_ANT_BOARD: number;
    SYN_ANT_BOARD_ONLY: number;
    SYN_ANT_TOTAL: number;
  };
} {
  const admIndex = buildAdmissionIndexes(admissionQuestions);
  const boardByWord = buildBoardBadgesByWord(boardQuestions);
  const existingKeys = new Set<string>();

  const enrichRow = (
    row: RawMasterChartRow,
    partOverride?: MasterChartPart
  ): EnrichedMasterChartEntry => {
    const key = row.normalizedKey || normalizeBookWord(row.word);
    const part = (partOverride || row.part || "A") as MasterChartPart;

    // 1. Collect direct Admission questions for this headword
    const directSet = new Map<string, AdmissionSynAntSource>();
    for (const q of admIndex.byExactTarget.get(key) || []) {
      directSet.set(q.id, q);
    }
    const examTagSet = new Set(row.examBadges.map((b) => b.trim().toLowerCase()));
    for (const q of admIndex.byTargetWordToken.get(key) || []) {
      if (examTagSet.has(q.sourceTag.trim().toLowerCase())) {
        directSet.set(q.id, q);
      }
    }
    const directQuestions = Array.from(directSet.values());

    // Resolve primary AdmissionQuestion ID for direct jump (including Part B "Opt: ..." badges)
    let headwordAdmissionQuestionId: string | undefined = directQuestions[0]?.id;
    if (!headwordAdmissionQuestionId && row.examBadges.length > 0) {
      const rawTag = row.examBadges[0].replace(/^Opt:\s*/i, "").trim().toLowerCase();
      const byTag = admIndex.bySourceTag.get(rawTag);
      if (byTag && byTag.length > 0) {
        headwordAdmissionQuestionId = byTag[0].id;
      }
    }
    const globalHead = admIndex.globalAsked.get(key);
    if (!headwordAdmissionQuestionId && globalHead) {
      headwordAdmissionQuestionId = globalHead.questionId;
    }

    const headwordAdmissionBadges = Array.from(
      new Set([
        ...row.examBadges.filter((b) => !/^Opt:/i.test(b)),
        ...directQuestions.map((q) => q.sourceTag),
        ...(part === "BOARD" && globalHead ? globalHead.badges : []),
      ])
    );

    const headwordCameAtAdmission =
      part === "A" ||
      directQuestions.length > 0 ||
      (part === "BOARD" && Boolean(globalHead));

    // 2. Highlight individual Synonym and Antonym terms that came at Admission
    const computeHighlights = (
      rawText: string,
      side: "syn" | "ant"
    ): ChartTermHighlight[] => {
      const terms = splitChartTerms(rawText);
      const highlights: ChartTermHighlight[] = [];

      for (const term of terms) {
        const directMatchedBadges: string[] = [];
        let directQId: string | undefined;

        for (const dq of directQuestions) {
          const qSide = inferQuestionSide(dq, row.synBadges, row.antBadges);
          if (qSide !== "any" && qSide !== side) continue;
          if (phraseMatchesAnswer(term, dq.correctText)) {
            if (!directMatchedBadges.includes(dq.sourceTag)) {
              directMatchedBadges.push(dq.sourceTag);
            }
            if (!directQId) directQId = dq.id;
          }
        }

        if (directMatchedBadges.length > 0) {
          highlights.push({
            term,
            kind: "direct",
            badges: directMatchedBadges,
            questionId: directQId,
          });
          continue;
        }

        const normTerm = normalizeChartPhrase(term);
        if (normTerm && normTerm !== key) {
          const alsoMatch = admIndex.globalAsked.get(normTerm);
          if (alsoMatch && alsoMatch.badges.length > 0) {
            highlights.push({
              term,
              kind: "also_adm",
              badges: alsoMatch.badges.slice(0, 3),
              questionId: alsoMatch.questionId,
            });
          }
        }
      }

      return highlights;
    };

    const synTermHighlights = computeHighlights(row.synonymsText, "syn");
    const antTermHighlights = computeHighlights(row.antonymsText, "ant");

    // 3. Attach HSC Board Question badges if this word appeared in HSC Board exams
    const boardInfo = boardByWord.get(key);
    const boardSynBadges = boardInfo ? boardInfo.synBadges : [];
    const boardAntBadges = boardInfo ? boardInfo.antBadges : [];
    const boardBadges = boardInfo ? boardInfo.allBadges : [];

    return {
      id: row.id,
      chartType: "SYN_ANT",
      part,
      rowNumber: row.rowNumber,
      word: row.word,
      normalizedKey: key,
      synonymsText: row.synonymsText,
      antonymsText: row.antonymsText,
      tipOrUsage: row.tipOrUsage,
      banglaMeaning: row.banglaMeaning,
      synBadges: row.synBadges,
      antBadges: row.antBadges,
      examBadges: row.examBadges,
      headwordCameAtAdmission,
      headwordAdmissionBadges,
      headwordAdmissionQuestionId,
      synTermHighlights,
      antTermHighlights,
      boardSynBadges,
      boardAntBadges,
      boardBadges,
      orderIndex: row.orderIndex,
    };
  };

  const enrichedEntries: EnrichedMasterChartEntry[] = [];
  let countA = 0;
  let countB = 0;

  for (const row of rawEntries) {
    const key = row.normalizedKey || normalizeBookWord(row.word);
    existingKeys.add(key);
    const enriched = enrichRow(row);
    if (enriched.part === "A") countA += 1;
    else if (enriched.part === "B") countB += 1;
    enrichedEntries.push(enriched);
  }

  // Build dedicated HSC Board rows for every board word not already in Part A/B
  const missingBoardKeys = Array.from(boardByWord.keys())
    .filter((k) => !existingKeys.has(k))
    .sort((a, b) => a.localeCompare(b));

  const maxOrderIndex = enrichedEntries.reduce(
    (max, e) => (e.orderIndex > max ? e.orderIndex : max),
    0
  );

  missingBoardKeys.forEach((key, idx) => {
    const info = boardByWord.get(key)!;
    const cached = wordCacheMap.get(key);
    const fallback = HSC_BOARD_FALLBACK_LEXICON[key];

    const rawSyns =
      cached && cached.synonyms.length > 0
        ? cached.synonyms
        : fallback?.synonyms || [];
    const rawAnts =
      cached && cached.antonyms.length > 0
        ? cached.antonyms
        : fallback?.antonyms || [];

    const synonymsList = cleanWordCacheTerms(rawSyns, key, 4);
    const antonymsList = cleanWordCacheTerms(rawAnts, key, 4);

    // If a board question included an explicit answer, ensure it appears first
    for (const b of info.synBadges) {
      if (b.answer) {
        const ans = toDisplayCase(b.answer);
        if (!synonymsList.some((s) => s.toLowerCase() === ans.toLowerCase())) {
          synonymsList.unshift(ans);
        }
      }
    }
    for (const b of info.antBadges) {
      if (b.answer) {
        const ans = toDisplayCase(b.answer);
        if (!antonymsList.some((a) => a.toLowerCase() === ans.toLowerCase())) {
          antonymsList.unshift(ans);
        }
      }
    }

    const syntheticRow: RawMasterChartRow = {
      id: `hsc-board-${key}`,
      chartType: "SYN_ANT",
      part: "BOARD",
      rowNumber: idx + 1,
      word: info.displayWord,
      normalizedKey: key,
      synonymsText: synonymsList.join(", "),
      antonymsText: antonymsList.join(", "),
      tipOrUsage: "",
      banglaMeaning: cached?.banglaMeaning || "",
      synBadges: [],
      antBadges: [],
      examBadges: [],
      orderIndex: maxOrderIndex + idx + 1,
    };

    enrichedEntries.push(enrichRow(syntheticRow, "BOARD"));
  });

  const boardTotal = enrichedEntries.filter((e) => e.boardBadges.length > 0).length;

  return {
    entries: enrichedEntries,
    counts: {
      SYN_ANT_A: countA,
      SYN_ANT_B: countB,
      SYN_ANT_BOARD: boardTotal,
      SYN_ANT_BOARD_ONLY: missingBoardKeys.length,
      SYN_ANT_TOTAL: enrichedEntries.length,
    },
  };
}

export function filterMasterChartEntries(
  entries: EnrichedMasterChartEntry[],
  partParam: string,
  qText: string
): EnrichedMasterChartEntry[] {
  const part = partParam.toUpperCase();
  const q = qText.trim().toLowerCase();

  return entries.filter((e) => {
    if (part === "A" && e.part !== "A") return false;
    if (part === "B" && e.part !== "B") return false;
    if (part === "BOARD" && e.part !== "BOARD" && e.boardBadges.length === 0) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      e.word,
      e.synonymsText,
      e.antonymsText,
      e.tipOrUsage,
      e.banglaMeaning,
      ...e.examBadges,
      ...e.synBadges,
      ...e.antBadges,
      ...e.headwordAdmissionBadges,
      ...e.boardBadges.map((b) => `${b.label} ${b.fullLabel}`),
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

export function findMasterChartHighlightId(
  entries: EnrichedMasterChartEntry[],
  highlightRaw: string
): string | null {
  const cleaned = highlightRaw.trim().toLowerCase();
  if (!cleaned) return null;

  const norm = normalizeBookWord(cleaned);
  const exactMatch =
    entries.find((e) => e.normalizedKey === cleaned) ||
    entries.find((e) => e.normalizedKey === norm) ||
    entries.find((e) => e.normalizedKey.startsWith(`${norm} `));

  if (exactMatch) return exactMatch.id;

  if (norm.length >= 3) {
    const wordRe = new RegExp(`\\b${escapeRegExp(norm)}\\b`, "i");
    const synAntMatch = entries.find(
      (e) => wordRe.test(e.synonymsText) || wordRe.test(e.antonymsText)
    );
    if (synAntMatch) return synAntMatch.id;
  }

  return null;
}
