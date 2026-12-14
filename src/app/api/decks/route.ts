import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { safeParseStringArray } from "@/lib/wordLookup";
import { formatDhakaDateKey } from "@/lib/progressGraph";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const decks = await prisma.deck.findMany({
    where: { userId: user.userId },
    include: { cards: { orderBy: { orderIndex: "asc" } } },
    orderBy: { updatedAt: "desc" },
  });

  const formatted = decks.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    cards: d.cards.map((c) => ({
      id: c.id,
      word: c.word,
      phonetic: c.phonetic,
      audioUrl: c.audioUrl,
      partOfSpeech: c.partOfSpeech,
      englishMeaning: c.englishMeaning,
      banglaMeaning: c.banglaMeaning,
      synonyms: safeParseStringArray(c.synonymsJson),
      antonyms: safeParseStringArray(c.antonymsJson),
      exampleSentence: c.exampleSentence,
      orderIndex: c.orderIndex,
    })),
  }));

  return NextResponse.json({ decks: formatted });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const title = String(body?.title || "Untitled Vocabulary Deck").trim().slice(0, 120);
    const description = String(body?.description || "").trim().slice(0, 300);
    const cardsInput = Array.isArray(body?.cards) ? body.cards : [];

    const deck = await prisma.deck.create({
      data: {
        userId: user.userId,
        title: title || "Untitled Vocabulary Deck",
        description,
        cards: {
          create: cardsInput.map((c: Record<string, unknown>, idx: number) => ({
            word: String(c.word || "").trim(),
            phonetic: String(c.phonetic || ""),
            audioUrl: String(c.audioUrl || ""),
            partOfSpeech: String(c.partOfSpeech || ""),
            englishMeaning: String(c.englishMeaning || ""),
            banglaMeaning: String(c.banglaMeaning || ""),
            synonymsJson: JSON.stringify(Array.isArray(c.synonyms) ? c.synonyms : []),
            antonymsJson: JSON.stringify(Array.isArray(c.antonyms) ? c.antonyms : []),
            exampleSentence: String(c.exampleSentence || ""),
            orderIndex: idx,
          })),
        },
      },
      include: { cards: { orderBy: { orderIndex: "asc" } } },
    });

    if (cardsInput.length > 0) {
      const dateKey = formatDhakaDateKey(new Date());
      await prisma.studyProgressDay
        .upsert({
          where: { userId_dateKey: { userId: user.userId, dateKey } },
          create: {
            userId: user.userId,
            dateKey,
            cardsAdded: cardsInput.length,
          },
          update: {
            cardsAdded: { increment: cardsInput.length },
          },
        })
        .catch(() => {});
    }

    return NextResponse.json({ deck }, { status: 201 });
  } catch (err) {
    console.error("Create deck error:", err);
    return NextResponse.json({ error: "Failed to create deck." }, { status: 500 });
  }
}
