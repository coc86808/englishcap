import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { safeParseStringArray } from "@/lib/wordLookup";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const deck = await prisma.deck.findFirst({
    where: { id: params.id, userId: user.userId },
    include: { cards: { orderBy: { orderIndex: "asc" } } },
  });

  if (!deck) {
    return NextResponse.json({ error: "Deck not found." }, { status: 404 });
  }

  return NextResponse.json({
    deck: {
      id: deck.id,
      title: deck.title,
      description: deck.description,
      createdAt: deck.createdAt.toISOString(),
      updatedAt: deck.updatedAt.toISOString(),
      cards: deck.cards.map((c) => ({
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
    },
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const existing = await prisma.deck.findFirst({
    where: { id: params.id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Deck not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 120) : existing.title;
    const description =
      typeof body?.description === "string" ? body.description.trim().slice(0, 300) : existing.description;

    if (Array.isArray(body?.cards)) {
      await prisma.flashcard.deleteMany({ where: { deckId: existing.id } });
      await prisma.flashcard.createMany({
        data: body.cards.map((c: Record<string, unknown>, idx: number) => ({
          deckId: existing.id,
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
      });
    }

    const updated = await prisma.deck.update({
      where: { id: existing.id },
      data: { title: title || existing.title, description },
      include: { cards: { orderBy: { orderIndex: "asc" } } },
    });

    return NextResponse.json({ deck: updated });
  } catch (err) {
    console.error("Update deck error:", err);
    return NextResponse.json({ error: "Failed to update deck." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await requireAuth();
  if (error) return error;

  const existing = await prisma.deck.findFirst({
    where: { id: params.id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Deck not found." }, { status: 404 });
  }

  await prisma.deck.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
