export type PrintLayout = "FOLD" | "DUPLEX";

export interface PdfFlashcard {
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  englishMeaning?: string;
  banglaMeaning?: string;
  synonyms?: string[];
  antonyms?: string[];
  exampleSentence?: string;
}

export interface DuplexSheetPair {
  sheetNumber: number;
  frontSlots: Array<{ card: PdfFlashcard; index: number } | null>;
  backSlots: Array<{ card: PdfFlashcard; index: number } | null>;
}

export function paginateFoldCards(
  cards: PdfFlashcard[]
): Array<Array<{ card: PdfFlashcard; index: number }>> {
  const pages: Array<Array<{ card: PdfFlashcard; index: number }>> = [];
  for (let i = 0; i < cards.length; i += 4) {
    const chunk = cards.slice(i, i + 4).map((card, offset) => ({
      card,
      index: i + offset + 1,
    }));
    pages.push(chunk);
  }
  return pages;
}

export function paginateDuplexSheets(cards: PdfFlashcard[]): DuplexSheetPair[] {
  const sheets: DuplexSheetPair[] = [];
  for (let i = 0; i < cards.length; i += 8) {
    const frontSlots: Array<{ card: PdfFlashcard; index: number } | null> = [];
    for (let slot = 0; slot < 8; slot++) {
      const cardIdx = i + slot;
      if (cardIdx < cards.length) {
        frontSlots.push({ card: cards[cardIdx], index: cardIdx + 1 });
      } else {
        frontSlots.push(null);
      }
    }

    const backSlots: Array<{ card: PdfFlashcard; index: number } | null> = [];
    for (let row = 0; row < 4; row++) {
      const left = frontSlots[row * 2];
      const right = frontSlots[row * 2 + 1];
      backSlots.push(right, left);
    }

    sheets.push({
      sheetNumber: sheets.length + 1,
      frontSlots,
      backSlots,
    });
  }
  return sheets;
}

export type MasterChartPrintScope = "SYN_ANT" | "SPELLING" | "PREPOSITION" | "ALL";
export type MasterChartPrintOrientation = "landscape" | "portrait";
export type MasterChartPrintColorMode = "color" | "bw";

export function buildMasterChartFilename(
  scope: MasterChartPrintScope,
  part: string,
  orientation: MasterChartPrintOrientation
): string {
  if (scope === "ALL") {
    return "englishcap-master-charts-complete.pdf";
  }
  const partSlug =
    (part || "ALL")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "all";

  if (scope === "SYN_ANT") {
    return `englishcap-master-chart-syn-ant-${partSlug}.pdf`;
  }
  if (scope === "SPELLING") {
    return `englishcap-master-chart-spelling-${partSlug}.pdf`;
  }
  if (partSlug !== "all") {
    return `englishcap-master-chart-preposition-${partSlug}-${orientation}.pdf`;
  }
  return "englishcap-master-chart-prepositions.pdf";
}

