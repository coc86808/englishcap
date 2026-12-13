import { describe, expect, it } from "vitest";
import { easeOutCubic, formatStatDisplay, parseStatDisplay } from "../src/lib/homeMotion";

describe("homeMotion", () => {
  it("parses and roundtrips English home stats accurately", () => {
    const samples = ["1,320+", "452", "11 Units", "64 Districts"];
    for (const raw of samples) {
      const parsed = parseStatDisplay(raw);
      expect(parsed).not.toBeNull();
      expect(formatStatDisplay(parsed!.target, parsed!)).toBe(raw);
    }
  });

  it("parses and roundtrips Bengali home stats accurately", () => {
    const samples = ["১,৩২০+", "৪৫২", "১১ ইউনিট", "৬৪ জেলা"];
    for (const raw of samples) {
      const parsed = parseStatDisplay(raw);
      expect(parsed).not.toBeNull();
      expect(parsed!.isBengali).toBe(true);
      expect(formatStatDisplay(parsed!.target, parsed!)).toBe(raw);
    }
  });

  it("formats intermediate interpolated values with commas and localized digits", () => {
    const enStat = parseStatDisplay("1,320+")!;
    expect(formatStatDisplay(0, enStat)).toBe("0+");
    expect(formatStatDisplay(660, enStat)).toBe("660+");
    expect(formatStatDisplay(1320, enStat)).toBe("1,320+");

    const bnStat = parseStatDisplay("১,৩২০+")!;
    expect(formatStatDisplay(0, bnStat)).toBe("০+");
    expect(formatStatDisplay(660, bnStat)).toBe("৬৬০+");
    expect(formatStatDisplay(1320, bnStat)).toBe("১,৩২০+");
  });

  it("returns null for non-numeric stat text", () => {
    expect(parseStatDisplay("Ready")).toBeNull();
    expect(parseStatDisplay("")).toBeNull();
  });

  it("applies monotonic easeOutCubic easing clamped cleanly to [0, 1]", () => {
    expect(easeOutCubic(-0.2)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(1.5)).toBe(1);
    expect(easeOutCubic(0.75)).toBeGreaterThan(easeOutCubic(0.25));
  });
});
