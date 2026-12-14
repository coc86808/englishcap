import { NextRequest, NextResponse } from "next/server";
import {
  loadAllMasterChartsForPrint,
  loadMasterChartFiltered,
  parseChartTypeParam,
} from "@/lib/masterChartLoader";
import {
  buildMasterChartFilename,
  buildMasterChartPdfHtml,
  buildMasterChartRunningFooterHtml,
  buildMasterChartRunningHeaderHtml,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
  MasterChartPrintSection,
  resolvePdfPageMargins,
} from "@/lib/masterChartPdfTemplate";
import {
  applyMasterChartPrintFilters,
  buildActiveFilterSummary,
  estimateMasterChartPages,
  MasterChartFontScale,
  MasterChartHighlightStyle,
  MasterChartMarginPreset,
  MasterChartPracticeMode,
  MasterChartPrintFilterOptions,
  MasterChartPrintStyleOptions,
  MasterChartRowDensity,
  parseCsvParam,
  parsePositiveIntParam,
  parsePrintThemeParam,
} from "@/lib/masterChartPrintConfig";
import { renderHtmlToPdfBuffer } from "@/lib/pdfGenerator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function parseScopeParam(raw: string | null): MasterChartPrintScope {
  const s = (raw || "SYN_ANT").toUpperCase();
  if (s === "ALL") return "ALL";
  if (s === "SPELLING") return "SPELLING";
  if (s === "PREPOSITION" || s === "PREPOSITIONS") return "PREPOSITION";
  return "SYN_ANT";
}

function getBasePartLabel(scope: MasterChartPrintScope, part: string): string {
  if (scope === "ALL") return "All 3 Charts";
  if (part === "A") return "Part A: Admission Main";
  if (part === "B") return "Part B: Admission Options";
  if (part === "BOARD") return "HSC Board Questions";
  return "All Parts";
}

function parseHighlightParam(raw: string | null): MasterChartHighlightStyle {
  const v = (raw || "").trim().toLowerCase();
  if (v === "vivid" || v === "none") return v;
  return "subtle";
}

function parseFontScaleParam(raw: string | null): MasterChartFontScale {
  const v = (raw || "").trim().toLowerCase();
  if (v === "compact" || v === "large") return v;
  return "standard";
}

function parseDensityParam(raw: string | null): MasterChartRowDensity {
  const v = (raw || "").trim().toLowerCase();
  if (v === "tight" || v === "spacious") return v;
  return "comfortable";
}

function parseMarginParam(raw: string | null): MasterChartMarginPreset {
  const v = (raw || "").trim().toLowerCase();
  if (v === "narrow" || v === "binding") return v;
  return "standard";
}

function parsePracticeParam(raw: string | null): MasterChartPracticeMode {
  const v = (raw || "").trim().toLowerCase();
  if (v === "blank_bangla" || v === "blank_syn_ant") return v;
  return "none";
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = parseScopeParam(searchParams.get("chart"));
    const partParam = (searchParams.get("part") || "ALL").toUpperCase();
    const qText = (searchParams.get("q") || "").trim().slice(0, 60);

    const defaultOrientation: MasterChartPrintOrientation =
      scope === "SPELLING" || scope === "PREPOSITION" ? "portrait" : "landscape";
    const orientationParam = (searchParams.get("orientation") || "").toLowerCase();
    const orientation: MasterChartPrintOrientation =
      orientationParam === "portrait" || orientationParam === "landscape"
        ? orientationParam
        : defaultOrientation;

    const theme = parsePrintThemeParam(
      searchParams.get("theme"),
      searchParams.get("colorMode")
    );
    const legacyShowBadges = searchParams.get("showBadges") !== "0";

    const style: MasterChartPrintStyleOptions = {
      theme,
      highlightStyle: parseHighlightParam(searchParams.get("highlight")),
      fontScale: parseFontScaleParam(searchParams.get("font")),
      density: parseDensityParam(searchParams.get("density")),
      marginPreset: parseMarginParam(searchParams.get("margin")),
      showRowNum: searchParams.get("showNum") !== "0",
      showSynonyms: searchParams.get("showSyn") !== "0",
      showAntonyms: searchParams.get("showAnt") !== "0",
      showBangla: searchParams.get("showBn") !== "0",
      showInlineBadges:
        searchParams.get("showInlineBadges") !== null
          ? searchParams.get("showInlineBadges") !== "0"
          : legacyShowBadges,
      showLegend:
        searchParams.get("showLegend") !== null
          ? searchParams.get("showLegend") !== "0"
          : legacyShowBadges,
      zebraRows: searchParams.get("zebra") !== "0",
      practiceMode: parsePracticeParam(searchParams.get("practice")),
      customTitle: (searchParams.get("title") || "").trim().slice(0, 80),
    };

    const filters: MasterChartPrintFilterOptions = {
      universities: parseCsvParam(searchParams.get("uni")),
      sessions: parseCsvParam(searchParams.get("session")),
      boards: parseCsvParam(searchParams.get("board")),
      boardYears: parseCsvParam(searchParams.get("boardYear")),
      letterRange: (searchParams.get("letters") || "").trim().slice(0, 5),
      fromRow: parsePositiveIntParam(searchParams.get("from")),
      toRow: parsePositiveIntParam(searchParams.get("to")),
    };

    const formatParam = (searchParams.get("format") || "pdf").toLowerCase();
    const format: "pdf" | "html" | "meta" =
      formatParam === "html" ? "html" : formatParam === "meta" ? "meta" : "pdf";
    const autoPrint = format === "html" && searchParams.get("autoprint") === "1";

    // When scope=ALL, apply row slice across combined sections only if requested per-section
    const sectionFilter: MasterChartPrintFilterOptions =
      scope === "ALL"
        ? { ...filters, fromRow: undefined, toRow: undefined }
        : filters;

    const sections: MasterChartPrintSection[] = [];
    if (scope === "ALL") {
      const allData = await loadAllMasterChartsForPrint(qText);
      const synFiltered = applyMasterChartPrintFilters(allData.synAnt, sectionFilter);
      const spellFiltered = applyMasterChartPrintFilters(allData.spelling, sectionFilter);
      const prepFiltered = applyMasterChartPrintFilters(allData.preposition, sectionFilter);

      if (synFiltered.length > 0) {
        sections.push({
          chartType: "SYN_ANT",
          title: "Synonym & Antonym Master Chart",
          subtitle: "Admission Main, Options & HSC Board Words",
          entries: synFiltered,
        });
      }
      if (spellFiltered.length > 0) {
        sections.push({
          chartType: "SPELLING",
          title: "Correct Spelling Master Chart",
          subtitle: "Frequently Tested University Admission Spellings & Tips",
          entries: spellFiltered,
        });
      }
      if (prepFiltered.length > 0) {
        sections.push({
          chartType: "PREPOSITION",
          title: "Appropriate Prepositions Master Chart",
          subtitle: "High-Yield Preposition Collocations & Meanings",
          entries: prepFiltered,
        });
      }
    } else {
      const chartType = parseChartTypeParam(scope);
      const loaded = await loadMasterChartFiltered({
        chartType,
        part: partParam,
        q: qText,
      });
      const filteredEntries = applyMasterChartPrintFilters(loaded.entries, filters);
      if (filteredEntries.length > 0) {
        sections.push({
          chartType,
          title:
            chartType === "SYN_ANT"
              ? "Synonym & Antonym Master Chart"
              : chartType === "SPELLING"
                ? "Correct Spelling Master Chart"
                : "Appropriate Prepositions Master Chart",
          subtitle:
            chartType === "SYN_ANT"
              ? "Admission Main, Options & HSC Board Words"
              : chartType === "SPELLING"
                ? "Frequently Tested University Admission Spellings & Tips"
                : "High-Yield Preposition Collocations & Meanings",
          entries: filteredEntries,
        });
      }
    }

    const totalCount = sections.reduce((sum, s) => sum + s.entries.length, 0);

    if (format === "meta") {
      return NextResponse.json(
        {
          totalCount,
          estimatedPages: estimateMasterChartPages(
            totalCount,
            orientation,
            style.fontScale,
            style.density
          ),
          sectionCounts: sections.map((s) => ({
            chartType: s.chartType,
            count: s.entries.length,
          })),
        },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    if (totalCount === 0) {
      return NextResponse.json(
        { error: "No matching Master Chart rows found for the selected filters." },
        { status: 400 }
      );
    }

    const filterLabel = buildActiveFilterSummary(
      getBasePartLabel(scope, partParam),
      filters
    );

    const downloadParams = new URLSearchParams(searchParams.toString());
    downloadParams.delete("format");
    downloadParams.delete("autoprint");

    const html = buildMasterChartPdfHtml({
      sections,
      orientation,
      style,
      filterLabel,
      searchQuery: qText || undefined,
      previewMode: format === "html",
      autoPrint,
      downloadPdfUrl: `/api/master-charts/pdf?${downloadParams.toString()}`,
    });

    const hasCustomQuery =
      Boolean(qText) ||
      Boolean(style.customTitle) ||
      (filters.universities?.length || 0) > 0 ||
      (filters.sessions?.length || 0) > 0 ||
      (filters.boards?.length || 0) > 0 ||
      (filters.boardYears?.length || 0) > 0 ||
      Boolean(filters.letterRange) ||
      Boolean(filters.fromRow) ||
      Boolean(filters.toRow);

    if (format === "html") {
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": hasCustomQuery
            ? "no-store"
            : "public, s-maxage=120, stale-while-revalidate=600",
        },
      });
    }

    const headerTitle = style.customTitle
      ? `${style.customTitle} (${totalCount})`
      : scope === "ALL"
        ? `Complete Master Charts (${totalCount})`
        : `${sections[0].title} · ${filterLabel} (${totalCount})`;

    const pdfBuffer = await renderHtmlToPdfBuffer(html, {
      landscape: orientation === "landscape",
      displayHeaderFooter: true,
      headerTemplate: buildMasterChartRunningHeaderHtml(headerTitle, style.theme),
      footerTemplate: buildMasterChartRunningFooterHtml(style.theme),
      margin: resolvePdfPageMargins(style.marginPreset),
      preferCSSPageSize: false,
    });

    const filename = buildMasterChartFilename(scope, partParam, orientation);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": hasCustomQuery
          ? "no-store"
          : "public, s-maxage=300, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("Master Chart PDF generation error:", err);
    return NextResponse.json(
      {
        error: "Could not generate Master Chart PDF. Please try again.",
        detail: err instanceof Error ? err.message : undefined,
      },
      { status: 500 }
    );
  }
}
