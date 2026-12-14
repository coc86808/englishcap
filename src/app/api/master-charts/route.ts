import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  BoardQuestionRecord,
  normalizeBookWord,
  parseBoardQuestionItems,
} from "@/lib/bookLinkerPure";
import {
  AdmissionSynAntSource,
  buildEnrichedSynAntChart,
  EnrichedMasterChartEntry,
  filterMasterChartEntries,
  findMasterChartHighlightId,
  RawMasterChartRow,
  WordCacheLight,
} from "@/lib/masterChartEnricher";

export const dynamic = "force-dynamic";

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

function toRawRow(r: {
  id: string;
  chartType: string;
  part: string;
  rowNumber: number;
  word: string;
  normalizedKey: string;
  synonymsText: string;
  antonymsText: string;
  tipOrUsage: string;
  banglaMeaning: string;
  synBadgesJson: string;
  antBadgesJson: string;
  examBadgesJson: string;
  orderIndex: number;
}): RawMasterChartRow {
  return {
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
  };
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

    const [groupedCounts, boardRaw] = await Promise.all([
      prisma.masterChartEntry.groupBy({
        by: ["chartType", "part"],
        _count: { _all: true },
      }),
      prisma.boardQuestion.findMany({
        orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
      }),
    ]);

    const boardRecords: BoardQuestionRecord[] = boardRaw.map((q) => ({
      id: q.id,
      boardCode: q.boardCode,
      year: q.year,
      boardLabel: q.boardLabel,
      passageText: q.passageText,
      items: parseBoardQuestionItems(q.itemsJson),
    }));

    const counts = {
      SYN_ANT_A: 0,
      SYN_ANT_B: 0,
      SYN_ANT_BOARD: 0,
      SYN_ANT_BOARD_ONLY: 0,
      SYN_ANT_TOTAL: 0,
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
    }

    if (chartType === "SYN_ANT") {
      const [synAntRows, admRaw, wordCacheRows] = await Promise.all([
        prisma.masterChartEntry.findMany({
          where: { chartType: "SYN_ANT" },
          orderBy: [{ part: "asc" }, { orderIndex: "asc" }],
        }),
        prisma.admissionQuestion.findMany({
          where: { linkCategory: "SYN_ANT" },
          select: {
            id: true,
            sourceTag: true,
            questionText: true,
            correctText: true,
            targetWord: true,
          },
          orderBy: [{ orderIndex: "asc" }],
        }),
        prisma.wordCache.findMany({
          select: {
            word: true,
            banglaMeaning: true,
            synonymsJson: true,
            antonymsJson: true,
          },
        }),
      ]);

      const wordCacheMap = new Map<string, WordCacheLight>();
      for (const wc of wordCacheRows) {
        const key = normalizeBookWord(wc.word);
        if (!key) continue;
        wordCacheMap.set(key, {
          word: wc.word,
          banglaMeaning: wc.banglaMeaning,
          synonyms: parseJsonStringArray(wc.synonymsJson),
          antonyms: parseJsonStringArray(wc.antonymsJson),
        });
      }

      const admSources: AdmissionSynAntSource[] = admRaw.map((a) => ({
        id: a.id,
        sourceTag: a.sourceTag,
        questionText: a.questionText,
        correctText: a.correctText,
        targetWord: a.targetWord,
      }));

      const { entries: allEnriched, counts: synCounts } = buildEnrichedSynAntChart(
        synAntRows.map(toRawRow),
        admSources,
        boardRecords,
        wordCacheMap
      );

      counts.SYN_ANT_A = synCounts.SYN_ANT_A;
      counts.SYN_ANT_B = synCounts.SYN_ANT_B;
      counts.SYN_ANT_BOARD = synCounts.SYN_ANT_BOARD;
      counts.SYN_ANT_BOARD_ONLY = synCounts.SYN_ANT_BOARD_ONLY;
      counts.SYN_ANT_TOTAL = synCounts.SYN_ANT_TOTAL;
      counts.total =
        counts.SYN_ANT_TOTAL +
        counts.SPELLING_A +
        counts.SPELLING_B +
        counts.PREPOSITION_A;

      const entries = filterMasterChartEntries(allEnriched, partParam, qText);
      const highlightEntryId = findMasterChartHighlightId(entries, highlightRaw);

      return NextResponse.json({
        chartType,
        entries,
        counts,
        highlightEntryId,
      });
    }

    // SPELLING or PREPOSITION charts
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

    const [rows, synAntKeysRaw] = await Promise.all([
      prisma.masterChartEntry.findMany({
        where,
        orderBy: [{ part: "asc" }, { orderIndex: "asc" }],
      }),
      prisma.masterChartEntry.findMany({
        where: { chartType: "SYN_ANT" },
        select: { normalizedKey: true },
      }),
    ]);

    const synAntKeySet = new Set(synAntKeysRaw.map((r) => r.normalizedKey));
    const uniqueBoardKeys = new Set<string>();
    for (const bq of boardRecords) {
      for (const item of bq.items) {
        const k = normalizeBookWord(item.word);
        if (k) uniqueBoardKeys.add(k);
      }
    }
    let boardOnlyCount = 0;
    for (const k of Array.from(uniqueBoardKeys)) {
      if (!synAntKeySet.has(k)) boardOnlyCount += 1;
    }

    counts.SYN_ANT_BOARD = uniqueBoardKeys.size;
    counts.SYN_ANT_BOARD_ONLY = boardOnlyCount;
    counts.SYN_ANT_TOTAL = counts.SYN_ANT_A + counts.SYN_ANT_B + boardOnlyCount;
    counts.total =
      counts.SYN_ANT_TOTAL +
      counts.SPELLING_A +
      counts.SPELLING_B +
      counts.PREPOSITION_A;

    const entries: EnrichedMasterChartEntry[] = rows.map((r) => {
      const raw = toRawRow(r);
      return {
        ...raw,
        chartType,
        part: raw.part === "B" ? "B" : "A",
        headwordCameAtAdmission: raw.part === "A",
        headwordAdmissionBadges: raw.examBadges.filter((b) => !/^Opt:/i.test(b)),
        synTermHighlights: [],
        antTermHighlights: [],
        boardSynBadges: [],
        boardAntBadges: [],
        boardBadges: [],
      };
    });

    const highlightEntryId = findMasterChartHighlightId(entries, highlightRaw);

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
