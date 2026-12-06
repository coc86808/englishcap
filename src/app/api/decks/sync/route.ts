import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const title = String(body?.title || "My Study Desk Deck").trim().slice(0, 120);
    const cardsInput = Array.isArray(body?.cards) ? body.cards : [];

    if (cardsInput.length === 0) {
      return NextResponse.json({ synced: false, deck: null });
    }

    const deck = await prisma.deck.create({
      data: {
        userId: user.userId,
        title: title || "My Study Desk Deck",
        description: "Synced from Flashcard Studio",
        cards: {
          create: cardsInput
            .filter((c: Record<string, unknown>) => String(c?.word || "").trim().length > 0)
            .map((c: Record<string, unknown>, idx: number) => ({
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

    return NextResponse.json({ synced: true, deck }, { status: 201 });
  } catch (err) {
    console.error("Deck sync error:", err);
    return NextResponse.json({ error: "Failed to sync guest deck." }, { status: 500 });
  }
}
