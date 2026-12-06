import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PRICING_CONFIG,
  parsePricingTiers,
  PublicStoreSettings,
  toPricingConfig,
} from "@/lib/pricing";

export type { PublicStoreSettings };
export { toPricingConfig };

export async function getStoreSettings(): Promise<PublicStoreSettings> {
  let row = await prisma.storeSettings.findUnique({ where: { id: 1 } });
  if (!row) {
    row = await prisma.storeSettings.create({
      data: {
        id: 1,
        pricingTiersJson: JSON.stringify(DEFAULT_PRICING_CONFIG.tiers),
        extraPerCardBdt: DEFAULT_PRICING_CONFIG.extraPerCardBdt,
        minOrderCards: DEFAULT_PRICING_CONFIG.minOrderCards,
        deliveryInsideDhakaBdt: DEFAULT_PRICING_CONFIG.deliveryInsideDhakaBdt,
        deliveryOutsideDhakaBdt: DEFAULT_PRICING_CONFIG.deliveryOutsideDhakaBdt,
        bkashNumber: "01700000000",
        bkashType: "Personal",
        bkashActive: true,
        nagadNumber: "01800000000",
        nagadType: "Personal",
        nagadActive: true,
        rocketNumber: "01900000000",
        rocketType: "Personal",
        rocketActive: true,
        paymentInstructionsEn:
          "Use Send Money from your bKash, Nagad, or Rocket app, then enter your sender mobile number and Transaction ID (TrxID) below.",
        paymentInstructionsBn:
          "আপনার বিকাশ, নগদ অথবা রকেট অ্যাপ থেকে Send Money করুন এবং নিচে প্রেরকের মোবাইল নম্বর ও Transaction ID (TrxID) লিখুন।",
        bookPublished: false,
      },
    });
  }

  return {
    tiers: parsePricingTiers(row.pricingTiersJson),
    extraPerCardBdt: row.extraPerCardBdt,
    minOrderCards: row.minOrderCards,
    deliveryInsideDhakaBdt: row.deliveryInsideDhakaBdt,
    deliveryOutsideDhakaBdt: row.deliveryOutsideDhakaBdt,
    bkashNumber: row.bkashNumber,
    bkashType: row.bkashType,
    bkashActive: row.bkashActive,
    nagadNumber: row.nagadNumber,
    nagadType: row.nagadType,
    nagadActive: row.nagadActive,
    rocketNumber: row.rocketNumber,
    rocketType: row.rocketType,
    rocketActive: row.rocketActive,
    paymentInstructionsEn: row.paymentInstructionsEn,
    paymentInstructionsBn: row.paymentInstructionsBn,
    bookPublished: row.bookPublished,
  };
}
