import { describe, expect, it } from "vitest";
import { calculateOrderPrice, DEFAULT_PRICING_CONFIG, parsePricingTiers } from "@/lib/pricing";

describe("BDT Pricing Engine", () => {
  it("rejects orders below minimum card count", () => {
    const res = calculateOrderPrice(9, "INSIDE_DHAKA", DEFAULT_PRICING_CONFIG);
    expect(res.valid).toBe(false);
    expect(res.error).toContain("Minimum order is 10");
  });

  it("matches exact pricing tiers and calculates Inside Dhaka totals", () => {
    const t30 = calculateOrderPrice(25, "INSIDE_DHAKA", DEFAULT_PRICING_CONFIG);
    expect(t30.valid).toBe(true);
    expect(t30.cardsSubtotalBdt).toBe(120);
    expect(t30.deliveryChargeBdt).toBe(60);
    expect(t30.totalBdt).toBe(180);

    const t50 = calculateOrderPrice(50, "INSIDE_DHAKA", DEFAULT_PRICING_CONFIG);
    expect(t50.cardsSubtotalBdt).toBe(180);
    expect(t50.totalBdt).toBe(240);

    const t100 = calculateOrderPrice(75, "OUTSIDE_DHAKA", DEFAULT_PRICING_CONFIG);
    expect(t100.cardsSubtotalBdt).toBe(320);
    expect(t100.deliveryChargeBdt).toBe(120);
    expect(t100.totalBdt).toBe(440);
  });

  it("calculates extra per-card pricing above the highest tier", () => {
    const res = calculateOrderPrice(215, "OUTSIDE_DHAKA", DEFAULT_PRICING_CONFIG);
    expect(res.valid).toBe(true);
    expect(res.extraCards).toBe(15);
    expect(res.cardsSubtotalBdt).toBe(580 + 15 * 3); // 625
    expect(res.deliveryChargeBdt).toBe(120);
    expect(res.totalBdt).toBe(745);
  });

  it("safely parses and sorts custom tier JSON", () => {
    const tiers = parsePricingTiers(
      JSON.stringify([
        { maxCards: 100, priceBdt: 300, labelEn: "Large", labelBn: "বড়" },
        { maxCards: 20, priceBdt: 90, labelEn: "Mini", labelBn: "মিনি" },
      ])
    );
    expect(tiers[0].maxCards).toBe(20);
    expect(tiers[1].maxCards).toBe(100);
  });
});
