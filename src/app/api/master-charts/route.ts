import { NextRequest, NextResponse } from "next/server";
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
import { sliceWithHighlight } from "@/lib/progressiveLoad";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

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

interface MasterChartCounts {
  SYN_ANT_A: number;
  SYN_ANT_B: number;
  SYN_ANT_BOARD: number;
  SYN_ANT_BOARD_ONLY: number;
  SYN_ANT_TOTAL: number;
  SPELLING_A: number;
  SPELLING_B: number;
  PREPOSITION_A: number;
  total: number;
}

async function getBaseChartMeta() {
  return getOrLoadCached("master_charts_base_meta", 120_000, async () => {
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

    const baseCounts: MasterChartCounts = {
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
      const key = `${g.chartType}_${g.part}` as keyof MasterChartCounts;
      if (key in baseCounts) {
        baseCounts[key] = g._count._all;
      }
    }

    return { baseCounts, boardRecords };
  });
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

    const offsetRaw = Number.parseInt(searchParams.get("offset") || "0", 10);
    const limitRaw = Number.parseInt(searchParams.get("limit") || "30", 10);
    const returnAll = searchParams.get("all") === "1";

    const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? offsetRaw : 0;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 100) : 30;

    if (chartType === "SYN_ANT") {
      const cached = await getOrLoadCached("master_charts_syn_ant", 120_000, async () => {
        const [{ baseCounts, boardRecords }, synAntRows, admRaw, wordCacheRows] =
          await Promise.all([
            getBaseChartMeta(),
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

        const counts: MasterChartCounts = {
          ...baseCounts,
          SYN_ANT_A: synCounts.SYN_ANT_A,
          SYN_ANT_B: synCounts.SYN_ANT_B,
          SYN_ANT_BOARD: synCounts.SYN_ANT_BOARD,
          SYN_ANT_BOARD_ONLY: synCounts.SYN_ANT_BOARD_ONLY,
          SYN_ANT_TOTAL: synCounts.SYN_ANT_TOTAL,
          total:
            synCounts.SYN_ANT_TOTAL +
            baseCounts.SPELLING_A +
            baseCounts.SPELLING_B +
            baseCounts.PREPOSITION_A,
        };

        return { allEnriched, counts };
      });

      const filtered = filterMasterChartEntries(cached.allEnriched, partParam, qText);
      const highlightEntryId = findMasterChartHighlightId(filtered, highlightRaw);
      const paged = sliceWithHighlight(
        filtered,
        offset,
        returnAll ? Math.max(1, filtered.length) : limit,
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
          counts: cached.counts,
          highlightEntryId,
        },
        { headers: PUBLIC_CACHE_HEADERS }
      );
    }

    // SPELLING or PREPOSITION charts
    const cachedOther = await getOrLoadCached(
      `master_charts_other:${chartType}`,
      120_000,
      async () => {
        const [{ baseCounts, boardRecords }, rows, synAntKeysRaw] = await Promise.all([
          getBaseChartMeta(),
          prisma.masterChartEntry.findMany({
            where: { chartType },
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

        const counts: MasterChartCounts = {
          ...baseCounts,
          SYN_ANT_BOARD: uniqueBoardKeys.size,
          SYN_ANT_BOARD_ONLY: boardOnlyCount,
          SYN_ANT_TOTAL: baseCounts.SYN_ANT_A + baseCounts.SYN_ANT_B + boardOnlyCount,
          total:
            baseCounts.SYN_ANT_A +
            baseCounts.SYN_ANT_B +
            boardOnlyCount +
            baseCounts.SPELLING_A +
            baseCounts.SPELLING_B +
            baseCounts.PREPOSITION_A,
        };

        const baseEntries: EnrichedMasterChartEntry[] = rows.map((r) => {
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

        return { baseEntries, counts };
      }
    );

    const qLower = qText.toLowerCase();
    const filteredOther = cachedOther.baseEntries.filter((entry) => {
      if ((partParam === "A" || partParam === "B") && entry.part !== partParam) {
        return false;
      }
      if (!qLower) return true;
      return (
        entry.word.toLowerCase().includes(qLower) ||
        entry.synonymsText.toLowerCase().includes(qLower) ||
        entry.antonymsText.toLowerCase().includes(qLower) ||
        entry.tipOrUsage.toLowerCase().includes(qLower) ||
        entry.banglaMeaning.toLowerCase().includes(qLower) ||
        entry.examBadges.some((b) => b.toLowerCase().includes(qLower))
      );
    });

    const highlightEntryId = findMasterChartHighlightId(filteredOther, highlightRaw);
    const paged = sliceWithHighlight(
      filteredOther,
      offset,
      returnAll ? Math.max(1, filteredOther.length) : limit,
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
        counts: cachedOther.counts,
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
