export interface BoardQuestionItem {
  letter: string;
  word: string;
  askType: "SYNONYM" | "ANTONYM";
  answer?: string;
}

export interface BoardQuestionRecord {
  id: string;
  boardCode: string;
  year: number;
  boardLabel: string;
  passageText: string;
  items: BoardQuestionItem[];
}

export interface BoardWordMatch {
  questionId: string;
  boardLabel: string;
  boardCode: string;
  year: number;
  letter: string;
  targetWord: string;
  askType: "SYNONYM" | "ANTONYM";
  answer?: string;
  passageText: string;
}

export interface LessonToken {
  type: "boardWord" | "word" | "text";
  text: string;
  normalized?: string;
  matches?: BoardWordMatch[];
}

export function normalizeBookWord(word: string): string {
  return word.trim().toLowerCase().replace(/^[^a-z]+|[^a-z'-]+$/gi, "");
}

export function parseBoardQuestionItems(itemsJson: string): BoardQuestionItem[] {
  try {
    const parsed = JSON.parse(itemsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.word === "string")
      .map((x, idx) => ({
        letter: String(x.letter || String.fromCharCode(97 + idx)),
        word: String(x.word).trim(),
        askType: String(x.askType).toUpperCase() === "ANTONYM" ? "ANTONYM" : "SYNONYM",
        answer: typeof x.answer === "string" ? x.answer.trim() : undefined,
      }));
  } catch {
    return [];
  }
}

export function buildBoardWordIndex(
  questions: BoardQuestionRecord[]
): Map<string, BoardWordMatch[]> {
  const index = new Map<string, BoardWordMatch[]>();

  for (const q of questions) {
    for (const item of q.items) {
      const key = normalizeBookWord(item.word);
      if (!key) continue;
      const match: BoardWordMatch = {
        questionId: q.id,
        boardLabel: q.boardLabel,
        boardCode: q.boardCode,
        year: q.year,
        letter: item.letter,
        targetWord: item.word,
        askType: item.askType,
        answer: item.answer,
        passageText: q.passageText,
      };
      const existing = index.get(key) || [];
      existing.push(match);
      index.set(key, existing);
    }
  }

  return index;
}

export function tokenizeLessonWithBoardIndex(
  contentText: string,
  index: Map<string, BoardWordMatch[]>
): LessonToken[] {
  if (!contentText) return [];
  const regex = /([A-Za-z]+(?:[-'][A-Za-z]+)*)/g;
  const tokens: LessonToken[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = regex.exec(contentText)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: "text", text: contentText.slice(lastIndex, m.index) });
    }
    const rawWord = m[0];
    const norm = normalizeBookWord(rawWord);
    const matches = index.get(norm);
    if (matches && matches.length > 0) {
      tokens.push({
        type: "boardWord",
        text: rawWord,
        normalized: norm,
        matches,
      });
    } else {
      tokens.push({
        type: "word",
        text: rawWord,
        normalized: norm,
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < contentText.length) {
    tokens.push({ type: "text", text: contentText.slice(lastIndex) });
  }

  return tokens;
}

export function extractLessonBoardWords(
  contentText: string,
  index: Map<string, BoardWordMatch[]>
): string[] {
  const tokens = tokenizeLessonWithBoardIndex(contentText, index);
  const seen = new Set<string>();
  const words: string[] = [];
  for (const t of tokens) {
    if (t.type === "boardWord" && t.normalized && !seen.has(t.normalized)) {
      seen.add(t.normalized);
      words.push(t.normalized);
    }
  }
  return words;
}
