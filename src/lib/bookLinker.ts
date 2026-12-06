import { prisma } from "@/lib/prisma";
import {
  BoardQuestionRecord,
  buildBoardWordIndex,
  extractLessonBoardWords,
  parseBoardQuestionItems,
} from "@/lib/bookLinkerPure";

export * from "@/lib/bookLinkerPure";

export async function reindexAllLessonsBoardWords(): Promise<number> {
  const [questionsRaw, lessons] = await Promise.all([
    prisma.boardQuestion.findMany({ orderBy: { orderIndex: "asc" } }),
    prisma.bookLesson.findMany(),
  ]);

  const questions: BoardQuestionRecord[] = questionsRaw.map((q) => ({
    id: q.id,
    boardCode: q.boardCode,
    year: q.year,
    boardLabel: q.boardLabel,
    passageText: q.passageText,
    items: parseBoardQuestionItems(q.itemsJson),
  }));

  const index = buildBoardWordIndex(questions);
  let updatedCount = 0;

  for (const lesson of lessons) {
    const boardWords = extractLessonBoardWords(lesson.contentText, index);
    await prisma.bookLesson.update({
      where: { id: lesson.id },
      data: { boardWordsJson: JSON.stringify(boardWords) },
    });
    updatedCount++;
  }

  return updatedCount;
}
