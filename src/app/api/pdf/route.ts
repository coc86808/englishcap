import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateFlashcardPdfBuffer } from "@/lib/pdfGenerator";
import { PdfFlashcard, PrintLayout } from "@/lib/pdfTemplate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const layout: PrintLayout = body?.layout === "DUPLEX" ? "DUPLEX" : "FOLD";
    const deckTitle = String(body?.deckTitle || "EnglishCap Flashcards").trim().slice(0, 100);
    const rawCards = Array.isArray(body?.cards) ? body.cards : [];

    if (rawCards.length === 0) {
      return NextResponse.json({ error: "At least one flashcard is required to generate a PDF." }, { status: 400 });
    }

    const cards: PdfFlashcard[] = rawCards.slice(0, 250).map((c: Record<string, unknown>) => ({
      word: String(c?.word || "").trim(),
      phonetic: String(c?.phonetic || ""),
      partOfSpeech: String(c?.partOfSpeech || ""),
      englishMeaning: String(c?.englishMeaning || ""),
      banglaMeaning: String(c?.banglaMeaning || ""),
      synonyms: Array.isArray(c?.synonyms) ? c.synonyms.map(String) : [],
      antonyms: Array.isArray(c?.antonyms) ? c.antonyms.map(String) : [],
      exampleSentence: String(c?.exampleSentence || ""),
    }));

    const pdfBuffer = await generateFlashcardPdfBuffer({
      cards,
      layout,
      deckTitle,
      packingSlip: null,
    });

    const safeFileName =
      deckTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "englishcap-flashcards";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}-${layout.toLowerCase()}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("PDF generation error:", err);
    return NextResponse.json(
      {
        error: "PDF generation failed. Ensure Chrome/Chromium is available on the server.",
        detail: err instanceof Error ? err.message : undefined,
      },
      { status: 500 }
    );
  }
}
