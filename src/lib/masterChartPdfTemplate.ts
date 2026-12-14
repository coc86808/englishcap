import {
  ChartTermHighlight,
  EnrichedMasterChartEntry,
  MasterChartType,
  splitChartTerms,
} from "@/lib/masterChartEnricher";
import { buildEmbeddedFontCss, escapeHtml } from "@/lib/pdfTemplate";
import {
  buildMasterChartFilename,
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
} from "@/lib/pdfLayout";

export { buildMasterChartFilename };
export type {
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
};

export interface MasterChartPrintSection {
  chartType: MasterChartType;
  title: string;
  subtitle: string;
  entries: EnrichedMasterChartEntry[];
}

export interface BuildMasterChartPdfHtmlOptions {
  sections: MasterChartPrintSection[];
  orientation: MasterChartPrintOrientation;
  colorMode: MasterChartPrintColorMode;
  showBadges: boolean;
  filterLabel: string;
  searchQuery?: string;
  generatedDate?: string;
  previewMode?: boolean;
  autoPrint?: boolean;
  downloadPdfUrl?: string;
}

export function buildMasterChartRunningHeaderHtml(
  title: string,
  colorMode: MasterChartPrintColorMode
): string {
  const isBw = colorMode === "bw";
  const accent = isBw ? "#111111" : "#1E6F3F";
  const muted = isBw ? "#4A4A4A" : "#5B6660";
  const border = isBw ? "#CCCCCC" : "#DCE6DF";

  return `<div style="width:100%;padding:0 9mm 2mm;font-family:'Plus Jakarta Sans','Hind Siliguri',Arial,sans-serif;font-size:8px;color:${muted};display:flex;align-items:center;justify-content:space-between;border-bottom:0.5pt solid ${border};box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
  <span style="font-weight:700;color:${accent};letter-spacing:0.03em;">ENGLISHCAP · HSC &amp; ADMISSION STUDY CHART</span>
  <span style="font-weight:600;color:${isBw ? "#222222" : "#2D3A33"};">${escapeHtml(title)}</span>
</div>`;
}

export function buildMasterChartRunningFooterHtml(
  colorMode: MasterChartPrintColorMode
): string {
  const isBw = colorMode === "bw";
  const muted = isBw ? "#4A4A4A" : "#5B6660";
  const border = isBw ? "#CCCCCC" : "#DCE6DF";

  return `<div style="width:100%;padding:2mm 9mm 0;font-family:'Plus Jakarta Sans','Hind Siliguri',Arial,sans-serif;font-size:8px;color:${muted};display:flex;align-items:center;justify-content:space-between;border-top:0.5pt solid ${border};box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
  <span>EnglishCap · Printable Study Sheet (englishcap.vercel.app)</span>
  <span style="font-weight:600;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
</div>`;
}

function renderSynAntTermsHtml(
  text: string,
  highlights: ChartTermHighlight[] | undefined
): string {
  const terms = splitChartTerms(text);
  if (terms.length === 0) return `<span class="muted-dash">—</span>`;

  const hiMap = new Map<string, ChartTermHighlight>();
  for (const h of highlights || []) {
    hiMap.set(h.term.trim().toLowerCase(), h);
  }

  return terms
    .map((term, idx) => {
      const hi = hiMap.get(term.trim().toLowerCase());
      const comma = idx < terms.length - 1 ? `<span class="term-comma">, </span>` : "";
      if (!hi) {
        return `<span class="term-plain">${escapeHtml(term)}</span>${comma}`;
      }
      const cls = hi.kind === "direct" ? "term-direct" : "term-also";
      return `<span class="${cls}">${escapeHtml(term)}</span>${comma}`;
    })
    .join("");
}

function renderSynAntSection(
  section: MasterChartPrintSection,
  showBadges: boolean
): string {
  const rowsHtml = section.entries
    .map((entry) => {
      const isBoardRow = entry.part === "BOARD";
      const rowCode = isBoardRow
        ? `HSC-${entry.rowNumber}`
        : `${entry.part}-${entry.rowNumber}`;

      const headwordHtml = entry.headwordCameAtAdmission
        ? `<span class="kw-head-adm">${escapeHtml(entry.word)}</span>`
        : `<span class="kw-head-plain">${escapeHtml(entry.word)}</span>`;

      const hscTagHtml =
        showBadges && entry.boardBadges.length > 0
          ? `<div class="head-tags"><span class="tag-hsc-board">HSC BOARD</span></div>`
          : "";

      const synTerms = renderSynAntTermsHtml(entry.synonymsText, entry.synTermHighlights);
      const synSubBadges =
        showBadges && (entry.synBadges.length > 0 || entry.boardSynBadges.length > 0)
          ? `<div class="cell-badges">${entry.synBadges
              .map((b) => `<span class="pill-adm">Syn: ${escapeHtml(b)}</span>`)
              .join("")}${entry.boardSynBadges
              .map(
                (b) => `<span class="pill-board">Syn: ${escapeHtml(b.label)}</span>`
              )
              .join("")}</div>`
          : "";

      const antTerms = renderSynAntTermsHtml(entry.antonymsText, entry.antTermHighlights);
      const antSubBadges =
        showBadges && (entry.antBadges.length > 0 || entry.boardAntBadges.length > 0)
          ? `<div class="cell-badges">${entry.antBadges
              .map((b) => `<span class="pill-adm">Ant: ${escapeHtml(b)}</span>`)
              .join("")}${entry.boardAntBadges
              .map(
                (b) => `<span class="pill-board">Ant: ${escapeHtml(b.label)}</span>`
              )
              .join("")}</div>`
          : "";

      const primaryAdmBadge = entry.examBadges[0] || entry.headwordAdmissionBadges[0];
      const extraBoardCount = Math.max(0, entry.boardBadges.length - 2);
      const examCellHtml = showBadges
        ? `<td class="col-exam">
            <div class="exam-stack">
              ${primaryAdmBadge ? `<span class="pill-adm">${escapeHtml(primaryAdmBadge)}</span>` : ""}
              ${entry.boardBadges
                .slice(0, 2)
                .map((b) => `<span class="pill-board">${escapeHtml(b.label)}</span>`)
                .join("")}
              ${
                extraBoardCount > 0
                  ? `<span class="pill-board">+${extraBoardCount} Board</span>`
                  : ""
              }
              ${
                !primaryAdmBadge && entry.boardBadges.length === 0
                  ? `<span class="muted-dash">—</span>`
                  : ""
              }
            </div>
          </td>`
        : "";

      return `<tr>
        <td class="col-num ${isBoardRow ? "num-board" : ""}">${escapeHtml(rowCode)}</td>
        <td class="col-word">${headwordHtml}${hscTagHtml}</td>
        <td class="col-syn">${synTerms}${synSubBadges}</td>
        <td class="col-ant">${antTerms}${antSubBadges}</td>
        <td class="col-bn bn-text">${escapeHtml(entry.banglaMeaning || "—")}</td>
        ${examCellHtml}
      </tr>`;
    })
    .join("");

  const colgroup = showBadges
    ? `<colgroup>
        <col style="width:7%;" />
        <col style="width:15%;" />
        <col style="width:25%;" />
        <col style="width:24%;" />
        <col style="width:16%;" />
        <col style="width:13%;" />
      </colgroup>`
    : `<colgroup>
        <col style="width:7%;" />
        <col style="width:16%;" />
        <col style="width:30%;" />
        <col style="width:29%;" />
        <col style="width:18%;" />
      </colgroup>`;

  return `<table class="chart-table">
    ${colgroup}
    <thead>
      <tr>
        <th>#</th>
        <th>Word</th>
        <th>Synonyms</th>
        <th>Antonyms</th>
        <th class="bn-text">বাংলা অর্থ</th>
        ${showBadges ? "<th>Exam Tags</th>" : ""}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

function renderSpellingSection(
  section: MasterChartPrintSection,
  showBadges: boolean
): string {
  const rowsHtml = section.entries
    .map((entry) => {
      const rowCode = `${entry.part}-${entry.rowNumber}`;
      const examCell = showBadges
        ? `<td class="col-exam">
            <div class="exam-stack">
              ${
                entry.examBadges.length > 0
                  ? entry.examBadges
                      .map((b) => `<span class="pill-adm">${escapeHtml(b)}</span>`)
                      .join("")
                  : `<span class="muted-dash">—</span>`
              }
            </div>
          </td>`
        : "";

      return `<tr>
        <td class="col-num">${escapeHtml(rowCode)}</td>
        <td class="col-word"><span class="kw-spell">${escapeHtml(entry.word)}</span></td>
        <td>${escapeHtml(entry.tipOrUsage || "—")}</td>
        <td class="col-bn bn-text">${escapeHtml(entry.banglaMeaning || "—")}</td>
        ${examCell}
      </tr>`;
    })
    .join("");

  const colgroup = showBadges
    ? `<colgroup>
        <col style="width:7%;" />
        <col style="width:19%;" />
        <col style="width:32%;" />
        <col style="width:22%;" />
        <col style="width:20%;" />
      </colgroup>`
    : `<colgroup>
        <col style="width:8%;" />
        <col style="width:23%;" />
        <col style="width:41%;" />
        <col style="width:28%;" />
      </colgroup>`;

  return `<table class="chart-table">
    ${colgroup}
    <thead>
      <tr>
        <th>#</th>
        <th>Correct Spelling</th>
        <th>Spelling Tip / Tricky Spot</th>
        <th class="bn-text">বাংলা অর্থ</th>
        ${showBadges ? "<th>Exam</th>" : ""}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

function renderPrepositionSection(
  section: MasterChartPrintSection,
  showBadges: boolean
): string {
  const rowsHtml = section.entries
    .map((entry) => {
      const examCell = showBadges
        ? `<td class="col-exam">
            <div class="exam-stack">
              ${
                entry.examBadges.length > 0
                  ? entry.examBadges
                      .map((b) => `<span class="pill-adm">${escapeHtml(b)}</span>`)
                      .join("")
                  : `<span class="muted-dash">—</span>`
              }
            </div>
          </td>`
        : "";

      return `<tr>
        <td class="col-num">${entry.rowNumber}</td>
        <td class="col-word"><span class="kw-head-plain">${escapeHtml(entry.word)}</span></td>
        <td>${escapeHtml(entry.tipOrUsage || "—")}</td>
        ${examCell}
      </tr>`;
    })
    .join("");

  const colgroup = showBadges
    ? `<colgroup>
        <col style="width:8%;" />
        <col style="width:26%;" />
        <col style="width:40%;" />
        <col style="width:26%;" />
      </colgroup>`
    : `<colgroup>
        <col style="width:9%;" />
        <col style="width:33%;" />
        <col style="width:58%;" />
      </colgroup>`;

  return `<table class="chart-table">
    ${colgroup}
    <thead>
      <tr>
        <th>#</th>
        <th>Appropriate Preposition</th>
        <th>Meaning / Usage</th>
        ${showBadges ? "<th>University &amp; Session</th>" : ""}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`;
}

export function buildMasterChartPdfHtml(
  options: BuildMasterChartPdfHtmlOptions
): string {
  const {
    sections,
    orientation,
    colorMode,
    showBadges,
    filterLabel,
    searchQuery,
    generatedDate = new Date().toISOString().slice(0, 10),
    previewMode = false,
    autoPrint = false,
    downloadPdfUrl = "",
  } = options;

  const isBw = colorMode === "bw";
  const fontCss = buildEmbeddedFontCss();
  const totalRows = sections.reduce((sum, s) => sum + s.entries.length, 0);
  const pageTitle =
    sections.length === 1
      ? `${sections[0].title} — EnglishCap Study Sheet`
      : "Complete HSC & Admission Master Charts — EnglishCap Study Sheet";

  const logoFillStart = isBw ? "#1A1A1A" : "#1E6F3F";
  const logoFillEnd = isBw ? "#111111" : "#114224";
  const tasselStroke = isBw ? "#D4D4D4" : "#E07A48";

  const sheetMaxWidth = orientation === "landscape" ? "277mm" : "192mm";
  const hasSynAnt = sections.some((s) => s.chartType === "SYN_ANT");

  const sectionsHtml = sections
    .map((sec, idx) => {
      const breakClass = idx > 0 ? " section-break" : "";
      const tableHtml =
        sec.chartType === "SYN_ANT"
          ? renderSynAntSection(sec, showBadges)
          : sec.chartType === "SPELLING"
            ? renderSpellingSection(sec, showBadges)
            : renderPrepositionSection(sec, showBadges);

      return `<section class="chart-section${breakClass}">
        ${
          sections.length > 1 || idx > 0
            ? `<div class="section-banner">
                <div>
                  <h2 class="section-heading">${escapeHtml(sec.title)}</h2>
                  <p class="section-sub">${escapeHtml(sec.subtitle)}</p>
                </div>
                <span class="meta-chip">${sec.entries.length} entries</span>
              </div>`
            : ""
        }
        ${tableHtml}
      </section>`;
    })
    .join("");

  const legendHtml =
    hasSynAnt && showBadges
      ? `<div class="legend-strip">
          <span class="legend-item"><span class="sw sw-direct"></span>Came at Admission (Exact Answer)</span>
          <span class="legend-item"><span class="sw sw-also"></span>Also Asked in Admission</span>
          <span class="legend-item"><span class="sw sw-board"></span>HSC Board Question</span>
        </div>`
      : "";

  const toolbarHtml = previewMode
    ? `<div class="no-print toolbar-bar">
        <div class="toolbar-inner">
          <div class="toolbar-title">
            <strong>EnglishCap Study Print Preview</strong>
            <span>${escapeHtml(filterLabel)} · ${totalRows} rows · A4 ${
              orientation === "landscape" ? "Landscape" : "Portrait"
            } · ${isBw ? "Black & White" : "Color"}</span>
          </div>
          <div class="toolbar-actions">
            <button type="button" class="tb-btn tb-btn-primary" onclick="window.print()">Print Now (Ctrl+P)</button>
            ${
              downloadPdfUrl
                ? `<a href="${escapeHtml(downloadPdfUrl)}" class="tb-btn tb-btn-secondary">Download PDF</a>`
                : ""
            }
            <button type="button" class="tb-btn tb-btn-ghost" onclick="window.close()">Close</button>
          </div>
        </div>
      </div>`
    : "";

  const autoPrintScript =
    previewMode && autoPrint
      ? `<script>
window.addEventListener("load", function () {
  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(function () {
    setTimeout(function () { window.print(); }, 180);
  });
});
</script>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(pageTitle)}</title>
<style>
${fontCss}

@page {
  size: A4 ${orientation};
  margin: 12mm 9mm;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: 'Plus Jakarta Sans', 'Hind Siliguri', Arial, sans-serif;
  color: ${isBw ? "#111111" : "#1A221D"};
  background: ${previewMode ? (isBw ? "#EDEDED" : "#EAEFE9") : "#FFFFFF"};
  font-size: 8.4pt;
  line-height: 1.38;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

.bn-text {
  font-family: 'Hind Siliguri', 'Plus Jakarta Sans', Arial, sans-serif;
}

.sheet-shell {
  width: 100%;
  ${
    previewMode
      ? `max-width: ${sheetMaxWidth}; margin: 16px auto 28px; background: #FFFFFF; padding: 9mm 10mm; border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);`
      : "padding: 0;"
  }
}

.doc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 3.5mm;
  margin-bottom: 3.5mm;
  border-bottom: 1.4pt solid ${isBw ? "#111111" : "#1E6F3F"};
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 8px;
}

.brand-title {
  font-size: 13.5pt;
  font-weight: 700;
  color: ${isBw ? "#111111" : "#14532D"};
  line-height: 1.15;
}

.brand-sub {
  font-size: 8.2pt;
  color: ${isBw ? "#444444" : "#4A5A51"};
  margin-top: 1.5px;
}

.meta-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
}

.meta-chip {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 7.2pt;
  font-weight: 600;
  background: ${isBw ? "#F4F4F4" : "#EFF6F1"};
  border: 0.6pt solid ${isBw ? "#999999" : "#B8D4C2"};
  color: ${isBw ? "#111111" : "#14532D"};
}

.legend-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 3.5mm;
  padding: 2.2mm 3mm;
  border-radius: 5px;
  background: ${isBw ? "#F8F8F8" : "#F6F9F7"};
  border: 0.5pt solid ${isBw ? "#CCCCCC" : "#DAE5DD"};
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 7.4pt;
  font-weight: 600;
  color: ${isBw ? "#222222" : "#35453C"};
}

.sw {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.sw-direct {
  background: ${isBw ? "#E5E5E5" : "#FEF3C7"};
  border: 1pt solid ${isBw ? "#111111" : "#D97706"};
}

.sw-also {
  background: ${isBw ? "#FFFFFF" : "#EFF6FF"};
  border: 1pt dashed ${isBw ? "#333333" : "#2563EB"};
}

.sw-board {
  background: ${isBw ? "#FFFFFF" : "#FEF2F2"};
  border: 1pt solid ${isBw ? "#555555" : "#DC2626"};
}

.chart-section {
  width: 100%;
}

.section-break {
  page-break-before: always;
  break-before: page;
}

.section-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 2.8mm;
  padding: 2.2mm 3mm;
  border-radius: 5px;
  background: ${isBw ? "#F2F2F2" : "#EDF5F0"};
  border-left: 2.5pt solid ${isBw ? "#111111" : "#1E6F3F"};
}

.section-heading {
  font-size: 10.5pt;
  font-weight: 700;
  color: ${isBw ? "#111111" : "#14532D"};
}

.section-sub {
  font-size: 7.5pt;
  color: ${isBw ? "#444444" : "#4A5A51"};
}

.chart-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}

.chart-table thead {
  display: table-header-group;
}

.chart-table th {
  text-align: left;
  padding: 2.2mm 2mm;
  font-size: 7.2pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  background: ${isBw ? "#EAEAEA" : "#14532D"};
  color: ${isBw ? "#111111" : "#FFFFFF"};
  border: 0.5pt solid ${isBw ? "#888888" : "#14532D"};
  vertical-align: middle;
}

.chart-table td {
  padding: 1.9mm 2mm;
  border: 0.45pt solid ${isBw ? "#C7C7C7" : "#D6E0D9"};
  vertical-align: top;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-size: 8.1pt;
}

.chart-table tbody tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

.chart-table tbody tr:nth-child(even) {
  background: ${isBw ? "#FAFAFA" : "#FAFDFB"};
}

.col-num {
  font-family: 'JetBrains Mono', monospace;
  font-size: 7.3pt;
  font-weight: 600;
  color: ${isBw ? "#333333" : "#5A6860"};
  white-space: nowrap;
}

.num-board {
  color: ${isBw ? "#111111" : "#B91C1C"};
  font-weight: 700;
}

.kw-head-adm {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 4px;
  font-weight: 700;
  font-size: 8.5pt;
  background: ${isBw ? "#EDEDED" : "#FEF3C7"};
  border: ${isBw ? "0.9pt solid #111111" : "0.7pt solid #F59E0B"};
  color: ${isBw ? "#111111" : "#92400E"};
}

.kw-head-plain {
  font-weight: 700;
  font-size: 8.5pt;
  color: ${isBw ? "#111111" : "#14532D"};
}

.kw-spell {
  font-weight: 700;
  font-size: 8.6pt;
  color: ${isBw ? "#111111" : "#1D4ED8"};
}

.head-tags {
  margin-top: 2px;
}

.tag-hsc-board {
  display: inline-block;
  padding: 0.5px 5px;
  border-radius: 999px;
  font-size: 6.2pt;
  font-weight: 700;
  letter-spacing: 0.02em;
  background: ${isBw ? "#FFFFFF" : "#FEF2F2"};
  border: 0.6pt solid ${isBw ? "#333333" : "#FCA5A5"};
  color: ${isBw ? "#111111" : "#B91C1C"};
}

.term-direct {
  display: inline-block;
  padding: 0.5px 4.5px;
  border-radius: 3px;
  font-weight: 700;
  background: ${isBw ? "#E8E8E8" : "#FEF3C7"};
  border: ${isBw ? "0.8pt solid #111111" : "0.6pt solid #F59E0B"};
  color: ${isBw ? "#111111" : "#92400E"};
}

.term-also {
  display: inline-block;
  padding: 0.5px 4px;
  border-radius: 3px;
  font-weight: 600;
  background: ${isBw ? "#FFFFFF" : "#EFF6FF"};
  border: ${isBw ? "0.7pt dashed #333333" : "0.6pt dashed #60A5FA"};
  color: ${isBw ? "#111111" : "#1D4ED8"};
}

.cell-badges {
  margin-top: 2.5px;
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.exam-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.pill-adm {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 6.4pt;
  font-weight: 600;
  background: ${isBw ? "#F3F3F3" : "#EDF5F0"};
  border: 0.5pt solid ${isBw ? "#666666" : "#B4D3C0"};
  color: ${isBw ? "#111111" : "#14532D"};
}

.pill-board {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 999px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 6.4pt;
  font-weight: 600;
  background: ${isBw ? "#FFFFFF" : "#FEF2F2"};
  border: 0.5pt solid ${isBw ? "#444444" : "#FCA5A5"};
  color: ${isBw ? "#111111" : "#B91C1C"};
}

.col-bn {
  font-size: 8.2pt;
  font-weight: 500;
  color: ${isBw ? "#111111" : "#1D2C24"};
}

.muted-dash {
  color: #888888;
}

.toolbar-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: #14221B;
  color: #F4F7F5;
  padding: 10px 16px;
  border-bottom: 1px solid #2A3F33;
}

.toolbar-inner {
  max-width: ${sheetMaxWidth};
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.toolbar-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.86rem;
}

.toolbar-title span {
  font-size: 0.76rem;
  color: #B4C6BB;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 14px;
  border-radius: 7px;
  font-family: 'Plus Jakarta Sans', Arial, sans-serif;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid transparent;
}

.tb-btn-primary {
  background: #22C55E;
  color: #0B1912;
}

.tb-btn-secondary {
  background: #24382D;
  color: #ECFDF5;
  border-color: #3D5B49;
}

.tb-btn-ghost {
  background: transparent;
  color: #D2DFD7;
  border-color: #3D5B49;
}

@media print {
  .no-print {
    display: none !important;
  }
  body {
    background: #FFFFFF !important;
  }
  .sheet-shell {
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    max-width: none !important;
  }
}
</style>
</head>
<body>
${toolbarHtml}
<main class="sheet-shell">
  <header class="doc-header">
    <div class="brand-lockup">
      <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="${logoFillStart}"/>
        <path d="M12 25L32 15L52 25L32 35L12 25Z" fill="#FFFFFF"/>
        <path d="M21 30V41C21 44 26 47 32 47C38 47 43 44 43 41V30L32 35.5L21 30Z" fill="#DCEFE3"/>
        <path d="M50 26V39" stroke="${tasselStroke}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="50" cy="41.5" r="2.6" fill="${tasselStroke}"/>
        <rect x="0" y="0" width="64" height="64" rx="14" stroke="${logoFillEnd}" stroke-opacity="0.2"/>
      </svg>
      <div>
        <div class="brand-title">EnglishCap · ${escapeHtml(
          sections.length === 1 ? sections[0].title : "Complete Master Study Charts"
        )}</div>
        <div class="brand-sub">${escapeHtml(
          sections.length === 1
            ? sections[0].subtitle
            : "Synonym & Antonym, Spelling & Appropriate Prepositions — Study Edition"
        )}</div>
      </div>
    </div>
    <div class="meta-chips">
      <span class="meta-chip">${escapeHtml(filterLabel)}</span>
      <span class="meta-chip">${totalRows} entries</span>
      ${
        searchQuery
          ? `<span class="meta-chip">Filter: "${escapeHtml(searchQuery)}"</span>`
          : ""
      }
      <span class="meta-chip">${escapeHtml(generatedDate)}</span>
    </div>
  </header>
  ${legendHtml}
  ${sectionsHtml}
</main>
${autoPrintScript}
</body>
</html>`;
}
