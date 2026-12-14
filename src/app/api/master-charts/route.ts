import { NextRequest, NextResponse } from "next/server";
import {
  loadMasterChartFiltered,
  parseChartTypeParam,
} from "@/lib/masterChartLoader";
import { sliceWithHighlight } from "@/lib/progressiveLoad";
import { PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const chartType = parseChartTypeParam(searchParams.get("chart"));
    const partParam = (searchParams.get("part") || "ALL").toUpperCase();
    const qText = (searchParams.get("q") || "").trim();
    const highlightRaw = (searchParams.get("highlight") || "").trim().toLowerCase();

    const offsetRaw = Number.parseInt(searchParams.get("offset") || "0", 10);
    const limitRaw = Number.parseInt(searchParams.get("limit") || "30", 10);
    const returnAll = searchParams.get("all") === "1";

    const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? offsetRaw : 0;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 100) : 30;

    const { entries, counts, highlightEntryId } = await loadMasterChartFiltered({
      chartType,
      part: partParam,
      q: qText,
      highlight: highlightRaw,
    });

    const paged = sliceWithHighlight(
      entries,
      offset,
      returnAll ? Math.max(1, entries.length) : limit,
      highlightEntryId
    );

    return NextResponse.json(
      {
        chartType,
        entries: paged.slice,
        total: paged.total,
        offset: paged.offset,
        nextOffset: paged.nextOffset,
        hasMore: paged.hasMore,
        counts,
        highlightEntryId,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  } catch (err) {
    console.error("Master charts fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load Master Charts." },
      { status: 500 }
    );
  }
}
