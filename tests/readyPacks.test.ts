import { describe, expect, it } from "vitest";
import { attachPackPricing, buildReadyPacks, FALLBACK_HSC_WORDS } from "@/lib/readyPacks";
import { DEFAULT_PRICING_CONFIG } from "@/lib/pricing";

describe("buildReadyPacks", () => {
  it("falls back to curated HSC words when no board questions are imported yet", () => {
    const packs = buildReadyPacks([], []);
    expect(packs.length).toBeGreaterThanOrEqual(3);
    const starter = packs.find((p) => p.slug === "hsc-top-30-starter");
    expect(starter).toBeDefined();
    expect(starter!.cardCount).toBe(30);
    expect(starter!.words[0]).toBe(FALLBACK_HSC_WORDS[0]);
    expect(starter!.foldPages).toBe(8);
    expect(starter!.duplexSheets).toBe(4);
  });

  it("ranks words by frequency across boards and builds all 6 curated packs when full HSC corpus is present", () => {
    const letters = "abcdefghijklmnopqrstuvwxyz";
    const uniquePool = Array.from({ length: 220 }, (_, i) => {
      const a = letters[Math.floor(i / 26)];
      const b = letters[i % 26];
      return `vocab${a}${b}`;
    });
    const boardQuestions = [
      {
        boardCode: "DB",
        year: 2025,
        items: [
          { word: "Sincerity" },
          { word: "education" },
          ...uniquePool.slice(0, 48).map((w) => ({ word: w })),
        ],
      },
      {
        boardCode: "JB",
        year: 2025,
        items: [
          { word: "sincerity" },
          { word: "education" },
          ...uniquePool.slice(48, 108).map((w) => ({ word: w })),
        ],
      },
      {
        boardCode: "RB",
        year: 2024,
        items: [
          { word: "sincerity" },
          ...uniquePool.slice(108, 220).map((w) => ({ word: w })),
        ],
      },
    ];

    const lessons = [
      {
        boardWords: ["sincerity", "education", ...uniquePool.slice(0, 30)],
      },
    ];

    const packs = buildReadyPacks(boardQuestions, lessons);
    expect(packs.map((p) => p.slug)).toEqual([
      "hsc-top-30-starter",
      "hsc-repeated-50",
      "hsc-2025-boards-100",
      "hsc-textbook-linked-100",
      "hsc-all-board-master-200",
      "hsc-dhaka-board-pack",
    ]);

    const starter = packs.find((p) => p.slug === "hsc-top-30-starter")!;
    expect(starter.words[0]).toBe("sincerity");
    expect(starter.words[1]).toBe("education");
    expect(starter.cardCount).toBe(30);

    const y2025 = packs.find((p) => p.slug === "hsc-2025-boards-100")!;
    expect(y2025.cardCount).toBe(100);

    const textbook = packs.find((p) => p.slug === "hsc-textbook-linked-100")!;
    expect(textbook.cardCount).toBe(32);

    const master = packs.find((p) => p.slug === "hsc-all-board-master-200")!;
    expect(master.cardCount).toBe(200);

    const dhaka = packs.find((p) => p.slug === "hsc-dhaka-board-pack")!;
    expect(dhaka.cardCount).toBe(50);
  });
});

describe("attachPackPricing", () => {
  it("aligns pack prices cleanly with StoreSettings tier pricing", () => {
    const dummyPacks = [30, 50, 100, 200].map((count) => ({
      slug: `pack-${count}`,
      category: "BOARD_EXAM" as const,
      featured: true,
      badgeEn: "Test",
      badgeBn: "টেস্ট",
      titleEn: `Pack ${count}`,
      titleBn: `প্যাক ${count}`,
      subtitleEn: "Sub",
      subtitleBn: "সাব",
      sourceNoteEn: "Note",
      sourceNoteBn: "নোট",
      words: Array.from({ length: count }, (_, i) => `w${i}`),
      cardCount: count,
      sampleWords: ["w0"],
      foldPages: Math.ceil(count / 4),
      duplexSheets: Math.ceil(count / 8),
    }));

    const priced = attachPackPricing(dummyPacks, DEFAULT_PRICING_CONFIG);
    expect(priced.map((p) => p.priceBdt)).toEqual([120, 180, 320, 580]);
  });
});
