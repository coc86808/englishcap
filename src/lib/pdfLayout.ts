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
