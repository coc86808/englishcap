import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  buildProgressSeries,
  clampProgressDelta,
  formatDhakaDateKey,
  normalizeRangeDays,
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

  it("merges daily StudyProgressDay rows with existing Flashcard dates without double counting", () => {
    const todayKey = "2026-12-14";
    const result = buildProgressSeries({
      days: 7,
      todayKey,
      dailyRows: [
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
        // 2 cards before the 7-day window (baseline cumulative = 2)
        new Date("2026-12-01T08:00:00.000Z"),
        new Date("2026-12-02T08:00:00.000Z"),
        // 3 cards on 2026-12-14 Dhaka time (matches cardsAdded: 3, shouldn't double count!)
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
    expect(dec12.totalActivity).toBe(18); // 2 + 6 + 10

    const dec14 = result.series.find((d) => d.dateKey === "2026-12-14")!;
    expect(dec14.cardsAdded).toBe(3); // max(3, 3), not 6
    expect(dec14.cumulativeCards).toBe(5); // 2 baseline + 3 added
    expect(dec14.accuracyPct).toBe(75); // 3/4

    expect(result.summary.currentStreakDays).toBe(3); // Dec 12, 13, 14
    expect(result.summary.activeDaysInRange).toBe(3);
    expect(result.summary.totalMcqAttempted).toBe(19);
    expect(result.summary.totalMcqCorrect).toBe(16);
    expect(result.summary.overallAccuracyPct).toBe(84); // Math.round(16/19*100)
    expect(result.summary.totalCardsSaved).toBe(5);
  });

  it("keeps streak alive if user was active yesterday even with 0 activity today", () => {
    const result = buildProgressSeries({
      days: 7,
      todayKey: "2026-12-14",
      dailyRows: [
        {
          dateKey: "2026-12-12",
          cardsAdded: 0,
          cardsReviewed: 5,
          mcqAttempted: 0,
          mcqCorrect: 0,
        },
        {
          dateKey: "2026-12-13",
          cardsAdded: 0,
          cardsReviewed: 3,
          mcqAttempted: 0,
          mcqCorrect: 0,
        },
      ],
      flashcardDates: [],
    });

    expect(result.summary.currentStreakDays).toBe(2);
    expect(result.summary.overallAccuracyPct).toBeNull();
  });
});
