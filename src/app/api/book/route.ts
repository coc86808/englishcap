import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import {
  parseAdmissionLinkedWords,
  parseAdmissionOptions,
  parseBoardQuestionItems,
} from "@/lib/bookLinker";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

function safeParseWordArray(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = (searchParams.get("scope") || "").toLowerCase();
    const lessonId = (searchParams.get("lessonId") || "").trim();

    const settings = await getOrLoadCached("store_settings", 60_000, getStoreSettings);
    const user = !settings.bookPublished ? await getSessionUser() : null;
    const isAdmin = user?.role === "ADMIN";

    if (!settings.bookPublished && !isAdmin) {
      if (lessonId) {
        return NextResponse.json({ error: "HSC book is not published." }, { status: 403 });
      }
      return NextResponse.json({
        bookPublished: false,
        units: [],
        boardQuestions: [],
        admissionQuestions: [],
      });
    }

    const headers: Record<string, string> = settings.bookPublished
      ? PUBLIC_CACHE_HEADERS
      : { "Cache-Control": "private, no-store" };

    if (lessonId) {
      const lesson = await getOrLoadCached(`book_lesson:${lessonId}`, 120_000, async () => {
        const row = await prisma.bookLesson.findUnique({
          where: { id: lessonId },
          select: {
            id: true,
            contentText: true,
            boardWordsJson: true,
          },
        });
        if (!row) return null;
        return {
          id: row.id,
          contentText: row.contentText,
          boardWords: safeParseWordArray(row.boardWordsJson),
        };
      });

      if (!lesson) {
        return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
      }
      return NextResponse.json({ lesson }, { headers });
    }

    if (scope === "board") {
      const boardQuestions = await getOrLoadCached("book_board_only", 60_000, async () => {
        const rows = await prisma.boardQuestion.findMany({
          orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
        });
        return rows.map((q) => ({
          id: q.id,
          boardCode: q.boardCode,
          year: q.year,
          boardLabel: q.boardLabel,
          passageText: q.passageText,
          items: parseBoardQuestionItems(q.itemsJson),
        }));
      });

      return NextResponse.json(
        {
          bookPublished: settings.bookPublished,
          boardQuestions,
        },
        { headers }
      );
    }

    const cacheKey = scope === "shell" ? "book_shell" : "book_full";
    const payload = await getOrLoadCached(cacheKey, 60_000, async () => {
      const [units, boardQuestions, admissionQuestions] = await Promise.all([
        prisma.bookUnit.findMany({
          orderBy: [{ orderIndex: "asc" }, { unitNumber: "asc" }],
          include: {
            lessons: { orderBy: [{ orderIndex: "asc" }, { lessonNumber: "asc" }] },
          },
        }),
        prisma.boardQuestion.findMany({
          orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
        }),
        prisma.admissionQuestion.findMany({
          where: { linkCategory: { in: ["SYN_ANT", "SPELLING"] } },
          orderBy: [{ orderIndex: "asc" }],
        }),
      ]);

      return {
        units: units.map((u, uIdx) => ({
          id: u.id,
          unitNumber: u.unitNumber,
          titleEn: u.titleEn,
          titleBn: u.titleBn,
          lessons: u.lessons.map((l, lIdx) => {
            const includeContent = scope !== "shell" || (uIdx === 0 && lIdx === 0);
            return {
              id: l.id,
              unitId: l.unitId,
              lessonNumber: l.lessonNumber,
              titleEn: l.titleEn,
              titleBn: l.titleBn,
              contentText: includeContent ? l.contentText : "",
              contentLoaded: includeContent,
              boardWords: safeParseWordArray(l.boardWordsJson),
            };
          }),
        })),
        boardQuestions: boardQuestions.map((q) => ({
          id: q.id,
          boardCode: q.boardCode,
          year: q.year,
          boardLabel: q.boardLabel,
          passageText: q.passageText,
          items: parseBoardQuestionItems(q.itemsJson),
        })),
        admissionQuestions: admissionQuestions.map((q) => ({
          id: q.id,
          topicSlug: q.topicSlug,
          topicName: q.topicName,
          questionNumber: q.questionNumber,
          university: q.university,
          unitLabel: q.unitLabel,
          sessionLabel: q.sessionLabel,
          sourceTag: q.sourceTag,
          questionText: q.questionText,
          options: parseAdmissionOptions(q.optionsJson),
          correctOption: q.correctOption,
          correctText: q.correctText,
          explanation: q.explanation,
          linkCategory: q.linkCategory as "SYN_ANT" | "SPELLING",
          targetWord: q.targetWord,
          linkedWords: parseAdmissionLinkedWords(q.linkedWordsJson),
        })),
      };
    });

    return NextResponse.json(
      {
        bookPublished: settings.bookPublished,
        ...payload,
      },
      { headers }
    );
  } catch (err) {
    console.error("Book fetch error:", err);
    return NextResponse.json({ error: "Failed to load HSC textbook data." }, { status: 500 });
  }
}
