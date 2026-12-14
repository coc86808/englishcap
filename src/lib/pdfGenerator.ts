import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";
import { buildFlashcardPdfHtml, PackingSlipInfo, PdfFlashcard, PrintLayout } from "@/lib/pdfTemplate";

function resolveLocalChromePath(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export interface HtmlPdfRenderOptions {
  landscape?: boolean;
  displayHeaderFooter?: boolean;
  headerTemplate?: string;
  footerTemplate?: string;
  margin?: {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };
  preferCSSPageSize?: boolean;
}

export async function renderHtmlToPdfBuffer(
  html: string,
  options: HtmlPdfRenderOptions = {}
): Promise<Buffer> {
  const localChromePath = !process.env.VERCEL ? resolveLocalChromePath() : null;

  let browser;
  if (localChromePath) {
    browser = await puppeteer.launch({
      executablePath: localChromePath,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--font-render-hinting=none",
      ],
    });
  } else {
    if (process.env.VERCEL && !process.env.AWS_EXECUTION_ENV && !process.env.AWS_LAMBDA_JS_RUNTIME) {
      process.env.AWS_LAMBDA_JS_RUNTIME = "nodejs22.x";
    }
    if (
      process.env.VERCEL &&
      fs.existsSync("/tmp/chromium") &&
      !fs.existsSync("/tmp/al2023/lib/libnss3.so")
    ) {
      try {
        fs.unlinkSync("/tmp/chromium");
      } catch {
        // ignore
      }
    }
    if (process.env.VERCEL) {
      const al2023Lib = "/tmp/al2023/lib";
      const cur = process.env.LD_LIBRARY_PATH || "";
      if (!cur.split(":").includes(al2023Lib)) {
        process.env.LD_LIBRARY_PATH = cur ? `${al2023Lib}:${cur}` : al2023Lib;
      }
    }

    const chromium = (await import("@sparticuz/chromium")).default;
    const binDir = path.join(process.cwd(), "node_modules", "@sparticuz", "chromium", "bin");
    const executablePath = fs.existsSync(binDir)
      ? await chromium.executablePath(binDir)
      : await chromium.executablePath();
    browser = await puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath,
      headless: chromium.headless,
    });
  }

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });

    const pdfBytes = await page.pdf({
      format: "A4",
      landscape: options.landscape ?? false,
      printBackground: true,
      preferCSSPageSize: options.preferCSSPageSize ?? true,
      displayHeaderFooter: options.displayHeaderFooter ?? false,
      headerTemplate: options.headerTemplate,
      footerTemplate: options.footerTemplate,
      margin: options.margin,
    });
    return Buffer.from(pdfBytes);
  } finally {
    await browser.close();
  }
}

export async function generateFlashcardPdfBuffer(options: {
  cards: PdfFlashcard[];
  layout: PrintLayout;
  deckTitle?: string;
  packingSlip?: PackingSlipInfo | null;
}): Promise<Buffer> {
  const html = buildFlashcardPdfHtml(options);
  return renderHtmlToPdfBuffer(html, { preferCSSPageSize: true });
}
