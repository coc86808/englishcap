import { NextResponse } from "next/server";
import { getStoreSettings } from "@/lib/settings";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getOrLoadCached("store_settings", 60_000, getStoreSettings);
    return NextResponse.json({ settings }, { headers: PUBLIC_CACHE_HEADERS });
  } catch (err) {
    console.error("Settings error:", err);
    return NextResponse.json({ error: "Failed to load store settings." }, { status: 500 });
  }
}
