import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidBdPhone, normalizeBdPhone, requireAuth } from "@/lib/auth";
import { getStoreSettings, toPricingConfig } from "@/lib/settings";
import { calculateOrderPrice, DeliveryZone } from "@/lib/pricing";

export const dynamic = "force-dynamic";

async function generateOrderCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `EC-${year}-`;
  const count = await prisma.order.count({
    where: { orderCode: { startsWith: prefix } },
  });
  let seq = count + 1;
  while (true) {
    const candidate = `${prefix}${String(seq).padStart(4, "0")}`;
    const exists = await prisma.order.findUnique({ where: { orderCode: candidate } });
    if (!exists) return candidate;
    seq++;
  }
}

export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;

  const orders = await prisma.order.findMany({
    where: { userId: user.userId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    orders: orders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const deckTitle = String(body?.deckTitle || "Custom Flashcard Set").trim().slice(0, 120);
    const printLayout = body?.printLayout === "FOLD" ? "FOLD" : "DUPLEX";
    const customerName = String(body?.customerName || "").trim();
    const customerPhone = normalizeBdPhone(String(body?.customerPhone || ""));
    const deliveryZone: DeliveryZone =
      body?.deliveryZone === "INSIDE_DHAKA" ? "INSIDE_DHAKA" : "OUTSIDE_DHAKA";
    const district = String(body?.district || "").trim();
    const address = String(body?.address || "").trim();
    const deliveryNote = String(body?.deliveryNote || "").trim().slice(0, 300);
    const paymentMethod = String(body?.paymentMethod || "COD").toUpperCase();
    const senderPhone = normalizeBdPhone(String(body?.senderPhone || ""));
    const trxId = String(body?.trxId || "").trim().toUpperCase();
    const rawCards = Array.isArray(body?.cards) ? body.cards : [];

    if (!customerName || customerName.length < 2) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }
    if (!isValidBdPhone(customerPhone)) {
      return NextResponse.json(
        { error: "Valid Bangladesh mobile number (01XXXXXXXXX) is required." },
        { status: 400 }
      );
    }
    if (!district) {
      return NextResponse.json({ error: "Please select a district." }, { status: 400 });
    }
    if (!address || address.length < 6) {
      return NextResponse.json({ error: "Please enter your full delivery address." }, { status: 400 });
    }
    if (!["COD", "BKASH", "NAGAD", "ROCKET"].includes(paymentMethod)) {
      return NextResponse.json({ error: "Unsupported payment method." }, { status: 400 });
    }

    if (paymentMethod !== "COD") {
      if (!isValidBdPhone(senderPhone)) {
        return NextResponse.json(
          { error: "Valid sender mobile number (01XXXXXXXXX) is required for mobile banking." },
          { status: 400 }
        );
      }
      if (trxId.length < 5) {
        return NextResponse.json(
          { error: "Please enter a valid Transaction ID (TrxID)." },
          { status: 400 }
        );
      }
    }

    const sanitizedCards = rawCards
      .filter((c: Record<string, unknown>) => String(c?.word || "").trim().length > 0)
      .map((c: Record<string, unknown>) => ({
        word: String(c.word || "").trim(),
        phonetic: String(c.phonetic || ""),
        audioUrl: String(c.audioUrl || ""),
        partOfSpeech: String(c.partOfSpeech || ""),
        englishMeaning: String(c.englishMeaning || ""),
        banglaMeaning: String(c.banglaMeaning || ""),
        synonyms: Array.isArray(c.synonyms) ? c.synonyms.map(String) : [],
        antonyms: Array.isArray(c.antonyms) ? c.antonyms.map(String) : [],
        exampleSentence: String(c.exampleSentence || ""),
      }));

    const settings = await getStoreSettings();
    if (paymentMethod === "BKASH" && !settings.bkashActive) {
      return NextResponse.json({ error: "bKash payment is currently disabled." }, { status: 400 });
    }
    if (paymentMethod === "NAGAD" && !settings.nagadActive) {
      return NextResponse.json({ error: "Nagad payment is currently disabled." }, { status: 400 });
    }
    if (paymentMethod === "ROCKET" && !settings.rocketActive) {
      return NextResponse.json({ error: "Rocket payment is currently disabled." }, { status: 400 });
    }

    const pricing = calculateOrderPrice(
      sanitizedCards.length,
      deliveryZone,
      toPricingConfig(settings)
    );

    if (!pricing.valid) {
      return NextResponse.json({ error: pricing.error }, { status: 400 });
    }

    const orderCode = await generateOrderCode();
    const order = await prisma.order.create({
      data: {
        orderCode,
        userId: user.userId,
        deckTitle,
        printLayout,
        cardCount: sanitizedCards.length,
        cardsSnapshotJson: JSON.stringify(sanitizedCards),
        customerName,
        customerPhone,
        deliveryZone,
        district,
        address,
        deliveryNote,
        paymentMethod,
        paymentVerified: false,
        senderPhone: paymentMethod === "COD" ? "" : senderPhone,
        trxId: paymentMethod === "COD" ? "" : trxId,
        cardsSubtotalBdt: pricing.cardsSubtotalBdt,
        deliveryChargeBdt: pricing.deliveryChargeBdt,
        totalBdt: pricing.totalBdt,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        order: {
          ...order,
          createdAt: order.createdAt.toISOString(),
          updatedAt: order.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to place order." }, { status: 500 });
  }
}
