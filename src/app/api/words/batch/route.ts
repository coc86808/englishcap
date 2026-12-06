import { NextRequest, NextResponse } from "next/server";
import { lookupWordsBatch } from "@/lib/wordLookup";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let rawWords: string[] = [];

    if (Array.isArray(body?.words)) {
      rawWords = body.words.map((w: unknown) => String(w || ""));
    } else if (typeof body?.words === "string") {
      rawWords = body.words.split(/[\n,;]+/);
    } else if (typeof body?.text === "string") {
      rawWords = body.text.split(/[\n,;]+/);
    }

    const cleaned = rawWords.map((w) => w.trim()).filter(Boolean).slice(0, 60);
    if (cleaned.length === 0) {
      return NextResponse.json({ error: "Provide at least one English word." }, { status: 400 });
    }

    const results = await lookupWordsBatch(cleaned, 4);
    return NextResponse.json({ words: results, count: results.length });
  } catch (err) {
    console.error("Batch word lookup error:", err);
    return NextResponse.json({ error: "Failed to process batch word lookup." }, { status: 500 });
  }
}
