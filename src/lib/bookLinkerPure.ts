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

export interface AdmissionOption {
  letter: string;
  text: string;
}

export type AdmissionLinkRole =
  | "HEADWORD"
  | "ANSWER"
  | "SYNONYM"
  | "ANTONYM"
  | "RELATED"
  | "SPELLING"
  | "SPELLING_OPTION";

export interface AdmissionLinkedWord {
  word: string;
  role: AdmissionLinkRole;
  via?: string;
}

export interface AdmissionQuestionLinkRecord {
  id: string;
  topicSlug: string;
  topicName: string;
  questionNumber: number;
  university: string;
  unitLabel: string;
  sessionLabel: string;
  sourceTag: string;
  questionText: string;
  options: AdmissionOption[];
  correctOption: string;
  correctText: string;
  explanation: string;
  linkCategory: "SYN_ANT" | "SPELLING" | "NONE";
  targetWord: string;
  linkedWords: AdmissionLinkedWord[];
}

export interface AdmissionWordMatch {
  questionId: string;
  topicSlug: string;
  topicName: string;
  questionNumber: number;
  university: string;
  unitLabel: string;
  sessionLabel: string;
  sourceTag: string;
  questionText: string;
  options: AdmissionOption[];
  correctOption: string;
  correctText: string;
  explanation: string;
  linkCategory: "SYN_ANT" | "SPELLING";
  targetWord: string;
  matchRole: AdmissionLinkRole;
  viaWord?: string;
}

export interface EnrichedLessonToken {
  type: "highlight" | "word" | "text";
  text: string;
  normalized?: string;
  boardMatches?: BoardWordMatch[];
  admissionSynAntMatches?: AdmissionWordMatch[];
  admissionSpellingMatches?: AdmissionWordMatch[];
}

export function parseAdmissionOptions(optionsJson: string): AdmissionOption[] {
  try {
    const parsed = JSON.parse(optionsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.letter === "string" && typeof x.text === "string")
      .map((x) => ({
        letter: String(x.letter).trim(),
        text: String(x.text).trim(),
      }));
  } catch {
    return [];
  }
}

export function parseAdmissionLinkedWords(linkedWordsJson: string): AdmissionLinkedWord[] {
  try {
    const parsed = JSON.parse(linkedWordsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.word === "string" && typeof x.role === "string")
      .map((x) => ({
        word: String(x.word).trim().toLowerCase(),
        role: String(x.role).trim() as AdmissionLinkRole,
        via: typeof x.via === "string" && x.via.trim() ? x.via.trim().toLowerCase() : undefined,
      }));
  } catch {
    return [];
  }
}

export function buildAdmissionWordIndexes(questions: AdmissionQuestionLinkRecord[]): {
  synAntIndex: Map<string, AdmissionWordMatch[]>;
  spellingIndex: Map<string, AdmissionWordMatch[]>;
} {
  const synAntIndex = new Map<string, AdmissionWordMatch[]>();
  const spellingIndex = new Map<string, AdmissionWordMatch[]>();

  for (const q of questions) {
    if (q.linkCategory !== "SYN_ANT" && q.linkCategory !== "SPELLING") {
      continue;
    }
    const targetMap = q.linkCategory === "SPELLING" ? spellingIndex : synAntIndex;
    for (const lw of q.linkedWords) {
      const key = normalizeBookWord(lw.word);
      if (!key) continue;
      const match: AdmissionWordMatch = {
        questionId: q.id,
        topicSlug: q.topicSlug,
        topicName: q.topicName,
        questionNumber: q.questionNumber,
        university: q.university,
        unitLabel: q.unitLabel,
        sessionLabel: q.sessionLabel,
        sourceTag: q.sourceTag,
        questionText: q.questionText,
        options: q.options,
        correctOption: q.correctOption,
        correctText: q.correctText,
        explanation: q.explanation,
        linkCategory: q.linkCategory,
        targetWord: q.targetWord,
        matchRole: lw.role,
        viaWord: lw.via,
      };
      const existing = targetMap.get(key) || [];
      existing.push(match);
      targetMap.set(key, existing);
    }
  }

  return { synAntIndex, spellingIndex };
}

export function tokenizeLessonEnriched(
  contentText: string,
  boardIndex: Map<string, BoardWordMatch[]>,
  synAntIndex: Map<string, AdmissionWordMatch[]>,
  spellingIndex: Map<string, AdmissionWordMatch[]>
): EnrichedLessonToken[] {
  if (!contentText) return [];
  const regex = /([A-Za-z]+(?:[-'][A-Za-z]+)*)/g;
  const tokens: EnrichedLessonToken[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = regex.exec(contentText)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: "text", text: contentText.slice(lastIndex, m.index) });
    }
    const rawWord = m[0];
    const norm = normalizeBookWord(rawWord);
    const boardMatches = boardIndex.get(norm);
    const admissionSynAntMatches = synAntIndex.get(norm);
    const admissionSpellingMatches = spellingIndex.get(norm);

    const hasBoard = Boolean(boardMatches && boardMatches.length > 0);
    const hasSynAnt = Boolean(admissionSynAntMatches && admissionSynAntMatches.length > 0);
    const hasSpelling = Boolean(admissionSpellingMatches && admissionSpellingMatches.length > 0);

    if (hasBoard || hasSynAnt || hasSpelling) {
      tokens.push({
        type: "highlight",
        text: rawWord,
        normalized: norm,
        boardMatches: hasBoard ? boardMatches : undefined,
        admissionSynAntMatches: hasSynAnt ? admissionSynAntMatches : undefined,
        admissionSpellingMatches: hasSpelling ? admissionSpellingMatches : undefined,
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

