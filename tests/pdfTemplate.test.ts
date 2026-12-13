import { describe, expect, it } from "vitest";
import {
  buildFlashcardPdfHtml,
  paginateDuplexSheets,
  paginateFoldCards,
  PdfFlashcard,
} from "@/lib/pdfTemplate";

function makeCards(count: number): PdfFlashcard[] {
  return Array.from({ length: count }, (_, i) => ({
    word: `word${i + 1}`,
    phonetic: `/wɜːd${i + 1}/`,
    partOfSpeech: "noun",
    banglaMeaning: `যুক্তবর্ণ অর্থ ${i + 1} (স্বাধীনতা ও স্থিতিস্থাপকতা)`,
    synonyms: ["synA", "synB"],
    antonyms: ["antA"],
    exampleSentence: `This is example sentence number ${i + 1}.`,
  }));
}

describe("A4 PDF Pagination, Mirroring, and Bangla Unicode", () => {
  it("paginates Cut-and-Fold layout at 4 strips per A4 page", () => {
    expect(paginateFoldCards(makeCards(1)).length).toBe(1);
    expect(paginateFoldCards(makeCards(4)).length).toBe(1);
    expect(paginateFoldCards(makeCards(5)).length).toBe(2);
    expect(paginateFoldCards(makeCards(9)).length).toBe(3);
  });

  it("mirrors Duplex even pages horizontally for 1, 5, 8, and 9 cards while preserving empty slots", () => {
    // 1 card: Front [1, null, ...] -> Back [null, 1, null, null, ...]
    const s1 = paginateDuplexSheets(makeCards(1));
    expect(s1.length).toBe(1);
    expect(s1[0].frontSlots.map((s) => s?.index ?? null)).toEqual([
      1, null, null, null, null, null, null, null,
    ]);
    expect(s1[0].backSlots.map((s) => s?.index ?? null)).toEqual([
      null, 1, null, null, null, null, null, null,
    ]);

    // 5 cards: Front [1,2, 3,4, 5,null, null,null] -> Back [2,1, 4,3, null,5, null,null]
    const s5 = paginateDuplexSheets(makeCards(5));
    expect(s5.length).toBe(1);
    expect(s5[0].frontSlots.map((s) => s?.index ?? null)).toEqual([
      1, 2, 3, 4, 5, null, null, null,
    ]);
    expect(s5[0].backSlots.map((s) => s?.index ?? null)).toEqual([
      2, 1, 4, 3, null, 5, null, null,
    ]);

    // 8 cards: Full sheet
    const s8 = paginateDuplexSheets(makeCards(8));
    expect(s8.length).toBe(1);
    expect(s8[0].backSlots.map((s) => s?.index ?? null)).toEqual([2, 1, 4, 3, 6, 5, 8, 7]);

    // 9 cards: 2 sheets, second sheet has card #9 mirrored to right column of row 1
    const s9 = paginateDuplexSheets(makeCards(9));
    expect(s9.length).toBe(2);
    expect(s9[1].frontSlots.map((s) => s?.index ?? null)).toEqual([
      9, null, null, null, null, null, null, null,
    ]);
    expect(s9[1].backSlots.map((s) => s?.index ?? null)).toEqual([
      null, 9, null, null, null, null, null, null,
    ]);
  });

  it("preserves Bengali Unicode conjuncts (যুক্তবর্ণ) and includes Admin Packing Slip when requested", () => {
    const html = buildFlashcardPdfHtml({
      cards: makeCards(2),
      layout: "FOLD",
      deckTitle: "HSC Test Deck",
      packingSlip: {
        orderCode: "EC-2026-0001",
        customerName: "Tanvir Rahman",
        customerPhone: "01711000000",
        deliveryZone: "INSIDE_DHAKA",
        district: "Dhaka",
        address: "House 5, Road 2, Mirpur",
        paymentMethod: "BKASH",
        paymentVerified: true,
        totalBdt: 180,
        cardCount: 2,
        printLayout: "FOLD",
      },
    });

    expect(html).toContain("যুক্তবর্ণ অর্থ 1 (স্বাধীনতা ও স্থিতিস্থাপকতা)");
    expect(html).toContain("FOLD HERE / এখানে ভাঁজ করুন");
    expect(html).toContain("EC-2026-0001 · Tanvir Rahman");
    expect(html).toContain("Order Packing Slip");
    expect(html).toContain("Hind Siliguri");
    expect(html).toContain("unicode-range: U+0951-0952,U+0964-0965,U+0980-09FE");
    expect(html).not.toContain("/wɜːd1/");
    expect(html).not.toContain('class="pos-badge"');
    expect(html).not.toContain('class="ipa"');
  });
});
