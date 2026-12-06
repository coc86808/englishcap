import { calculateOrderPrice, PricingConfig } from "@/lib/pricing";
import { normalizeBookWord } from "@/lib/bookLinkerPure";

export type PackCategory = "ALL" | "BOARD_EXAM" | "TEXTBOOK" | "QUICK";

export interface ReadyPackDefinition {
  slug: string;
  category: Exclude<PackCategory, "ALL">;
  featured: boolean;
  badgeEn: string;
  badgeBn: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  sourceNoteEn: string;
  sourceNoteBn: string;
  words: string[];
  cardCount: number;
  sampleWords: string[];
  foldPages: number;
  duplexSheets: number;
}

export interface ReadyPackWithPricing extends ReadyPackDefinition {
  priceBdt: number;
  tierLabelEn: string;
  tierLabelBn: string;
  deliveryInsideDhakaBdt: number;
  deliveryOutsideDhakaBdt: number;
}

export interface BoardQuestionPackInput {
  boardCode: string;
  year: number;
  items: Array<{ word: string }>;
}

export interface LessonPackInput {
  boardWords: string[];
}

export const FALLBACK_HSC_WORDS: string[] = [
  "education",
  "knowledge",
  "success",
  "sincerity",
  "overcome",
  "important",
  "value",
  "respect",
  "modern",
  "talent",
  "illiterate",
  "victory",
  "sacrifice",
  "dream",
  "confidence",
  "diligent",
  "optimistic",
  "responsibility",
  "patriotism",
  "liberty",
  "courage",
  "tolerance",
  "compassion",
  "curiosity",
  "innovation",
  "prosperity",
  "integrity",
  "perseverance",
  "harmony",
  "ambition",
  "benevolent",
  "candid",
  "pragmatic",
  "resilient",
  "eloquent",
  "empathy",
  "devotion",
  "humility",
  "progress",
  "welfare",
  "significant",
  "poverty",
  "inspiration",
  "determination",
  "enlightened",
  "generous",
  "honesty",
  "wisdom",
  "equality",
  "justice",
];

function createPackDef(
  params: Omit<ReadyPackDefinition, "cardCount" | "sampleWords" | "foldPages" | "duplexSheets">
): ReadyPackDefinition {
  const words = params.words;
  const cardCount = words.length;
  return {
    ...params,
    cardCount,
    sampleWords: words.slice(0, 6),
    foldPages: Math.ceil(cardCount / 4),
    duplexSheets: Math.ceil(cardCount / 8),
  };
}

export function buildReadyPacks(
  boardQuestions: BoardQuestionPackInput[],
  lessons: LessonPackInput[]
): ReadyPackDefinition[] {
  const freq = new Map<string, number>();
  const firstIndex = new Map<string, number>();
  const firstOrder: string[] = [];

  for (const q of boardQuestions) {
    for (const item of q.items) {
      const w = normalizeBookWord(item.word);
      if (!w) continue;
      if (!freq.has(w)) {
        firstIndex.set(w, firstOrder.length);
        firstOrder.push(w);
        freq.set(w, 1);
      } else {
        freq.set(w, (freq.get(w) || 0) + 1);
      }
    }
  }

  const rankedAll =
    firstOrder.length > 0
      ? [...firstOrder].sort((a, b) => {
          const df = (freq.get(b) || 0) - (freq.get(a) || 0);
          if (df !== 0) return df;
          return (firstIndex.get(a) || 0) - (firstIndex.get(b) || 0);
        })
      : [...FALLBACK_HSC_WORDS];

  const repeatedFreqOnly = rankedAll.filter((w) => (freq.get(w) || 0) >= 2);
  const repeatedWords: string[] = [...repeatedFreqOnly];
  if (repeatedWords.length < 50) {
    const used = new Set(repeatedWords);
    for (const w of rankedAll) {
      if (repeatedWords.length >= 50) break;
      if (!used.has(w)) {
        used.add(w);
        repeatedWords.push(w);
      }
    }
  }

  const collectUniqueByFilter = (predicate: (q: BoardQuestionPackInput) => boolean): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const q of boardQuestions) {
      if (!predicate(q)) continue;
      for (const item of q.items) {
        const w = normalizeBookWord(item.word);
        if (w && !seen.has(w)) {
          seen.add(w);
          out.push(w);
        }
      }
    }
    return out;
  };

  let words2025 = collectUniqueByFilter((q) => q.year === 2025);
  let latestYearLabel = "2025";
  if (words2025.length < 30 && boardQuestions.length > 0) {
    const yearsDesc = Array.from(new Set(boardQuestions.map((q) => q.year))).sort((a, b) => b - a);
    const combined: string[] = [];
    const seen = new Set<string>();
    for (const yr of yearsDesc) {
      for (const w of collectUniqueByFilter((q) => q.year === yr)) {
        if (!seen.has(w)) {
          seen.add(w);
          combined.push(w);
        }
      }
      if (combined.length >= 100) break;
    }
    if (combined.length > words2025.length) {
      words2025 = combined;
      if (yearsDesc.length > 0) latestYearLabel = String(yearsDesc[0]);
    }
  }
  if (words2025.length === 0) {
    words2025 = rankedAll.slice(0, 50);
  }

  const textbookSet = new Set<string>();
  for (const lesson of lessons) {
    for (const w of lesson.boardWords || []) {
      const nw = normalizeBookWord(w);
      if (nw) textbookSet.add(nw);
    }
  }
  const textbookLinked = rankedAll.filter((w) => textbookSet.has(w));
  const dhakaWords = collectUniqueByFilter((q) => q.boardCode.toUpperCase() === "DB");

  const packs: ReadyPackDefinition[] = [];

  // 1. Starter 30 Pack (featured)
  packs.push(
    createPackDef({
      slug: "hsc-top-30-starter",
      category: "QUICK",
      featured: true,
      badgeEn: "Starter · Most Common",
      badgeBn: "স্টার্টার · সবচেয়ে কমন",
      titleEn: "HSC Quick Starter — Top 30",
      titleBn: "এইচএসসি কুইক স্টার্টার — সেরা ৩০",
      subtitleEn: "Highest-frequency HSC Synonym & Antonym words ranked across all education boards.",
      subtitleBn: "সব শিক্ষা বোর্ডে সবচেয়ে বেশি আসা সেরা ৩০টি Synonym ও Antonym শব্দ।",
      sourceNoteEn: "Top 30 ranked across all imported HSC Board Questions",
      sourceNoteBn: "সকল বোর্ড প্রশ্ন বিশ্লেষণে শীর্ষ ৩০টি শব্দ",
      words: rankedAll.slice(0, 30),
    })
  );

  // 2. Repeated 50 Pack (featured)
  packs.push(
    createPackDef({
      slug: "hsc-repeated-50",
      category: "BOARD_EXAM",
      featured: true,
      badgeEn: "Best Seller · Repeated",
      badgeBn: "সেরা পছন্দ · বারবার আসা",
      titleEn: "Top 50 Most-Repeated Board Words",
      titleBn: "বারবার আসা সেরা ৫০ বোর্ড শব্দ",
      subtitleEn: "Words tested repeatedly across multiple HSC boards — ideal Standard Pack for fast exam revision.",
      subtitleBn: "একাধিক বোর্ড পরীক্ষায় বারবার আসা ৫০টি গুরুত্বপূর্ণ শব্দ — দ্রুত রিভিশনের জন্য সেরা স্ট্যান্ডার্ড প্যাক।",
      sourceNoteEn: "Extracted from multi-board repeated HSC 2nd Paper items",
      sourceNoteBn: "একাধিক বোর্ডে পুনরাবৃত্ত হওয়া ২য় পত্র প্রশ্ন থেকে সংকলিত",
      words: repeatedWords.slice(0, 50),
    })
  );

  // 3. HSC 2025 All-Board 100 Pack (featured)
  packs.push(
    createPackDef({
      slug: "hsc-2025-boards-100",
      category: "BOARD_EXAM",
      featured: true,
      badgeEn: `Latest ${latestYearLabel} Boards`,
      badgeBn: `সর্বশেষ ${latestYearLabel} বোর্ড`,
      titleEn: `HSC ${latestYearLabel} All-Board Exam Pack`,
      titleBn: `এইচএসসি ${latestYearLabel} অল-বোর্ড এক্সাম প্যাক`,
      subtitleEn: "Up to 100 essential words directly from the newest HSC 2nd Paper board questions nationwide.",
      subtitleBn: "সাম্প্রতিক এইচএসসি ২য় পত্রের সব বোর্ডের প্রশ্ন থেকে বাছাইকৃত ১০০টি অপরিহার্য শব্দ।",
      sourceNoteEn: `Compiled from HSC ${latestYearLabel} Education Board questions`,
      sourceNoteBn: `এইচএসসি ${latestYearLabel} সকল শিক্ষা বোর্ডের প্রশ্ন থেকে সংকলিত`,
      words: words2025.slice(0, 100),
    })
  );

  // 4. Textbook x Board Linked 100 Pack (only if >= 10)
  if (textbookLinked.length >= 10) {
    packs.push(
      createPackDef({
        slug: "hsc-textbook-linked-100",
        category: "TEXTBOOK",
        featured: false,
        badgeEn: "1st + 2nd Paper Combo",
        badgeBn: "১ম + ২য় পত্র কম্বো",
        titleEn: "HSC Textbook × Board Linked 100",
        titleBn: "পাঠ্যবই × বোর্ড কমন ১০০ প্যাক",
        subtitleEn: "Board exam words that directly appear inside English For Today Units 1–11 lessons.",
        subtitleBn: "English For Today পাঠ্যবইয়ের ইউনিট ১–১১ এর সাথে সরাসরি মিলে যাওয়া ১০০টি বোর্ড শব্দ।",
        sourceNoteEn: "Cross-linked between HSC 1st Paper lessons and 2nd Paper boards",
        sourceNoteBn: "এইচএসসি ১ম পত্র পাঠ্যবই ও ২য় পত্র বোর্ড প্রশ্নের কমন সংকলন",
        words: textbookLinked.slice(0, 100),
      })
    );
  }

  // 5. All-Board Master 200 Pack (featured, only if >= 101)
  if (rankedAll.length >= 101) {
    packs.push(
      createPackDef({
        slug: "hsc-all-board-master-200",
        category: "BOARD_EXAM",
        featured: true,
        badgeEn: "Complete Master Pack",
        badgeBn: "সম্পূর্ণ মাস্টার প্যাক",
        titleEn: "HSC All-Board Master 200 Pack",
        titleBn: "এইচএসসি অল-বোর্ড মাস্টার ২০০ প্যাক",
        subtitleEn: "Full 200-card Master Pack covering high-yield vocabulary across Dhaka, Rajshahi, Jashore, Chattogram & all boards.",
        subtitleBn: "ঢাকা, রাজশাহী, যশোর, চট্টগ্রামসহ সব বোর্ডের সেরা ২০০টি শব্দের সম্পূর্ণ মাস্টার প্যাক।",
        sourceNoteEn: "Top 200 ranked words across all 9 Bangladesh Education Boards",
        sourceNoteBn: "বাংলাদেশের ৯টি শিক্ষা বোর্ডের শীর্ষ ২০০ শব্দের পূর্ণাঙ্গ সংকলন",
        words: rankedAll.slice(0, 200),
      })
    );
  }

  // 6. Dhaka Board Special Pack (only if >= 10)
  if (dhakaWords.length >= 10) {
    packs.push(
      createPackDef({
        slug: "hsc-dhaka-board-pack",
        category: "QUICK",
        featured: false,
        badgeEn: "Dhaka Board Focus",
        badgeBn: "ঢাকা বোর্ড স্পেশাল",
        titleEn: "Dhaka Board (DB 23–25) Special",
        titleBn: "ঢাকা বোর্ড (২০২৩–২৫) স্পেশাল প্যাক",
        subtitleEn: "Focused Dhaka Board vocabulary set from DB 25, DB 24, and DB 23 exam papers.",
        subtitleBn: "ঢাকা বোর্ড ২০২৫, ২০২৪ ও ২০২৩ সালের প্রশ্নপত্র থেকে বাছাইকৃত বিশেষ শব্দভান্ডার।",
        sourceNoteEn: "Curated from Dhaka Board (DB) 2023–2025 questions",
        sourceNoteBn: "ঢাকা বোর্ড (DB) ২০২৩–২০২৫ প্রশ্ন থেকে সংকলিত",
        words: dhakaWords.slice(0, 50),
      })
    );
  }

  return packs;
}

export function attachPackPricing(
  packs: ReadyPackDefinition[],
  config: PricingConfig
): ReadyPackWithPricing[] {
  return packs.map((pack) => {
    const breakdown = calculateOrderPrice(pack.cardCount, "INSIDE_DHAKA", config);
    const priceBdt = breakdown.valid
      ? breakdown.cardsSubtotalBdt
      : pack.cardCount * config.extraPerCardBdt;
    return {
      ...pack,
      priceBdt,
      tierLabelEn: breakdown.matchedTier?.labelEn || `${pack.cardCount} cards`,
      tierLabelBn: breakdown.matchedTier?.labelBn || `${pack.cardCount}টি কার্ড`,
      deliveryInsideDhakaBdt: config.deliveryInsideDhakaBdt,
      deliveryOutsideDhakaBdt: config.deliveryOutsideDhakaBdt,
    };
  });
}
