import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  buildProgressSeries,
  clampProgressDelta,
  formatDhakaDateKey,
  normalizeRangeDays,
} from "@/lib/progressGraph";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const { searchParams } = new URL(req.url);
    const days = normalizeRangeDays(searchParams.get("days"));
    const todayKey = formatDhakaDateKey(new Date());

    const [dailyRows, flashcards] = await Promise.all([
      prisma.studyProgressDay.findMany({
        where: { userId: auth.user.userId },
        orderBy: { dateKey: "asc" },
        select: {
          dateKey: true,
          cardsAdded: true,
          cardsReviewed: true,
          mcqAttempted: true,
          mcqCorrect: true,
        },
      }),
      prisma.flashcard.findMany({
        where: { deck: { userId: auth.user.userId } },
        select: { createdAt: true },
      }),
    ]);

    const payload = buildProgressSeries({
      days,
      todayKey,
      dailyRows,
      flashcardDates: flashcards.map((f) => f.createdAt),
    });

    return NextResponse.json(payload);
  } catch (err) {
    console.error("Progress fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load learning progress." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const cardsAdded = clampProgressDelta(body.cardsAdded, 200);
    const cardsReviewed = clampProgressDelta(body.cardsReviewed, 100);
    const mcqAttempted = clampProgressDelta(body.mcqAttempted, 100);
    const mcqCorrect = Math.min(
      mcqAttempted,
      clampProgressDelta(body.mcqCorrect, 100)
    );

    if (cardsAdded === 0 && cardsReviewed === 0 && mcqAttempted === 0) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const dateKey = formatDhakaDateKey(new Date());

    const updated = await prisma.studyProgressDay.upsert({
      where: {
        userId_dateKey: {
          userId: auth.user.userId,
          dateKey,
        },
      },
      create: {
        userId: auth.user.userId,
        dateKey,
        cardsAdded,
        cardsReviewed,
        mcqAttempted,
        mcqCorrect,
      },
      update: {
        cardsAdded: { increment: cardsAdded },
        cardsReviewed: { increment: cardsReviewed },
        mcqAttempted: { increment: mcqAttempted },
        mcqCorrect: { increment: mcqCorrect },
      },
    });

    return NextResponse.json({ ok: true, day: updated });
  } catch (err) {
    console.error("Progress update error:", err);
    return NextResponse.json(
      { error: "Failed to record study progress." },
      { status: 500 }
    );
  }
}
