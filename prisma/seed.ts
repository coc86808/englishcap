import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

export const DEFAULT_PRICING_TIERS = [
  { maxCards: 30, priceBdt: 120, labelEn: "Starter Pack (up to 30 cards)", labelBn: "স্টার্টার প্যাক (৩০টি কার্ড পর্যন্ত)" },
  { maxCards: 50, priceBdt: 180, labelEn: "Standard Pack (up to 50 cards)", labelBn: "স্ট্যান্ডার্ড প্যাক (৫০টি কার্ড পর্যন্ত)" },
  { maxCards: 100, priceBdt: 320, labelEn: "HSC Exam Pack (up to 100 cards)", labelBn: "এইচএসসি এক্সাম প্যাক (১০০টি কার্ড পর্যন্ত)" },
  { maxCards: 200, priceBdt: 580, labelEn: "Master Pack (up to 200 cards)", labelBn: "মাস্টার প্যাক (২০০টি কার্ড পর্যন্ত)" },
];

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@englishcap.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "AdminPassword123!";
  const adminPhone = process.env.ADMIN_PHONE || "01700000001";

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: "ADMIN",
      passwordHash,
    },
    create: {
      name: "EnglishCap Admin",
      email: adminEmail,
      phone: adminPhone,
      passwordHash,
      role: "ADMIN",
    },
  });

  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      pricingTiersJson: JSON.stringify(DEFAULT_PRICING_TIERS),
      extraPerCardBdt: 3,
      minOrderCards: 10,
      deliveryInsideDhakaBdt: 60,
      deliveryOutsideDhakaBdt: 120,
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

  console.log(`Seed complete: admin (${adminEmail}) and default StoreSettings ensured. Book content remains empty until imported.`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
