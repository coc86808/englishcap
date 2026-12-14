import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { parseBoardQuestionItems, reindexAllLessonsBoardWords } from "@/lib/bookLinker";
import { invalidateServerCache } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

function invalidateBookCaches() {
  invalidateServerCache("book_");
  invalidateServerCache("store_settings");
  invalidateServerCache("study_curriculum");
  invalidateServerCache("master_charts_");
}

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [settings, units, boardQuestions] = await Promise.all([
    getStoreSettings(),
    prisma.bookUnit.findMany({
      orderBy: [{ orderIndex: "asc" }, { unitNumber: "asc" }],
      include: { lessons: { orderBy: [{ orderIndex: "asc" }, { lessonNumber: "asc" }] } },
    }),
    prisma.boardQuestion.findMany({ orderBy: [{ orderIndex: "asc" }, { year: "desc" }] }),
  ]);

  return NextResponse.json({
    bookPublished: settings.bookPublished,
    units: units.map((u) => ({
      ...u,
      lessons: u.lessons.map((l) => ({
        ...l,
        boardWords: JSON.parse(l.boardWordsJson || "[]"),
      })),
    })),
    boardQuestions: boardQuestions.map((q) => ({
      ...q,
      items: parseBoardQuestionItems(q.itemsJson),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "togglePublish") {
      const bookPublished = Boolean(body?.bookPublished);
      await prisma.storeSettings.update({
        where: { id: 1 },
        data: { bookPublished },
      });
      invalidateBookCaches();
      return NextResponse.json({ ok: true, bookPublished });
    }

    if (action === "upsertUnit") {
      const unitNumber = Number(body?.unitNumber);
      const titleEn = String(body?.titleEn || "").trim();
      const titleBn = String(body?.titleBn || "").trim();
      if (!unitNumber || !titleEn) {
        return NextResponse.json({ error: "Unit number and English title are required." }, { status: 400 });
      }
      const unit = await prisma.bookUnit.upsert({
        where: { unitNumber },
        update: { titleEn, titleBn, orderIndex: unitNumber },
        create: { unitNumber, titleEn, titleBn, orderIndex: unitNumber },
      });
      invalidateBookCaches();
      return NextResponse.json({ unit }, { status: 201 });
    }

    if (action === "upsertLesson") {
      const id = typeof body?.id === "string" && body.id ? body.id : undefined;
      const unitId = String(body?.unitId || "");
      const lessonNumber = String(body?.lessonNumber || "1").trim();
      const titleEn = String(body?.titleEn || "").trim();
      const titleBn = String(body?.titleBn || "").trim();
      const contentText = String(body?.contentText || "").trim();

      if (!unitId || !titleEn || !contentText) {
        return NextResponse.json(
          { error: "Unit, lesson title, and lesson text are required." },
          { status: 400 }
        );
      }

      const lesson = id
        ? await prisma.bookLesson.update({
            where: { id },
            data: { unitId, lessonNumber, titleEn, titleBn, contentText },
          })
        : await prisma.bookLesson.create({
            data: { unitId, lessonNumber, titleEn, titleBn, contentText },
          });

      await reindexAllLessonsBoardWords();
      invalidateBookCaches();
      return NextResponse.json({ lesson }, { status: 201 });
    }

    if (action === "upsertBoardQuestion") {
      const id = typeof body?.id === "string" && body.id ? body.id : undefined;
      const boardCode = String(body?.boardCode || "DB").trim().toUpperCase();
      const year = Number(body?.year) || 2025;
      const boardLabel =
        String(body?.boardLabel || "").trim() || `${boardCode} ${String(year).slice(-2)}`;
      const passageText = String(body?.passageText || "").trim();
      const items = Array.isArray(body?.items) ? body.items : [];

      if (!passageText || items.length === 0) {
        return NextResponse.json(
          { error: "Passage text and at least one synonym/antonym word item are required." },
          { status: 400 }
        );
      }

      const itemsJson = JSON.stringify(
        items.map((it: Record<string, unknown>, idx: number) => ({
          letter: String(it.letter || String.fromCharCode(97 + idx)),
          word: String(it.word || "").trim(),
          askType: String(it.askType).toUpperCase() === "ANTONYM" ? "ANTONYM" : "SYNONYM",
          answer: typeof it.answer === "string" ? it.answer.trim() : "",
        }))
      );

      const question = id
        ? await prisma.boardQuestion.update({
            where: { id },
            data: { boardCode, year, boardLabel, passageText, itemsJson },
          })
        : await prisma.boardQuestion.create({
            data: { boardCode, year, boardLabel, passageText, itemsJson },
          });

      const reindexed = await reindexAllLessonsBoardWords();
      invalidateBookCaches();
      return NextResponse.json({ question, reindexedLessons: reindexed }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    console.error("Admin book error:", err);
    return NextResponse.json({ error: "Failed to save book content." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const type = req.nextUrl.searchParams.get("type");
  const id = req.nextUrl.searchParams.get("id");
  if (!type || !id) {
    return NextResponse.json({ error: "type and id are required." }, { status: 400 });
  }

  try {
    if (type === "unit") {
      await prisma.bookUnit.delete({ where: { id } });
    } else if (type === "lesson") {
      await prisma.bookLesson.delete({ where: { id } });
    } else if (type === "question") {
      await prisma.boardQuestion.delete({ where: { id } });
      await reindexAllLessonsBoardWords();
    } else {
      return NextResponse.json({ error: "Invalid delete type." }, { status: 400 });
    }
    invalidateBookCaches();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin book delete error:", err);
    return NextResponse.json({ error: "Failed to delete item." }, { status: 500 });
  }
}
