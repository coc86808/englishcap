import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseBoardQuestionItems, normalizeBookWord } from "@/lib/bookLinkerPure";
import { lookupWordsFastBatch, safeParseStringArray } from "@/lib/wordLookup";
import { StudyWord } from "@/lib/mcqGenerator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const unitIdParam = searchParams.get("unitId")?.trim() || "";
    const lessonIdParam = searchParams.get("lessonId")?.trim() || "";
    const unitNumberParam = searchParams.get("unitNumber")?.trim() || "";

    const [units, boardQuestions] = await Promise.all([
      prisma.bookUnit.findMany({
        orderBy: [{ orderIndex: "asc" }, { unitNumber: "asc" }],
        include: {
          lessons: {
            orderBy: [{ orderIndex: "asc" }, { lessonNumber: "asc" }],
            select: {
              id: true,
              lessonNumber: true,
              titleEn: true,
              titleBn: true,
              boardWordsJson: true,
            },
          },
        },
      }),
      prisma.boardQuestion.findMany({
        orderBy: [{ orderIndex: "asc" }, { year: "desc" }],
        select: {
          boardLabel: true,
          itemsJson: true,
        },
      }),
    ]);

    // Build concise board tags per word (e.g., "DB 25", "JB 24")
    const wordToTags = new Map<string, string[]>();
    for (const bq of boardQuestions) {
      const conciseLabel = bq.boardLabel.replace(/^Q\d+\s*·\s*/i, "").trim();
      const shortTag = conciseLabel.split(",")[0]?.trim() || conciseLabel;
      const items = parseBoardQuestionItems(bq.itemsJson);
      for (const it of items) {
        const key = normalizeBookWord(it.word);
        if (!key) continue;
        const existing = wordToTags.get(key) || [];
        if (shortTag && !existing.includes(shortTag) && existing.length < 3) {
          existing.push(shortTag);
          wordToTags.set(key, existing);
        }
      }
    }

    // Collect full curriculum vocabulary pool for distractor generation
    const allCurriculumWords: string[] = [];
    const allSeen = new Set<string>();
    for (const u of units) {
      for (const l of u.lessons) {
        for (const rawW of safeParseStringArray(l.boardWordsJson)) {
          const nw = normalizeBookWord(rawW);
          if (nw && !allSeen.has(nw)) {
            allSeen.add(nw);
            allCurriculumWords.push(nw);
          }
        }
      }
    }

    // Resolve target unit / lesson scope
    let selectedUnit = units.find((u) => u.id === unitIdParam);
    if (!selectedUnit && unitNumberParam) {
      const parsedNum = Number(unitNumberParam);
      if (Number.isFinite(parsedNum)) {
        selectedUnit = units.find((u) => u.unitNumber === parsedNum);
      }
    }

    let selectedLesson = undefined as (typeof units)[number]["lessons"][number] | undefined;
    if (lessonIdParam && lessonIdParam !== "ALL") {
      if (selectedUnit) {
        selectedLesson = selectedUnit.lessons.find((l) => l.id === lessonIdParam);
      } else {
        for (const u of units) {
          const found = u.lessons.find((l) => l.id === lessonIdParam);
          if (found) {
            selectedUnit = u;
            selectedLesson = found;
            break;
          }
        }
      }
    }

    const targetWordList: string[] = [];
    const targetSeen = new Set<string>();
    const pushTargetWords = (rawList: string[]) => {
      for (const rawW of rawList) {
        const nw = normalizeBookWord(rawW);
        if (nw && !targetSeen.has(nw)) {
          targetSeen.add(nw);
          targetWordList.push(nw);
        }
      }
    };

    let scopeLabelEn = "All Units (Units 1–11)";
    let scopeLabelBn = "সব ইউনিট (ইউনিট ১–১১)";

    if (selectedLesson && selectedUnit) {
      pushTargetWords(safeParseStringArray(selectedLesson.boardWordsJson));
      scopeLabelEn = `Unit ${selectedUnit.unitNumber} · Lesson ${selectedLesson.lessonNumber}: ${selectedLesson.titleEn}`;
      scopeLabelBn = `ইউনিট ${selectedUnit.unitNumber} · লেসন ${selectedLesson.lessonNumber}: ${selectedLesson.titleEn}`;
    } else if (selectedUnit) {
      for (const l of selectedUnit.lessons) {
        pushTargetWords(safeParseStringArray(l.boardWordsJson));
      }
      scopeLabelEn = `Unit ${selectedUnit.unitNumber}: ${selectedUnit.titleEn} (All Lessons)`;
      scopeLabelBn = `ইউনিট ${selectedUnit.unitNumber}: ${selectedUnit.titleBn || selectedUnit.titleEn} (সব লেসন)`;
    } else {
      pushTargetWords(allCurriculumWords);
    }

    // Single batch query to hydrate all curriculum words (221 words pre-cached in WordCache)
    const hydratedAll = await lookupWordsFastBatch(allCurriculumWords, 250, 6);
    const studyWordMap = new Map<string, StudyWord>();
    const distractorPool: StudyWord[] = [];

    for (const item of hydratedAll) {
      const key = normalizeBookWord(item.word);
      const sw: StudyWord = {
        word: item.word,
        phonetic: item.phonetic,
        audioUrl: item.audioUrl,
        partOfSpeech: item.partOfSpeech,
        englishMeaning: item.englishMeaning,
        banglaMeaning: item.banglaMeaning,
        synonyms: item.synonyms,
        antonyms: item.antonyms,
        exampleSentence: item.exampleSentence,
        boardTags: wordToTags.get(key) || [],
      };
      studyWordMap.set(key, sw);
      distractorPool.push(sw);
    }

    const words: StudyWord[] = targetWordList
      .map((w) => studyWordMap.get(w))
      .filter((w): w is StudyWord => Boolean(w));

    return NextResponse.json({
      scopeLabelEn,
      scopeLabelBn,
      wordCount: words.length,
      words,
      distractorPool,
    });
  } catch (err) {
    console.error("Study words fetch error:", err);
    return NextResponse.json({ error: "Failed to load vocabulary words for study." }, { status: 500 });
  }
}
