import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { normalizeWord, safeParseStringArray } from "@/lib/wordLookup";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const entries = await prisma.wordCache.findMany({
    where: q ? { word: { contains: q } } : undefined,
    orderBy: [{ isAdminOverride: "desc" }, { updatedAt: "desc" }],
    take: 100,
  });

  return NextResponse.json({
    words: entries.map((e) => ({
      id: e.id,
      word: e.word,
      phonetic: e.phonetic,
      audioUrl: e.audioUrl,
      partOfSpeech: e.partOfSpeech,
      englishMeaning: e.englishMeaning,
      banglaMeaning: e.banglaMeaning,
      synonyms: safeParseStringArray(e.synonymsJson),
      antonyms: safeParseStringArray(e.antonymsJson),
      exampleSentence: e.exampleSentence,
      source: e.source,
      isAdminOverride: e.isAdminOverride,
      updatedAt: e.updatedAt.toISOString(),
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const word = normalizeWord(String(body?.word || ""));
    if (!word) {
      return NextResponse.json({ error: "Word is required." }, { status: 400 });
    }

    const synonyms = Array.isArray(body?.synonyms)
      ? body.synonyms.map((s: unknown) => String(s).trim()).filter(Boolean)
      : String(body?.synonyms || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const antonyms = Array.isArray(body?.antonyms)
      ? body.antonyms.map((s: unknown) => String(s).trim()).filter(Boolean)
      : String(body?.antonyms || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const farFuture = new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000);

    const updated = await prisma.wordCache.upsert({
      where: { word },
      update: {
        phonetic: String(body?.phonetic || "").trim(),
        partOfSpeech: String(body?.partOfSpeech || "").trim(),
        englishMeaning: String(body?.englishMeaning || "").trim(),
        banglaMeaning: String(body?.banglaMeaning || "").trim(),
        synonymsJson: JSON.stringify(synonyms),
        antonymsJson: JSON.stringify(antonyms),
        exampleSentence: String(body?.exampleSentence || "").trim(),
        source: "admin-override",
        isAdminOverride: true,
        expiresAt: farFuture,
      },
      create: {
        word,
        phonetic: String(body?.phonetic || "").trim(),
        audioUrl: "",
        partOfSpeech: String(body?.partOfSpeech || "").trim(),
        englishMeaning: String(body?.englishMeaning || "").trim(),
        banglaMeaning: String(body?.banglaMeaning || "").trim(),
        synonymsJson: JSON.stringify(synonyms),
        antonymsJson: JSON.stringify(antonyms),
        exampleSentence: String(body?.exampleSentence || "").trim(),
        source: "admin-override",
        isAdminOverride: true,
        expiresAt: farFuture,
      },
    });

    return NextResponse.json({
      word: {
        ...updated,
        synonyms: safeParseStringArray(updated.synonymsJson),
        antonyms: safeParseStringArray(updated.antonymsJson),
      },
    });
  } catch (err) {
    console.error("WordCache override error:", err);
    return NextResponse.json({ error: "Failed to save WordCache override." }, { status: 500 });
  }
}
