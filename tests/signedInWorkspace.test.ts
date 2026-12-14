import { describe, expect, it } from "vitest";
import {
  formatAcademicLine,
  formatOrderStatusMeta,
  formatShortRelativeDate,
  getFirstName,
  getTimeGreetingKey,
} from "@/lib/signedInWorkspace";

describe("signedInWorkspace helpers", () => {
  it("extracts clean first name with fallback", () => {
    expect(getFirstName("Tahmid Rahman")).toBe("Tahmid");
    expect(getFirstName("  Nusrat   Jahan  ")).toBe("Nusrat");
    expect(getFirstName("")).toBe("Student");
    expect(getFirstName(null)).toBe("Student");
  });

  it("picks the right time-of-day greeting key", () => {
    expect(getTimeGreetingKey(7)).toBe("wsGreetingMorning");
    expect(getTimeGreetingKey(11)).toBe("wsGreetingMorning");
    expect(getTimeGreetingKey(12)).toBe("wsGreetingAfternoon");
    expect(getTimeGreetingKey(16)).toBe("wsGreetingAfternoon");
    expect(getTimeGreetingKey(18)).toBe("wsGreetingEvening");
    expect(getTimeGreetingKey(2)).toBe("wsGreetingEvening");
  });

  it("formats academic subtitle cleanly from non-empty fields", () => {
    expect(
      formatAcademicLine({
        college: "Notre Dame College",
        hscBatch: "HSC 2026",
        group: "Science",
      })
    ).toBe("Notre Dame College · HSC 2026 · Science");

    expect(
      formatAcademicLine({
        college: "Dhaka College",
        hscBatch: "",
        group: "Business Studies",
      })
    ).toBe("Dhaka College · Business Studies");

    expect(formatAcademicLine({})).toBe("");
    expect(formatAcademicLine(null)).toBe("");
  });

  it("maps order statuses to consistent badge labels and tones", () => {
    expect(formatOrderStatusMeta("PENDING")).toEqual({
      label: "Pending",
      tone: "amber",
    });
    expect(formatOrderStatusMeta("PRINTING")).toEqual({
      label: "Printing",
      tone: "blue",
    });
    expect(formatOrderStatusMeta("DELIVERED")).toEqual({
      label: "Delivered",
      tone: "green",
    });
    expect(formatOrderStatusMeta("CANCELLED")).toEqual({
      label: "Cancelled",
      tone: "danger",
    });
  });

  it("formats relative dates in EN and BN", () => {
    const nowIso = new Date().toISOString();
    expect(formatShortRelativeDate(nowIso, "en")).toBe("Just now");
    expect(formatShortRelativeDate(nowIso, "bn")).toBe("এইমাত্র");
    expect(formatShortRelativeDate("invalid-date", "en")).toBe("");
  });
});
