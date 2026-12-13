export interface ParsedStat {
  prefix: string;
  target: number;
  suffix: string;
  useComma: boolean;
  isBengali: boolean;
}

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const STAT_PATTERN = /^([^0-9০-৯]*)([0-9০-৯][0-9০-৯,]*)(.*)$/;

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => {
    const idx = BENGALI_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

function toBengaliDigits(input: string): string {
  return input.replace(/[0-9]/g, (ch) => BENGALI_DIGITS[Number(ch)] ?? ch);
}

export function parseStatDisplay(text: string): ParsedStat | null {
  const match = STAT_PATTERN.exec(text.trim());
  if (!match) return null;

  const [, prefix, rawDigits, suffix] = match;
  const isBengali = /[০-৯]/.test(rawDigits);
  const useComma = rawDigits.includes(",");
  const asciiDigits = toAsciiDigits(rawDigits).replace(/,/g, "");
  const target = Number.parseInt(asciiDigits, 10);

  if (!Number.isFinite(target)) return null;

  return {
    prefix,
    target,
    suffix,
    useComma,
    isBengali,
  };
}

export function formatStatDisplay(value: number, parsed: ParsedStat): string {
  const clamped = Math.max(0, Math.round(value));
  const ascii = parsed.useComma ? clamped.toLocaleString("en-US") : String(clamped);
  const digits = parsed.isBengali ? toBengaliDigits(ascii) : ascii;
  return `${parsed.prefix}${digits}${parsed.suffix}`;
}

export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}
