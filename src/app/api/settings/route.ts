import { NextResponse } from "next/server";
import { getStoreSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("Settings error:", err);
    return NextResponse.json({ error: "Failed to load store settings." }, { status: 500 });
  }
}
