import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const VALID_STATUSES = [
  "PENDING",
  "PAYMENT_VERIFIED",
  "PRINTING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const existing = await prisma.order.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (typeof body?.status === "string" && VALID_STATUSES.includes(body.status)) {
      data.status = body.status;
    }
    if (typeof body?.paymentVerified === "boolean") {
      data.paymentVerified = body.paymentVerified;
      if (body.paymentVerified && existing.status === "PENDING" && !data.status) {
        data.status = "PAYMENT_VERIFIED";
      }
    }
    if (typeof body?.trackingNote === "string") {
      data.trackingNote = body.trackingNote.trim().slice(0, 400);
    }
    if (typeof body?.adminNote === "string") {
      data.adminNote = body.adminNote.trim().slice(0, 400);
    }
    if (Array.isArray(body?.cards)) {
      const sanitized = body.cards.map((c: Record<string, unknown>) => ({
        word: String(c?.word || "").trim(),
        phonetic: String(c?.phonetic || ""),
        audioUrl: String(c?.audioUrl || ""),
        partOfSpeech: String(c?.partOfSpeech || ""),
        englishMeaning: String(c?.englishMeaning || ""),
        banglaMeaning: String(c?.banglaMeaning || ""),
        synonyms: Array.isArray(c?.synonyms) ? c.synonyms.map(String) : [],
        antonyms: Array.isArray(c?.antonyms) ? c.antonyms.map(String) : [],
        exampleSentence: String(c?.exampleSentence || ""),
      }));
      data.cardsSnapshotJson = JSON.stringify(sanitized);
      data.cardCount = sanitized.length;
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data,
    });

    return NextResponse.json({
      order: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Admin order update error:", err);
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
