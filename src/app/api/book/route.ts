import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import {
  parseAdmissionLinkedWords,
  parseAdmissionOptions,
  parseBoardQuestionItems,
} from "@/lib/bookLinker";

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
        admissionQuestions: [],
      });
    }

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
    });
  } catch (err) {
    console.error("Book fetch error:", err);
    return NextResponse.json({ error: "Failed to load HSC textbook data." }, { status: 500 });
  }
}
