export interface PricingTier {
  maxCards: number;
  priceBdt: number;
  labelEn: string;
  labelBn: string;
}

export type DeliveryZone = "INSIDE_DHAKA" | "OUTSIDE_DHAKA";

export interface PricingConfig {
  tiers: PricingTier[];
  extraPerCardBdt: number;
  minOrderCards: number;
  deliveryInsideDhakaBdt: number;
  deliveryOutsideDhakaBdt: number;
}

export interface PublicStoreSettings extends PricingConfig {
  bkashNumber: string;
  bkashType: string;
  bkashActive: boolean;
  nagadNumber: string;
  nagadType: string;
  nagadActive: boolean;
  rocketNumber: string;
  rocketType: string;
  rocketActive: boolean;
  paymentInstructionsEn: string;
  paymentInstructionsBn: string;
  bookPublished: boolean;
}

export interface PriceBreakdown {
  valid: boolean;
  error?: string;
  cardCount: number;
  matchedTier: PricingTier | null;
  extraCards: number;
  cardsSubtotalBdt: number;
  deliveryChargeBdt: number;
  totalBdt: number;
}

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  tiers: [
    { maxCards: 30, priceBdt: 120, labelEn: "Starter Pack (up to 30 cards)", labelBn: "স্টার্টার প্যাক (৩০টি কার্ড পর্যন্ত)" },
    { maxCards: 50, priceBdt: 180, labelEn: "Standard Pack (up to 50 cards)", labelBn: "স্ট্যান্ডার্ড প্যাক (৫০টি কার্ড পর্যন্ত)" },
    { maxCards: 100, priceBdt: 320, labelEn: "HSC Exam Pack (up to 100 cards)", labelBn: "এইচএসসি এক্সাম প্যাক (১০০টি কার্ড পর্যন্ত)" },
    { maxCards: 200, priceBdt: 580, labelEn: "Master Pack (up to 200 cards)", labelBn: "মাস্টার প্যাক (২০০টি কার্ড পর্যন্ত)" },
  ],
  extraPerCardBdt: 3,
  minOrderCards: 10,
  deliveryInsideDhakaBdt: 60,
  deliveryOutsideDhakaBdt: 120,
};

export function toPricingConfig(settings: PublicStoreSettings): PricingConfig {
  return {
    tiers: settings.tiers,
    extraPerCardBdt: settings.extraPerCardBdt,
    minOrderCards: settings.minOrderCards,
    deliveryInsideDhakaBdt: settings.deliveryInsideDhakaBdt,
    deliveryOutsideDhakaBdt: settings.deliveryOutsideDhakaBdt,
  };
}

export function parsePricingTiers(jsonStr: string | null | undefined): PricingTier[] {
  if (!jsonStr) return DEFAULT_PRICING_CONFIG.tiers;
  try {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PRICING_CONFIG.tiers;
    return parsed
      .filter((t) => typeof t?.maxCards === "number" && typeof t?.priceBdt === "number" && t.maxCards > 0)
      .map((t) => ({
        maxCards: Math.floor(t.maxCards),
        priceBdt: Math.max(0, Math.round(t.priceBdt)),
        labelEn: String(t.labelEn || `Up to ${t.maxCards} cards`),
        labelBn: String(t.labelBn || `${t.maxCards}টি কার্ড পর্যন্ত`),
      }))
      .sort((a, b) => a.maxCards - b.maxCards);
  } catch {
    return DEFAULT_PRICING_CONFIG.tiers;
  }
}

export function calculateOrderPrice(
  cardCount: number,
  deliveryZone: DeliveryZone,
  config: PricingConfig = DEFAULT_PRICING_CONFIG
): PriceBreakdown {
  const count = Math.floor(Number(cardCount) || 0);
  const deliveryChargeBdt =
    deliveryZone === "INSIDE_DHAKA"
      ? config.deliveryInsideDhakaBdt
      : config.deliveryOutsideDhakaBdt;

  if (count < config.minOrderCards) {
    return {
      valid: false,
      error: `Minimum order is ${config.minOrderCards} flashcards.`,
      cardCount: count,
      matchedTier: null,
      extraCards: 0,
      cardsSubtotalBdt: 0,
      deliveryChargeBdt,
      totalBdt: 0,
    };
  }

  const sortedTiers = [...config.tiers].sort((a, b) => a.maxCards - b.maxCards);
  if (sortedTiers.length === 0) {
    const subtotal = count * config.extraPerCardBdt;
    return {
      valid: true,
      cardCount: count,
      matchedTier: null,
      extraCards: count,
      cardsSubtotalBdt: subtotal,
      deliveryChargeBdt,
      totalBdt: subtotal + deliveryChargeBdt,
    };
  }

  const matched = sortedTiers.find((tier) => count <= tier.maxCards);
  if (matched) {
    return {
      valid: true,
      cardCount: count,
      matchedTier: matched,
      extraCards: 0,
      cardsSubtotalBdt: matched.priceBdt,
      deliveryChargeBdt,
      totalBdt: matched.priceBdt + deliveryChargeBdt,
    };
  }

  const highestTier = sortedTiers[sortedTiers.length - 1];
  const extraCards = count - highestTier.maxCards;
  const cardsSubtotalBdt = highestTier.priceBdt + extraCards * config.extraPerCardBdt;

  return {
    valid: true,
    cardCount: count,
    matchedTier: highestTier,
    extraCards,
    cardsSubtotalBdt,
    deliveryChargeBdt,
    totalBdt: cardsSubtotalBdt + deliveryChargeBdt,
  };
}
