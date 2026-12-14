import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  normalizeBookWord,
  parseAdmissionLinkedWords,
  parseAdmissionOptions,
} from "@/lib/bookLinkerPure";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

function serializeQuestion(q: {
  id: string;
  topicSlug: string;
  topicName: string;
  subTopic: string;
  questionNumber: number;
  university: string;
  unitLabel: string;
  sessionLabel: string;
  sourceTag: string;
  passageTitle: string;
  passageText: string;
  questionText: string;
  optionsJson: string;
  correctOption: string;
  correctText: string;
  explanation: string;
  linkCategory: string;
  targetWord: string;
  linkedWordsJson: string;
  orderIndex: number;
}) {
  return {
    id: q.id,
    topicSlug: q.topicSlug,
    topicName: q.topicName,
    subTopic: q.subTopic,
    questionNumber: q.questionNumber,
    university: q.university,
    unitLabel: q.unitLabel,
    sessionLabel: q.sessionLabel,
    sourceTag: q.sourceTag,
    passageTitle: q.passageTitle,
    passageText: q.passageText,
    questionText: q.questionText,
    options: parseAdmissionOptions(q.optionsJson),
    correctOption: q.correctOption,
    correctText: q.correctText,
    explanation: q.explanation,
    linkCategory: q.linkCategory,
    targetWord: q.targetWord,
    linkedWords: parseAdmissionLinkedWords(q.linkedWordsJson),
    orderIndex: q.orderIndex,
  };
}

async function getCachedAdmissionFacets() {
  return getOrLoadCached("admission_facets", 120_000, async () => {
    const [topicFacetsRaw, uniFacetsRaw, sessionFacetsRaw] = await Promise.all([
      prisma.admissionQuestion.groupBy({
        by: ["topicSlug", "topicName"],
        _count: { _all: true },
        _min: { orderIndex: true },
        orderBy: { _min: { orderIndex: "asc" } },
      }),
      prisma.admissionQuestion.groupBy({
        by: ["university"],
        _count: { _all: true },
        orderBy: { university: "asc" },
      }),
      prisma.admissionQuestion.groupBy({
        by: ["sessionLabel"],
        _count: { _all: true },
        orderBy: { sessionLabel: "desc" },
      }),
    ]);

    return {
      topics: topicFacetsRaw.map((t) => ({
        slug: t.topicSlug,
        name: t.topicName,
        count: t._count._all,
      })),
      universities: uniFacetsRaw
        .map((u) => ({
          code: u.university,
          count: u._count._all,
        }))
        .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
      sessions: sessionFacetsRaw.map((s) => ({
        label: s.sessionLabel,
        count: s._count._all,
      })),
    };
  });
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const topic = (searchParams.get("topic") || "ALL").trim();
    const university = (searchParams.get("university") || "ALL").trim();
    const session = (searchParams.get("session") || "ALL").trim();
    const qText = (searchParams.get("q") || "").trim();
    const questionId = (searchParams.get("questionId") || "").trim();
    const wordParam = (searchParams.get("word") || "").trim();
    const skipFacets = searchParams.get("skipFacets") === "1";
    const pageRaw = Number.parseInt(searchParams.get("page") || "1", 10);
    const limitRaw = Number.parseInt(searchParams.get("limit") || "15", 10);

    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const limit =
      Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 50) : 15;

    const where: Prisma.AdmissionQuestionWhereInput = {};
    if (topic && topic !== "ALL") {
      where.topicSlug = topic;
    }
    if (university && university !== "ALL") {
      where.university = university;
    }
    if (session && session !== "ALL") {
      where.sessionLabel = session;
    }
    if (qText) {
      where.OR = [
        { questionText: { contains: qText, mode: "insensitive" } },
        { correctText: { contains: qText, mode: "insensitive" } },
        { explanation: { contains: qText, mode: "insensitive" } },
        { sourceTag: { contains: qText, mode: "insensitive" } },
        { targetWord: { contains: qText, mode: "insensitive" } },
        { passageTitle: { contains: qText, mode: "insensitive" } },
        { linkedWordsJson: { contains: qText, mode: "insensitive" } },
      ];
    }

    const [total, rows, facets, focusRaw] = await Promise.all([
      prisma.admissionQuestion.count({ where }),
      prisma.admissionQuestion.findMany({
        where,
        orderBy: [{ orderIndex: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      skipFacets ? Promise.resolve(undefined) : getCachedAdmissionFacets(),
      questionId
        ? prisma.admissionQuestion.findUnique({ where: { id: questionId } })
        : Promise.resolve(null),
    ]);

    let relatedWordMatches: Array<{
      id: string;
      sourceTag: string;
      questionNumber: number;
      topicSlug: string;
      targetWord: string;
    }> = [];

    const normWord = normalizeBookWord(wordParam);
    if (normWord) {
      const targetCategory =
        focusRaw?.linkCategory === "SPELLING" || topic === "spelling"
          ? "SPELLING"
          : focusRaw?.linkCategory === "SYN_ANT"
            ? "SYN_ANT"
            : undefined;

      const candidates = await prisma.admissionQuestion.findMany({
        where: {
          linkCategory: targetCategory
            ? targetCategory
            : { in: ["SYN_ANT", "SPELLING"] },
          linkedWordsJson: { contains: `"${normWord}"`, mode: "insensitive" },
        },
        select: {
          id: true,
          sourceTag: true,
          questionNumber: true,
          topicSlug: true,
          targetWord: true,
          linkedWordsJson: true,
        },
        orderBy: [{ orderIndex: "asc" }],
        take: 15,
      });

      relatedWordMatches = candidates
        .filter((c) =>
          parseAdmissionLinkedWords(c.linkedWordsJson).some(
            (lw) => normalizeBookWord(lw.word) === normWord
          )
        )
        .slice(0, 10)
        .map((c) => ({
          id: c.id,
          sourceTag: c.sourceTag,
          questionNumber: c.questionNumber,
          topicSlug: c.topicSlug,
          targetWord: c.targetWord,
        }));
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        questions: rows.map(serializeQuestion),
        total,
        page,
        limit,
        totalPages,
        focusQuestion: focusRaw ? serializeQuestion(focusRaw) : null,
        relatedWordMatches,
        facets,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  } catch (err) {
    console.error("Admission questions fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load University Admission MCQs." },
      { status: 500 }
    );
  }
}
