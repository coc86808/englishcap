import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  AdmissionLinkRole,
  AdmissionQuestionLinkRecord,
  AdmissionWordMatch,
  BoardQuestionRecord,
  BoardWordMatch,
  buildAdmissionWordIndexes,
  buildBoardWordIndex,
  normalizeBookWord,
  parseAdmissionLinkedWords,
  parseAdmissionOptions,
  parseBoardQuestionItems,
} from "@/lib/bookLinkerPure";

export const dynamic = "force-dynamic";

export interface WordExamBundleDto {
  boardMatches: BoardWordMatch[];
  admissionSynAntMatches: AdmissionWordMatch[];
  admissionSpellingMatches: AdmissionWordMatch[];
}

const ROLE_WEIGHT: Record<AdmissionLinkRole, number> = {
  HEADWORD: 5,
  SPELLING: 5,
  ANSWER: 4,
  SPELLING_OPTION: 3,
  SYNONYM: 3,
  ANTONYM: 3,
  RELATED: 2,
};

function dedupAndSortAdmMatches(matches: AdmissionWordMatch[]): AdmissionWordMatch[] {
  const byQ = new Map<string, AdmissionWordMatch>();
  for (const m of matches) {
    const prev = byQ.get(m.questionId);
    if (!prev || ROLE_WEIGHT[m.matchRole] > ROLE_WEIGHT[prev.matchRole]) {
      byQ.set(m.questionId, m);
    }
  }
  return Array.from(byQ.values()).sort(
    (a, b) => ROLE_WEIGHT[b.matchRole] - ROLE_WEIGHT[a.matchRole]
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { words?: unknown };
    const rawWords = Array.isArray(body.words) ? body.words : [];

    const normalizedList = Array.from(
      new Set(
        rawWords
          .map((w) => normalizeBookWord(String(w || "")))
          .filter((w) => w.length >= 2)
      )
    ).slice(0, 150);

    if (normalizedList.length === 0) {
      return NextResponse.json({ badgesByWord: {} });
    }

    const [boardRaw, admissionRaw] = await Promise.all([
      prisma.boardQuestion.findMany({ orderBy: [{ orderIndex: "asc" }, { year: "desc" }] }),
      prisma.admissionQuestion.findMany({
        where: { linkCategory: { in: ["SYN_ANT", "SPELLING"] } },
        orderBy: [{ orderIndex: "asc" }],
      }),
    ]);

    const boardRecords: BoardQuestionRecord[] = boardRaw.map((q) => ({
      id: q.id,
      boardCode: q.boardCode,
      year: q.year,
      boardLabel: q.boardLabel,
      passageText: q.passageText,
      items: parseBoardQuestionItems(q.itemsJson),
    }));

    const admRecords: AdmissionQuestionLinkRecord[] = admissionRaw.map((q) => ({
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
    }));

    const boardIndex = buildBoardWordIndex(boardRecords);
    const { synAntIndex, spellingIndex } = buildAdmissionWordIndexes(admRecords);

    const badgesByWord: Record<string, WordExamBundleDto> = {};
    for (const w of normalizedList) {
      const bMatches = boardIndex.get(w) || [];
      const synMatches = dedupAndSortAdmMatches(synAntIndex.get(w) || []);
      const spMatches = dedupAndSortAdmMatches(spellingIndex.get(w) || []);
      if (bMatches.length > 0 || synMatches.length > 0 || spMatches.length > 0) {
        badgesByWord[w] = {
          boardMatches: bMatches,
          admissionSynAntMatches: synMatches,
          admissionSpellingMatches: spMatches,
        };
      }
    }

    return NextResponse.json({ badgesByWord });
  } catch (err) {
    console.error("Word exam badges lookup error:", err);
    return NextResponse.json(
      { error: "Failed to check exam badges for words." },
      { status: 500 }
    );
  }
}
