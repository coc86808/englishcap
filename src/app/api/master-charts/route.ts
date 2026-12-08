import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeBookWord } from "@/lib/bookLinkerPure";

export const dynamic = "force-dynamic";

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const chartParam = (searchParams.get("chart") || "SYN_ANT").toUpperCase();
    const chartType =
      chartParam === "SPELLING"
        ? "SPELLING"
        : chartParam === "PREPOSITION" || chartParam === "PREPOSITIONS"
          ? "PREPOSITION"
          : "SYN_ANT";
    const partParam = (searchParams.get("part") || "ALL").toUpperCase();
    const qText = (searchParams.get("q") || "").trim();
    const highlightRaw = (searchParams.get("highlight") || "").trim().toLowerCase();

    const where: Prisma.MasterChartEntryWhereInput = { chartType };
    if (partParam === "A" || partParam === "B") {
      where.part = partParam;
    }
    if (qText) {
      where.OR = [
        { word: { contains: qText, mode: "insensitive" } },
        { synonymsText: { contains: qText, mode: "insensitive" } },
        { antonymsText: { contains: qText, mode: "insensitive" } },
        { tipOrUsage: { contains: qText, mode: "insensitive" } },
        { banglaMeaning: { contains: qText, mode: "insensitive" } },
        { examBadgesJson: { contains: qText, mode: "insensitive" } },
      ];
    }

    const [rows, groupedCounts] = await Promise.all([
      prisma.masterChartEntry.findMany({
        where,
        orderBy: [{ part: "asc" }, { orderIndex: "asc" }],
      }),
      prisma.masterChartEntry.groupBy({
        by: ["chartType", "part"],
        _count: { _all: true },
      }),
    ]);

    const entries = rows.map((r) => ({
      id: r.id,
      chartType: r.chartType,
      part: r.part,
      rowNumber: r.rowNumber,
      word: r.word,
      normalizedKey: r.normalizedKey,
      synonymsText: r.synonymsText,
      antonymsText: r.antonymsText,
      tipOrUsage: r.tipOrUsage,
      banglaMeaning: r.banglaMeaning,
      synBadges: parseJsonStringArray(r.synBadgesJson),
      antBadges: parseJsonStringArray(r.antBadgesJson),
      examBadges: parseJsonStringArray(r.examBadgesJson),
      orderIndex: r.orderIndex,
    }));

    // Locate best highlighted row for deep-link jumps from MCQs or /book drawer
    let highlightEntryId: string | null = null;
    if (highlightRaw) {
      const norm = normalizeBookWord(highlightRaw);
      const exactKey = highlightRaw.trim();
      const exactMatch =
        entries.find((e) => e.normalizedKey === exactKey) ||
        entries.find((e) => e.normalizedKey === norm) ||
        entries.find((e) => e.normalizedKey.startsWith(`${norm} `));

      if (exactMatch) {
        highlightEntryId = exactMatch.id;
      } else if (norm.length >= 3) {
        const wordRe = new RegExp(`\\b${escapeRegExp(norm)}\\b`, "i");
        const synAntMatch = entries.find(
          (e) => wordRe.test(e.synonymsText) || wordRe.test(e.antonymsText)
        );
        if (synAntMatch) {
          highlightEntryId = synAntMatch.id;
        }
      }
    }

    const counts = {
      SYN_ANT_A: 0,
      SYN_ANT_B: 0,
      SPELLING_A: 0,
      SPELLING_B: 0,
      PREPOSITION_A: 0,
      total: 0,
    };
    for (const g of groupedCounts) {
      const key = `${g.chartType}_${g.part}` as keyof typeof counts;
      if (key in counts) {
        counts[key] = g._count._all;
      }
      counts.total += g._count._all;
    }

    return NextResponse.json({
      chartType,
      entries,
      counts,
      highlightEntryId,
    });
  } catch (err) {
    console.error("Master charts fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load Master Charts." },
      { status: 500 }
    );
  }
}
