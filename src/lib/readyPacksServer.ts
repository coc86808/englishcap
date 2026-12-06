import { prisma } from "@/lib/prisma";
import { getStoreSettings, toPricingConfig } from "@/lib/settings";
import { parseBoardQuestionItems } from "@/lib/bookLinkerPure";
import { attachPackPricing, buildReadyPacks, ReadyPackWithPricing } from "@/lib/readyPacks";
import { PricingConfig } from "@/lib/pricing";

export async function getReadyPacksWithPricing(): Promise<{
  packs: ReadyPackWithPricing[];
  pricingConfig: PricingConfig;
}> {
  const [boardQuestions, lessons, settings] = await Promise.all([
    prisma.boardQuestion.findMany({
      orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
      select: {
        boardCode: true,
        year: true,
        itemsJson: true,
      },
    }),
    prisma.bookLesson.findMany({
      select: {
        boardWordsJson: true,
      },
    }),
    getStoreSettings(),
  ]);

  const parsedQuestions = boardQuestions.map((q) => ({
    boardCode: q.boardCode,
    year: q.year,
    items: parseBoardQuestionItems(q.itemsJson).map((it) => ({ word: it.word })),
  }));

  const parsedLessons = lessons.map((l) => {
    let boardWords: string[] = [];
    try {
      const parsed = JSON.parse(l.boardWordsJson || "[]");
      if (Array.isArray(parsed)) {
        boardWords = parsed.filter((w): w is string => typeof w === "string");
      }
    } catch {
      boardWords = [];
    }
    return { boardWords };
  });

  const pricingConfig = toPricingConfig(settings);
  const definitions = buildReadyPacks(parsedQuestions, parsedLessons);
  const packs = attachPackPricing(definitions, pricingConfig);

  return { packs, pricingConfig };
}
