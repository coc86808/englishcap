import { NextResponse } from "next/server";
import { getReadyPacksWithPricing } from "@/lib/readyPacksServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { packs } = await getReadyPacksWithPricing();
    return NextResponse.json({ packs });
  } catch (err) {
    console.error("Ready packs list error:", err);
    return NextResponse.json({ error: "Failed to load ready-made HSC packs." }, { status: 500 });
  }
}
