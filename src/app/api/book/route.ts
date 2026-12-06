import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { parseBoardQuestionItems } from "@/lib/bookLinker";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, user] = await Promise.all([getStoreSettings(), getSessionUser()]);
    const isAdmin = user?.role === "ADMIN";

    if (!settings.bookPublished && !isAdmin) {
      return NextResponse.json({
        bookPublished: false,
        units: [],
        boardQuestions: [],
      });
    }

    const [units, boardQuestions] = await Promise.all([
      prisma.bookUnit.findMany({
        orderBy: [{ orderIndex: "asc" }, { unitNumber: "asc" }],
        include: {
          lessons: { orderBy: [{ orderIndex: "asc" }, { lessonNumber: "asc" }] },
        },
      }),
      prisma.boardQuestion.findMany({
        orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
      }),
    ]);

    return NextResponse.json({
      bookPublished: settings.bookPublished,
      units: units.map((u) => ({
        id: u.id,
        unitNumber: u.unitNumber,
        titleEn: u.titleEn,
        titleBn: u.titleBn,
        lessons: u.lessons.map((l) => ({
          id: l.id,
          unitId: l.unitId,
          lessonNumber: l.lessonNumber,
          titleEn: l.titleEn,
          titleBn: l.titleBn,
          contentText: l.contentText,
          boardWords: JSON.parse(l.boardWordsJson || "[]"),
        })),
      })),
      boardQuestions: boardQuestions.map((q) => ({
        id: q.id,
        boardCode: q.boardCode,
        year: q.year,
        boardLabel: q.boardLabel,
        passageText: q.passageText,
        items: parseBoardQuestionItems(q.itemsJson),
      })),
    });
  } catch (err) {
    console.error("Book fetch error:", err);
    return NextResponse.json({ error: "Failed to load HSC textbook data." }, { status: 500 });
  }
}
