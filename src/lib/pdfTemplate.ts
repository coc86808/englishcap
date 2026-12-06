import fs from "fs";
import path from "path";

export type PrintLayout = "FOLD" | "DUPLEX";

export interface PdfFlashcard {
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  englishMeaning?: string;
  banglaMeaning?: string;
  synonyms?: string[];
  antonyms?: string[];
  exampleSentence?: string;
}

export interface PackingSlipInfo {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  district: string;
  address: string;
  deliveryNote?: string;
  paymentMethod: string;
  paymentVerified: boolean;
  totalBdt: number;
  cardCount: number;
  printLayout: PrintLayout;
  createdAt?: string;
}

export interface DuplexSheetPair {
  sheetNumber: number;
  frontSlots: Array<{ card: PdfFlashcard; index: number } | null>;
  backSlots: Array<{ card: PdfFlashcard; index: number } | null>;
}

export function escapeHtml(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Cut-and-Fold A4: 4 horizontal strips per page.
 */
export function paginateFoldCards(
  cards: PdfFlashcard[]
): Array<Array<{ card: PdfFlashcard; index: number }>> {
  const pages: Array<Array<{ card: PdfFlashcard; index: number }>> = [];
  for (let i = 0; i < cards.length; i += 4) {
    const chunk = cards.slice(i, i + 4).map((card, offset) => ({
      card,
      index: i + offset + 1,
    }));
    pages.push(chunk);
  }
  return pages;
}

/**
 * Double-Sided Duplex A4: 8 cards per double-sided sheet (2 cols x 4 rows).
 * Odd page (Front): [1|2], [3|4], [5|6], [7|8]
 * Even page (Back, mirrored horizontally for Flip on Long Edge):
 *   [2|1], [4|3], [6|5], [8|7]
 * Partial pages preserve null placeholder slots so alignment never shifts.
 */
export function paginateDuplexSheets(cards: PdfFlashcard[]): DuplexSheetPair[] {
  const sheets: DuplexSheetPair[] = [];
  for (let i = 0; i < cards.length; i += 8) {
    const frontSlots: Array<{ card: PdfFlashcard; index: number } | null> = [];
    for (let slot = 0; slot < 8; slot++) {
      const cardIdx = i + slot;
      if (cardIdx < cards.length) {
        frontSlots.push({ card: cards[cardIdx], index: cardIdx + 1 });
      } else {
        frontSlots.push(null);
      }
    }

    // Mirror each 2-column row horizontally: [0,1] -> [1,0], [2,3] -> [3,2], etc.
    const backSlots: Array<{ card: PdfFlashcard; index: number } | null> = [];
    for (let row = 0; row < 4; row++) {
      const left = frontSlots[row * 2];
      const right = frontSlots[row * 2 + 1];
      backSlots.push(right, left);
    }

    sheets.push({
      sheetNumber: sheets.length + 1,
      frontSlots,
      backSlots,
    });
  }
  return sheets;
}

function loadFontDataUri(relPath: string): string | null {
  try {
    const fullPath = path.join(process.cwd(), "node_modules", relPath);
    if (!fs.existsSync(fullPath)) return null;
    const buf = fs.readFileSync(fullPath);
    return `data:font/woff2;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

const UNICODE_RANGE_BENGALI =
  "U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC,U+A8F1";
const UNICODE_RANGE_LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const UNICODE_RANGE_LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

let cachedFontCss: string | null = null;

function buildEmbeddedFontCss(): string {
  if (cachedFontCss) return cachedFontCss;

  const specs = [
    {
      family: "Plus Jakarta Sans",
      weight: 400,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2",
    },
    {
      family: "Plus Jakarta Sans",
      weight: 600,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2",
    },
    {
      family: "Plus Jakarta Sans",
      weight: 700,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 400,
      unicodeRange: UNICODE_RANGE_BENGALI,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-bengali-400-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 500,
      unicodeRange: UNICODE_RANGE_BENGALI,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-bengali-500-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 600,
      unicodeRange: UNICODE_RANGE_BENGALI,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-bengali-600-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 700,
      unicodeRange: UNICODE_RANGE_BENGALI,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-bengali-700-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 400,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-latin-400-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 600,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-latin-600-normal.woff2",
    },
    {
      family: "Hind Siliguri",
      weight: 700,
      unicodeRange: UNICODE_RANGE_LATIN,
      file: "@fontsource/hind-siliguri/files/hind-siliguri-latin-700-normal.woff2",
    },
    {
      family: "JetBrains Mono",
      weight: 500,
      unicodeRange: `${UNICODE_RANGE_LATIN_EXT},${UNICODE_RANGE_LATIN}`,
      file: "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2",
    },
  ];

  const rules: string[] = [];
  for (const s of specs) {
    const uri = loadFontDataUri(s.file);
    if (uri) {
      rules.push(`@font-face {
  font-family: '${s.family}';
  font-style: normal;
  font-weight: ${s.weight};
  font-display: block;
  src: url('${uri}') format('woff2');
  unicode-range: ${s.unicodeRange};
}`);
    }
  }
  const result = rules.join("\n");
  if (result.length > 0) {
    cachedFontCss = result;
  }
  return result;
}

function renderCardFrontInner(card: PdfFlashcard, index: number): string {
  const pos = card.partOfSpeech ? `<span class="pos-badge">${escapeHtml(card.partOfSpeech)}</span>` : "";
  const ipa = card.phonetic ? `<div class="ipa">${escapeHtml(card.phonetic)}</div>` : "";
  return `
    <div class="card-top">
      <span class="brand-mark">EnglishCap</span>
      <span class="card-num">#${String(index).padStart(2, "0")}</span>
    </div>
    <div class="front-center">
      <div class="word-title">${escapeHtml(card.word)}</div>
      ${ipa}
      ${pos}
    </div>
    <div class="card-foot-hint">ইংলিশক্যাপ · HSC Vocabulary</div>
  `;
}

function renderCardBackInner(card: PdfFlashcard, index: number): string {
  const bn = card.banglaMeaning || "—";
  const syns = (card.synonyms || []).slice(0, 5).join(", ");
  const ants = (card.antonyms || []).slice(0, 5).join(", ");
  const ex = card.exampleSentence || "";
  return `
    <div class="card-top">
      <span class="back-word-mini">${escapeHtml(card.word)}</span>
      <span class="card-num">#${String(index).padStart(2, "0")}</span>
    </div>
    <div class="bn-meaning">${escapeHtml(bn)}</div>
    ${
      syns
        ? `<div class="meta-row"><span class="meta-label">Syn:</span> <span class="meta-val">${escapeHtml(syns)}</span></div>`
        : ""
    }
    ${
      ants
        ? `<div class="meta-row"><span class="meta-label ant-label">Ant:</span> <span class="meta-val">${escapeHtml(ants)}</span></div>`
        : ""
    }
    ${ex ? `<div class="example-box">“${escapeHtml(ex)}”</div>` : ""}
  `;
}

function renderPackingSlipPage(slip: PackingSlipInfo): string {
  const paidBadge =
    slip.paymentMethod === "COD"
      ? `Cash on Delivery (Collect ৳${slip.totalBdt})`
      : slip.paymentVerified
      ? `${escapeHtml(slip.paymentMethod)} · PAID & VERIFIED`
      : `${escapeHtml(slip.paymentMethod)} · PENDING VERIFICATION`;

  return `
  <section class="page packing-page">
    <div class="slip-header">
      <div>
        <div class="slip-brand">EnglishCap <span>ইংলিশক্যাপ</span></div>
        <div class="slip-sub">Order Packing Slip &amp; Print Job Sheet</div>
      </div>
      <div class="slip-code">${escapeHtml(slip.orderCode)}</div>
    </div>

    <div class="slip-grid">
      <div class="slip-box">
        <div class="slip-box-title">Recipient &amp; Delivery Address</div>
        <div class="slip-line"><strong>Name:</strong> ${escapeHtml(slip.customerName)}</div>
        <div class="slip-line"><strong>Phone:</strong> <span class="mono">${escapeHtml(slip.customerPhone)}</span></div>
        <div class="slip-line"><strong>Zone:</strong> ${slip.deliveryZone === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"} (${escapeHtml(slip.district)})</div>
        <div class="slip-line"><strong>Address:</strong> ${escapeHtml(slip.address)}</div>
        ${slip.deliveryNote ? `<div class="slip-line"><strong>Note:</strong> ${escapeHtml(slip.deliveryNote)}</div>` : ""}
      </div>

      <div class="slip-box">
        <div class="slip-box-title">Print &amp; Payment Summary</div>
        <div class="slip-line"><strong>Total Cards:</strong> ${slip.cardCount} cards</div>
        <div class="slip-line"><strong>Print Layout:</strong> ${slip.printLayout === "DUPLEX" ? "Double-Sided Duplex A4 (8/sheet)" : "Cut-and-Fold A4 (4/page)"}</div>
        <div class="slip-line"><strong>Payment:</strong> ${paidBadge}</div>
        <div class="slip-line"><strong>Order Total:</strong> <span class="mono">৳${slip.totalBdt}</span></div>
        ${slip.createdAt ? `<div class="slip-line"><strong>Order Date:</strong> ${escapeHtml(slip.createdAt)}</div>` : ""}
      </div>
    </div>

    <div class="slip-checklist">
      <div class="slip-box-title">Production Checklist</div>
      <div class="check-row">☐ Verify card count (${slip.cardCount} cards) &amp; Bangla font clarity</div>
      <div class="check-row">☐ Cut cleanly along dashed guides &amp; bundle with EnglishCap sleeve</div>
      <div class="check-row">☐ Confirm recipient phone before courier dispatch</div>
    </div>
  </section>
  `;
}

export function buildFlashcardPdfHtml(options: {
  cards: PdfFlashcard[];
  layout: PrintLayout;
  deckTitle?: string;
  packingSlip?: PackingSlipInfo | null;
}): string {
  const { cards, layout, deckTitle = "EnglishCap Flashcards", packingSlip = null } = options;
  const fontCss = buildEmbeddedFontCss();
  const orderTag = packingSlip
    ? `${escapeHtml(packingSlip.orderCode)} · ${escapeHtml(packingSlip.customerName)}`
    : escapeHtml(deckTitle);

  const pagesHtml: string[] = [];
  if (packingSlip) {
    pagesHtml.push(renderPackingSlipPage(packingSlip));
  }

  if (layout === "FOLD") {
    const pages = paginateFoldCards(cards);
    pages.forEach((pageCards, pIdx) => {
      const strips = pageCards
        .map(
          ({ card, index }) => `
        <div class="fold-strip">
          <div class="fold-half fold-front">
            ${renderCardFrontInner(card, index)}
          </div>
          <div class="fold-crease">
            <span>FOLD HERE / এখানে ভাঁজ করুন</span>
          </div>
          <div class="fold-half fold-back">
            ${renderCardBackInner(card, index)}
          </div>
        </div>`
        )
        .join("");

      pagesHtml.push(`
      <section class="page fold-page">
        <div class="sheet-meta">
          <span>${orderTag}</span>
          <span>Cut-and-Fold A4 · 100% Actual Size · Page ${pIdx + 1}/${pages.length}</span>
        </div>
        <div class="fold-stack">
          ${strips}
        </div>
      </section>`);
    });
  } else {
    const sheets = paginateDuplexSheets(cards);
    sheets.forEach((sheet) => {
      const frontCells = sheet.frontSlots
        .map((slot) =>
          slot
            ? `<div class="duplex-card duplex-front" data-card-index="${slot.index}">
                <span class="crop tl"></span><span class="crop tr"></span><span class="crop bl"></span><span class="crop br"></span>
                ${renderCardFrontInner(slot.card, slot.index)}
              </div>`
            : `<div class="duplex-card duplex-empty" data-card-index="empty"></div>`
        )
        .join("");

      const backCells = sheet.backSlots
        .map((slot) =>
          slot
            ? `<div class="duplex-card duplex-back" data-card-index="${slot.index}">
                <span class="crop tl"></span><span class="crop tr"></span><span class="crop bl"></span><span class="crop br"></span>
                ${renderCardBackInner(slot.card, slot.index)}
              </div>`
            : `<div class="duplex-card duplex-empty" data-card-index="empty"></div>`
        )
        .join("");

      pagesHtml.push(`
      <section class="page duplex-page duplex-odd" data-sheet="${sheet.sheetNumber}" data-side="front">
        <div class="sheet-meta">
          <span>${orderTag} · Sheet ${sheet.sheetNumber} (FRONT)</span>
          <span>A4 · 100% Actual Size · Flip on Long Edge</span>
        </div>
        <div class="duplex-grid">${frontCells}</div>
      </section>
      <section class="page duplex-page duplex-even" data-sheet="${sheet.sheetNumber}" data-side="back">
        <div class="sheet-meta">
          <span>${orderTag} · Sheet ${sheet.sheetNumber} (BACK — MIRRORED)</span>
          <span>A4 · 100% Actual Size · Flip on Long Edge</span>
        </div>
        <div class="duplex-grid">${backCells}</div>
      </section>`);
    });
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(deckTitle)}</title>
<style>
${fontCss}
@page {
  size: A4 portrait;
  margin: 0;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
body {
  font-family: 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif;
  color: #1A211E;
  background: #FFFFFF;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.mono {
  font-family: 'JetBrains Mono', monospace;
}
.page {
  width: 210mm;
  height: 297mm;
  padding: 10mm;
  position: relative;
  page-break-after: always;
  break-after: page;
  overflow: hidden;
  background: #FFFFFF;
}
.page:last-child {
  page-break-after: auto;
  break-after: auto;
}
.sheet-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 7.5pt;
  color: #5E6A64;
  margin-bottom: 3mm;
  font-family: 'JetBrains Mono', 'Hind Siliguri', sans-serif;
}

/* Cut-and-Fold A4: 4 strips of 190mm x 66mm */
.fold-stack {
  display: flex;
  flex-direction: column;
  gap: 2.5mm;
}
.fold-strip {
  width: 190mm;
  height: 66mm;
  border: 0.4mm dashed #B8521A;
  border-radius: 2mm;
  display: flex;
  position: relative;
  background: #FFFFFF;
  overflow: hidden;
}
.fold-half {
  width: 95mm;
  height: 66mm;
  padding: 4.5mm 5.5mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.fold-front {
  background: #FAF8F3;
}
.fold-back {
  background: #FFFFFF;
}
.fold-crease {
  position: absolute;
  left: 95mm;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 0.45mm dotted #B8521A;
  display: flex;
  align-items: center;
  justify-content: center;
}
.fold-crease span {
  position: absolute;
  transform: rotate(-90deg);
  white-space: nowrap;
  font-size: 6pt;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #B8521A;
  background: #FFFFFF;
  padding: 0.5mm 2mm;
  font-family: 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif;
}

/* Double-Sided Duplex A4: 2 cols x 4 rows, each 93mm x 67mm */
.duplex-grid {
  display: grid;
  grid-template-columns: 93mm 93mm;
  grid-template-rows: repeat(4, 67mm);
  column-gap: 4mm;
  row-gap: 2mm;
  justify-content: center;
}
.duplex-card {
  width: 93mm;
  height: 67mm;
  border: 0.35mm dashed #C9C1B3;
  border-radius: 2mm;
  padding: 4.5mm 5mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
}
.duplex-front {
  background: #FAF8F3;
}
.duplex-back {
  background: #FFFFFF;
}
.duplex-empty {
  border: 0.25mm dashed #ECE7DD;
  background: transparent;
}
.crop {
  position: absolute;
  width: 3mm;
  height: 3mm;
  border-color: #B8521A;
  border-style: solid;
  border-width: 0;
  opacity: 0.55;
}
.crop.tl { top: 0; left: 0; border-top-width: 0.3mm; border-left-width: 0.3mm; }
.crop.tr { top: 0; right: 0; border-top-width: 0.3mm; border-right-width: 0.3mm; }
.crop.bl { bottom: 0; left: 0; border-bottom-width: 0.3mm; border-left-width: 0.3mm; }
.crop.br { bottom: 0; right: 0; border-bottom-width: 0.3mm; border-right-width: 0.3mm; }

/* Card Typography */
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.brand-mark {
  font-size: 7.5pt;
  font-weight: 700;
  color: #14532D;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
.back-word-mini {
  font-size: 8.5pt;
  font-weight: 700;
  color: #14532D;
}
.card-num {
  font-family: 'JetBrains Mono', monospace;
  font-size: 7.5pt;
  color: #6B756F;
}
.front-center {
  text-align: center;
  margin: auto 0;
  padding: 2mm 0;
}
.word-title {
  font-size: 19pt;
  font-weight: 700;
  color: #1A211E;
  line-height: 1.15;
  word-break: break-word;
}
.ipa {
  font-family: 'JetBrains Mono', monospace;
  font-size: 9pt;
  color: #4A5A52;
  margin-top: 1.5mm;
}
.pos-badge {
  display: inline-block;
  margin-top: 2.5mm;
  padding: 0.8mm 2.8mm;
  border-radius: 999px;
  background: #EDF5F0;
  color: #14532D;
  border: 0.25mm solid #BBD8C5;
  font-size: 7.5pt;
  font-weight: 600;
  text-transform: lowercase;
}
.card-foot-hint {
  text-align: center;
  font-size: 6.8pt;
  color: #7D8781;
  font-family: 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif;
}
.bn-meaning {
  font-family: 'Hind Siliguri', sans-serif;
  font-size: 14.5pt;
  font-weight: 700;
  color: #14532D;
  line-height: 1.3;
  margin: 1.5mm 0 1mm;
}
.meta-row {
  font-size: 7.8pt;
  line-height: 1.3;
  margin-bottom: 0.8mm;
  color: #2B3530;
}
.meta-label {
  font-weight: 700;
  color: #14532D;
}
.ant-label {
  color: #B8521A;
}
.example-box {
  margin-top: auto;
  padding-top: 1.5mm;
  border-top: 0.25mm solid #E5DFD3;
  font-size: 7.6pt;
  font-style: italic;
  color: #3D4A43;
  line-height: 1.35;
}

/* Packing Slip */
.packing-page {
  padding: 16mm;
  background: #FAF8F3;
}
.slip-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 0.6mm solid #14532D;
  padding-bottom: 5mm;
  margin-bottom: 8mm;
}
.slip-brand {
  font-size: 20pt;
  font-weight: 700;
  color: #14532D;
}
.slip-brand span {
  font-family: 'Hind Siliguri', sans-serif;
  font-size: 14pt;
  color: #B8521A;
  margin-left: 2mm;
}
.slip-sub {
  font-size: 10pt;
  color: #4A5A52;
  margin-top: 1mm;
}
.slip-code {
  font-family: 'JetBrains Mono', monospace;
  font-size: 14pt;
  font-weight: 700;
  background: #14532D;
  color: #FFFFFF;
  padding: 2.5mm 5mm;
  border-radius: 2mm;
}
.slip-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6mm;
  margin-bottom: 8mm;
}
.slip-box {
  background: #FFFFFF;
  border: 0.35mm solid #D8D1C4;
  border-radius: 2.5mm;
  padding: 5mm;
}
.slip-box-title {
  font-size: 9.5pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #14532D;
  margin-bottom: 3mm;
  border-bottom: 0.25mm dashed #D8D1C4;
  padding-bottom: 1.5mm;
}
.slip-line {
  font-size: 9.5pt;
  line-height: 1.55;
  margin-bottom: 1.2mm;
}
.slip-checklist {
  background: #FFFFFF;
  border: 0.35mm dashed #B8521A;
  border-radius: 2.5mm;
  padding: 5mm;
}
.check-row {
  font-size: 10pt;
  line-height: 1.8;
}
</style>
</head>
<body>
${pagesHtml.join("\n")}
</body>
</html>`;
}
