import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  buildMonotoneCubicPath,
  buildProgressSeries,
  clampProgressDelta,
  computeEvenXLabelIndices,
  computeNiceYScale,
  formatDhakaDateKey,
  normalizeRangeDays,
  pickInitialFocusIndex,
} from "@/lib/progressGraph";

describe("progressGraph analytics", () => {
  it("formats dates in Asia/Dhaka (UTC+6) cleanly across midnight boundaries", () => {
    // 2026-12-13T19:30:00Z is 2026-12-14 01:30 in Asia/Dhaka (+06:00)
    const dt = new Date("2026-12-13T19:30:00.000Z");
    expect(formatDhakaDateKey(dt)).toBe("2026-12-14");
    expect(addDaysToDateKey("2026-12-14", -1)).toBe("2026-12-13");
    expect(addDaysToDateKey("2026-12-14", -13)).toBe("2026-12-01");
  });

  it("clamps deltas and normalizes supported range windows", () => {
    expect(clampProgressDelta(5)).toBe(5);
    expect(clampProgressDelta(-3)).toBe(0);
    expect(clampProgressDelta("abc")).toBe(0);
    expect(clampProgressDelta(500, 100)).toBe(100);

    expect(normalizeRangeDays("7")).toBe(7);
    expect(normalizeRangeDays("30")).toBe(30);
    expect(normalizeRangeDays("14")).toBe(14);
    expect(normalizeRangeDays("99")).toBe(14);
  });

  it("generates clean human-friendly Y scales (e.g. 0, 20, 40, 60 for max 50 instead of 26 / 52)", () => {
    expect(computeNiceYScale(50, 3)).toEqual({
      maxY: 60,
      ticks: [0, 20, 40, 60],
    });
    expect(computeNiceYScale(12, 3)).toEqual({
      maxY: 15,
      ticks: [0, 5, 10, 15],
    });
    expect(computeNiceYScale(0, 3)).toEqual({
      maxY: 15,
      ticks: [0, 5, 10, 15],
    });
  });

  it("computes symmetric X-axis label indices without right-edge bunching", () => {
    expect(computeEvenXLabelIndices(7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(computeEvenXLabelIndices(14)).toEqual([0, 2, 4, 7, 9, 11, 13]);
    expect(computeEvenXLabelIndices(30)).toEqual([0, 6, 12, 17, 23, 29]);
  });

  it("merges daily StudyProgressDay rows with existing Flashcard dates and computes best streak, peak day, and rolling average", () => {
    const todayKey = "2026-12-14";
    const result = buildProgressSeries({
      days: 7,
      todayKey,
      dailyRows: [
        // Historical 4-day streak earlier in November
        { dateKey: "2026-11-10", cardsAdded: 5, cardsReviewed: 0, mcqAttempted: 0, mcqCorrect: 0 },
        { dateKey: "2026-11-11", cardsAdded: 5, cardsReviewed: 0, mcqAttempted: 0, mcqCorrect: 0 },
        { dateKey: "2026-11-12", cardsAdded: 5, cardsReviewed: 0, mcqAttempted: 0, mcqCorrect: 0 },
        { dateKey: "2026-11-13", cardsAdded: 5, cardsReviewed: 0, mcqAttempted: 0, mcqCorrect: 0 },
        // Current 3-day streak
        {
          dateKey: "2026-12-12",
          cardsAdded: 2,
          cardsReviewed: 6,
          mcqAttempted: 10,
          mcqCorrect: 8,
        },
        {
          dateKey: "2026-12-13",
          cardsAdded: 0,
          cardsReviewed: 4,
          mcqAttempted: 5,
          mcqCorrect: 5,
        },
        {
          dateKey: "2026-12-14",
          cardsAdded: 3,
          cardsReviewed: 2,
          mcqAttempted: 4,
          mcqCorrect: 3,
        },
      ],
      flashcardDates: [
        new Date("2026-12-01T08:00:00.000Z"),
        new Date("2026-12-02T08:00:00.000Z"),
        new Date("2026-12-14T04:00:00.000Z"),
        new Date("2026-12-14T05:00:00.000Z"),
        new Date("2026-12-14T06:00:00.000Z"),
      ],
    });

    expect(result.days).toBe(7);
    expect(result.series).toHaveLength(7);
    expect(result.series[0].dateKey).toBe("2026-12-08");
    expect(result.series[0].cumulativeCards).toBe(2);

    const dec12 = result.series.find((d) => d.dateKey === "2026-12-12")!;
    expect(dec12.accuracyPct).toBe(80);
    expect(dec12.totalActivity).toBe(18);

    const dec14 = result.series.find((d) => d.dateKey === "2026-12-14")!;
    expect(dec14.cardsAdded).toBe(3);
    expect(dec14.cumulativeCards).toBe(5);
    expect(dec14.isToday).toBe(true);
    // 7d rolling sum on Dec 14 = 18 (Dec 12) + 9 (Dec 13) + 9 (Dec 14) = 36 -> 36/7 = 5.1
    expect(dec14.rollingAvg).toBe(5.1);

    expect(result.summary.currentStreakDays).toBe(3);
    expect(result.summary.bestStreakDays).toBe(4);
    expect(result.summary.peakDayActions).toBe(18);
    expect(result.summary.peakDayLabel).toBe("12 Dec");
    expect(result.summary.growthDeltaInRange).toBe(3);
    expect(result.summary.todayActions).toBe(9);
    expect(result.summary.overallAccuracyPct).toBe(84);
  });

  it("auto-focuses the most recent active day when today has 0 activity", () => {
    const result = buildProgressSeries({
      days: 7,
      todayKey: "2026-12-16",
      dailyRows: [
        {
          dateKey: "2026-12-11",
          cardsAdded: 50,
          cardsReviewed: 0,
          mcqAttempted: 0,
          mcqCorrect: 0,
        },
        {
          dateKey: "2026-12-13",
          cardsAdded: 29,
          cardsReviewed: 0,
          mcqAttempted: 0,
          mcqCorrect: 0,
        },
      ],
      flashcardDates: [],
    });

    const focusIdx = pickInitialFocusIndex(result.series);
    expect(focusIdx).not.toBeNull();
    expect(result.series[focusIdx!].dateKey).toBe("2026-12-13");
    expect(result.series[focusIdx!].totalActivity).toBe(29);
  });

  it("builds monotone cubic spline paths with zero overshoot on flat plateaus", () => {
    const path = buildMonotoneCubicPath([
      { x: 0, y: 100 },
      { x: 50, y: 100 },
      { x: 100, y: 20 },
      { x: 150, y: 20 },
    ]);
    expect(path.startsWith("M 0.0 100.0")).toBe(true);
    // Flat segments should have control points locked at exact y=100.0 and y=20.0
    expect(path).toContain("100.0,");
    expect(path).toContain("20.0");
  });
});
