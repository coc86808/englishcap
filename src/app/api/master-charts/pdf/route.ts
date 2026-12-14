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
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
  MasterChartPrintSection,
} from "@/lib/masterChartPdfTemplate";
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

function getFilterLabel(scope: MasterChartPrintScope, part: string): string {
  if (scope === "ALL") return "All 3 Charts Combined";
  if (part === "A") return "Part A: Admission Main";
  if (part === "B") return "Part B: Admission Options";
  if (part === "BOARD") return "HSC Board Questions";
  return "All Parts";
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

    const colorMode: MasterChartPrintColorMode =
      (searchParams.get("colorMode") || "").toLowerCase() === "bw" ? "bw" : "color";
    const showBadges = searchParams.get("showBadges") !== "0";
    const format = (searchParams.get("format") || "pdf").toLowerCase() === "html" ? "html" : "pdf";
    const autoPrint = format === "html" && searchParams.get("autoprint") === "1";

    const sections: MasterChartPrintSection[] = [];
    if (scope === "ALL") {
      const allData = await loadAllMasterChartsForPrint(qText);
      if (allData.synAnt.length > 0) {
        sections.push({
          chartType: "SYN_ANT",
          title: "Synonym & Antonym Master Chart",
          subtitle: "Admission Main, Options & HSC Board Words with Exam Highlights",
          entries: allData.synAnt,
        });
      }
      if (allData.spelling.length > 0) {
        sections.push({
          chartType: "SPELLING",
          title: "Correct Spelling Master Chart",
          subtitle: "Frequently Tested University Admission Spellings & Tips",
          entries: allData.spelling,
        });
      }
      if (allData.preposition.length > 0) {
        sections.push({
          chartType: "PREPOSITION",
          title: "Appropriate Prepositions Master Chart",
          subtitle: "High-Yield Preposition Collocations & Meanings",
          entries: allData.preposition,
        });
      }
    } else {
      const chartType = parseChartTypeParam(scope);
      const loaded = await loadMasterChartFiltered({
        chartType,
        part: partParam,
        q: qText,
      });
      if (loaded.entries.length > 0) {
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
              ? "Admission Main, Options & HSC Board Words with Exam Highlights"
              : chartType === "SPELLING"
                ? "Frequently Tested University Admission Spellings & Tips"
                : "High-Yield Preposition Collocations & Meanings",
          entries: loaded.entries,
        });
      }
    }

    const totalCount = sections.reduce((sum, s) => sum + s.entries.length, 0);
    if (totalCount === 0) {
      return NextResponse.json(
        { error: "No matching Master Chart rows found for export." },
        { status: 400 }
      );
    }

    const filterLabel = getFilterLabel(scope, partParam);
    const pdfQuery = new URLSearchParams();
    pdfQuery.set("chart", scope);
    if (partParam !== "ALL") pdfQuery.set("part", partParam);
    if (qText) pdfQuery.set("q", qText);
    pdfQuery.set("orientation", orientation);
    pdfQuery.set("colorMode", colorMode);
    if (!showBadges) pdfQuery.set("showBadges", "0");

    const html = buildMasterChartPdfHtml({
      sections,
      orientation,
      colorMode,
      showBadges,
      filterLabel,
      searchQuery: qText || undefined,
      previewMode: format === "html",
      autoPrint,
      downloadPdfUrl: `/api/master-charts/pdf?${pdfQuery.toString()}`,
    });

    if (format === "html") {
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": qText
            ? "no-store"
            : "public, s-maxage=120, stale-while-revalidate=600",
        },
      });
    }

    const headerTitle =
      scope === "ALL"
        ? `Complete Master Charts (${totalCount})`
        : `${sections[0].title} · ${filterLabel} (${totalCount})`;

    const pdfBuffer = await renderHtmlToPdfBuffer(html, {
      landscape: orientation === "landscape",
      displayHeaderFooter: true,
      headerTemplate: buildMasterChartRunningHeaderHtml(headerTitle, colorMode),
      footerTemplate: buildMasterChartRunningFooterHtml(colorMode),
      margin: {
        top: "14mm",
        right: "9mm",
        bottom: "14mm",
        left: "9mm",
      },
      preferCSSPageSize: false,
    });

    const filename = buildMasterChartFilename(scope, partParam, orientation);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": qText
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
