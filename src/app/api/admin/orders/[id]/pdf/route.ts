import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { generateFlashcardPdfBuffer } from "@/lib/pdfGenerator";
import { PdfFlashcard, PrintLayout } from "@/lib/pdfTemplate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const order = await prisma.order.findUnique({ where: { id: params.id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const layoutParam = req.nextUrl.searchParams.get("layout");
  const layout: PrintLayout =
    layoutParam === "FOLD"
      ? "FOLD"
      : layoutParam === "DUPLEX"
      ? "DUPLEX"
      : order.printLayout === "FOLD"
      ? "FOLD"
      : "DUPLEX";
  const includePackingSlip = req.nextUrl.searchParams.get("packingSlip") !== "0";

  let cards: PdfFlashcard[] = [];
  try {
    cards = JSON.parse(order.cardsSnapshotJson || "[]");
  } catch {
    cards = [];
  }

  try {
    const pdfBuffer = await generateFlashcardPdfBuffer({
      cards,
      layout,
      deckTitle: order.deckTitle,
      packingSlip: includePackingSlip
        ? {
            orderCode: order.orderCode,
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            deliveryZone: order.deliveryZone,
            district: order.district,
            address: order.address,
            deliveryNote: order.deliveryNote,
            paymentMethod: order.paymentMethod,
            paymentVerified: order.paymentVerified,
            totalBdt: order.totalBdt,
            cardCount: cards.length,
            printLayout: layout,
            createdAt: order.createdAt.toISOString().slice(0, 10),
          }
        : null,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${order.orderCode}-${layout.toLowerCase()}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Admin order PDF error:", err);
    return NextResponse.json(
      {
        error: "Failed to generate order PDF.",
        detail: err instanceof Error ? err.message : undefined,
      },
      { status: 500 }
    );
  }
}
