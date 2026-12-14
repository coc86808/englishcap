import { NextResponse } from "next/server";
import { getReadyPacksWithPricing } from "@/lib/readyPacksServer";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { packs } = await getOrLoadCached("ready_packs", 60_000, getReadyPacksWithPricing);
    return NextResponse.json({ packs }, { headers: PUBLIC_CACHE_HEADERS });
  } catch (err) {
    console.error("Ready packs list error:", err);
    return NextResponse.json({ error: "Failed to load ready-made HSC packs." }, { status: 500 });
  }
}
