import { NextRequest, NextResponse } from "next/server";
import { lookupWordWithCache } from "@/lib/wordLookup";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const word = req.nextUrl.searchParams.get("word") || "";
  if (!word.trim()) {
    return NextResponse.json({ error: "Query parameter 'word' is required." }, { status: 400 });
  }
  try {
    const result = await lookupWordWithCache(word);
    return NextResponse.json({ word: result });
  } catch (err) {
    console.error("Word lookup error:", err);
    return NextResponse.json({ error: "Failed to enrich word." }, { status: 500 });
  }
}
