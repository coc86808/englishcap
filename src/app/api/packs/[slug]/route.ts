import { NextRequest, NextResponse } from "next/server";
import { getReadyPacksWithPricing } from "@/lib/readyPacksServer";
import { lookupWordsFastBatch } from "@/lib/wordLookup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = decodeURIComponent(params.slug || "").trim();
    const { packs } = await getReadyPacksWithPricing();
    const pack = packs.find((p) => p.slug === slug);

    if (!pack) {
      return NextResponse.json({ error: "Pack not found." }, { status: 404 });
    }

    const cards = await lookupWordsFastBatch(pack.words, 250, 6);
    return NextResponse.json({ pack, cards });
  } catch (err) {
    console.error("Load ready pack error:", err);
    return NextResponse.json({ error: "Failed to load ready-made pack cards." }, { status: 500 });
  }
}
