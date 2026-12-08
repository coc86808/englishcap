import {
  AdmissionWordMatch,
  BoardWordMatch,
  normalizeBookWord,
} from "@/lib/bookLinkerPure";

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
  kind?: "primary" | "bridge";
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pushTerm(map: Map<string, string[]>, raw: string | undefined, badge: string): void {
  if (!raw) return;
  const clean = normalizeBookWord(raw);
  // Ignore multi-word phrases and super short function tokens
  if (!clean || clean.includes(" ") || clean.length < 3) return;
  const list = map.get(clean) || [];
  if (badge && !list.includes(badge)) {
    list.push(badge);
  }
  map.set(clean, list);
}

/**
 * Collects every normalized word that directly appears in or links through
 * any matching HSC Board Question or University Admission MCQ, along with
 * the exam badge(s) where it appears. Used to blue-highlight connected
 * Synonyms & Antonyms in the word header/drawer/modal.
 */
export function collectConnectedTermsForDrawer(
  drawerWord: string,
  boardMatches: BoardWordMatch[] = [],
  admSynAntMatches: AdmissionWordMatch[] = [],
  admSpellingMatches: AdmissionWordMatch[] = []
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const normMain = normalizeBookWord(drawerWord);

  for (const m of boardMatches) {
    const badge = m.boardLabel;
    pushTerm(map, m.targetWord, badge);
    if (m.answer) {
      for (const piece of m.answer.split(/[,;/]/)) {
        pushTerm(map, piece, badge);
      }
    }
  }

  for (const m of [...admSynAntMatches, ...admSpellingMatches]) {
    const badge = m.sourceTag;
    pushTerm(map, m.targetWord, badge);
    pushTerm(map, m.correctText, badge);
    if (m.viaWord) pushTerm(map, m.viaWord, badge);
    for (const opt of m.options) {
      pushTerm(map, opt.text, badge);
    }
  }

  // Keep normMain out so we don't highlight the headword itself redundantly if listed
  if (normMain) {
    map.delete(normMain);
  }

  return map;
}

/**
 * Builds an explicit, human-readable explanation of HOW a word (`drawerWord`)
 * is connected to a given Admission MCQ (`match`), plus the list of connected
 * words to highlight inside that card's question stem, options, and explanation.
 */
export function buildConnectionSummary(
  drawerWord: string,
  match: AdmissionWordMatch,
  lookupSynonyms: string[] = [],
  lookupAntonyms: string[] = []
): {
  summaryText: string;
  sharedLookupTerms: string[];
  cardHighlightTerms: string[];
} {
  const normDrawer = normalizeBookWord(drawerWord);
  const normTarget = normalizeBookWord(match.targetWord);
  const normCorrect = normalizeBookWord(match.correctText);
  const normVia = match.viaWord ? normalizeBookWord(match.viaWord) : "";

  const lookupPool = [...lookupSynonyms, ...lookupAntonyms]
    .map((w) => normalizeBookWord(w))
    .filter((w) => w.length >= 3 && !w.includes(" "));

  const optionSet = new Set(
    match.options
      .map((o) => normalizeBookWord(o.text))
      .filter((w) => w.length >= 3 && !w.includes(" "))
  );
  if (normTarget) optionSet.add(normTarget);
  if (normCorrect) optionSet.add(normCorrect);
  if (normVia) optionSet.add(normVia);

  const sharedSet = new Set<string>();
  for (const cand of lookupPool) {
    if (optionSet.has(cand) && cand !== normDrawer) {
      sharedSet.add(cand);
    }
  }
  const sharedLookupTerms = Array.from(sharedSet);

  let summaryText = "";
  if (match.matchRole === "HEADWORD") {
    summaryText = `'${drawerWord}' was directly asked as the main exam word in ${match.sourceTag}.`;
  } else if (match.matchRole === "ANSWER") {
    summaryText = `'${drawerWord}' is the direct correct answer for '${match.targetWord || "this MCQ"}' in ${match.sourceTag}.`;
  } else if (match.matchRole === "SYNONYM") {
    summaryText = `'${drawerWord}' is a synonym of the exam word '${match.targetWord}' (${match.sourceTag}).`;
  } else if (match.matchRole === "ANTONYM") {
    summaryText = `'${drawerWord}' is an antonym of the exam word '${match.targetWord}' (${match.sourceTag}).`;
  } else if (match.matchRole === "RELATED") {
    summaryText = `'${drawerWord}' connects via '${match.viaWord || match.targetWord}' to '${match.targetWord}' asked in ${match.sourceTag}.`;
  } else {
    summaryText = `'${drawerWord}' appears directly in this Admission Spelling question (${match.sourceTag}).`;
  }

  if (sharedLookupTerms.length > 0 && match.matchRole !== "HEADWORD") {
    summaryText += ` Shared option/synonym link: ${sharedLookupTerms.map((w) => `'${w}'`).join(", ")}.`;
  }

  const termSet = new Set<string>();
  for (const w of [
    normDrawer,
    normTarget,
    normVia,
    normCorrect,
    ...sharedLookupTerms,
  ]) {
    if (w && w.length >= 3 && !w.includes(" ")) {
      termSet.add(w);
    }
  }

  return {
    summaryText,
    sharedLookupTerms,
    cardHighlightTerms: Array.from(termSet),
  };
}

/**
 * Splits `text` safely into HighlightSegment[] on whole-word case-insensitive
 * boundaries (longest match first), marking primaryWord as "primary" and all
 * other connected terms as "bridge".
 */
export function splitHighlightedText(
  text: string,
  terms: string[],
  primaryWord?: string
): HighlightSegment[] {
  if (!text) return [];
  const cleanTerms = Array.from(
    new Set(
      terms
        .map((t) => normalizeBookWord(t))
        .filter((t) => t.length >= 3)
    )
  ).sort((a, b) => b.length - a.length);

  if (cleanTerms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const normPrimary = primaryWord ? normalizeBookWord(primaryWord) : "";
  const pattern = new RegExp(`\\b(${cleanTerms.map(escapeRegExp).join("|")})\\b`, "gi");
  const segments: HighlightSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ text: text.slice(lastIdx, match.index), highlighted: false });
    }
    const matchedRaw = match[0];
    const matchedNorm = normalizeBookWord(matchedRaw);
    segments.push({
      text: matchedRaw,
      highlighted: true,
      kind: normPrimary && matchedNorm === normPrimary ? "primary" : "bridge",
    });
    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < text.length) {
    segments.push({ text: text.slice(lastIdx), highlighted: false });
  }

  return segments;
}

/**
 * Extracts a lookup hint word/phrase from an Appropriate Preposition MCQ so
 * clicking "Open Full Master Chart →" jumps straight to its matching row.
 */
export function extractPrepositionChartHint(
  questionText: string,
  explanation: string
): string {
  // 1. Check quoted two-word collocations in explanation like 'averse to' or 'acquitted of'
  const explQuoted = explanation.match(
    /['"‘“]([A-Za-z]+(?:\s+oneself)?\s+(?:with|of|to|towards|for|on|upon|at|in|from|after|against|into))['"’”]/i
  );
  if (explQuoted && explQuoted[1]) {
    return explQuoted[1].trim().toLowerCase();
  }

  // 2. Check word immediately before blank ____ or ___
  const beforeBlank = questionText.match(/\b([A-Za-z]{3,})\s+_{2,}/);
  if (beforeBlank && beforeBlank[1]) {
    return beforeBlank[1].trim().toLowerCase();
  }

  // 3. Fallback: first capitalized/quoted verb/adjective in explanation
  const anyQuoted = explanation.match(/['"‘“]([A-Za-z]{4,})['"’”]/);
  if (anyQuoted && anyQuoted[1]) {
    return anyQuoted[1].trim().toLowerCase();
  }

  return "";
}
