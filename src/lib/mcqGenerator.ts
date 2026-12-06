export type McqFormat = "MIXED" | "BANGLA" | "SYNONYM" | "ANTONYM" | "DEFINITION";
export type ConcreteMcqFormat = Exclude<McqFormat, "MIXED">;

export interface StudyWord {
  word: string;
  phonetic: string;
  audioUrl: string;
  partOfSpeech: string;
  englishMeaning: string;
  banglaMeaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  boardTags: string[];
}

export interface McqQuestion {
  id: string;
  format: ConcreteMcqFormat;
  word: StudyWord;
  promptEn: string;
  promptBn: string;
  options: string[];
  correctIndex: number;
  correctAnswer: string;
}

const CONCRETE_FORMATS: ConcreteMcqFormat[] = ["BANGLA", "SYNONYM", "ANTONYM", "DEFINITION"];

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function getEligibleFormats(w: StudyWord): ConcreteMcqFormat[] {
  const formats: ConcreteMcqFormat[] = [];
  if (w.banglaMeaning.trim().length > 0) formats.push("BANGLA");
  if (w.synonyms.some((s) => s.trim().length > 0)) formats.push("SYNONYM");
  if (w.antonyms.some((a) => a.trim().length > 0)) formats.push("ANTONYM");
  if (w.englishMeaning.trim().length > 0) formats.push("DEFINITION");
  return formats;
}

function buildQuestionForPair(
  w: StudyWord,
  format: ConcreteMcqFormat,
  distractorPool: StudyWord[],
  rng: () => number
): McqQuestion | null {
  let correctAnswer = "";
  let promptEn = "";
  let promptBn = "";
  const distractors: string[] = [];

  if (format === "BANGLA") {
    correctAnswer = w.banglaMeaning.trim();
    if (!correctAnswer) return null;
    promptEn = `What is the Bangla meaning of "${w.word}"?`;
    promptBn = `"${w.word}" শব্দটির বাংলা অর্থ কোনটি?`;

    const seen = new Set<string>([norm(correctAnswer)]);
    const candidates = shuffleArray(distractorPool, rng);
    for (const c of candidates) {
      const candidate = c.banglaMeaning.trim();
      const key = norm(candidate);
      if (!candidate || seen.has(key)) continue;
      seen.add(key);
      distractors.push(candidate);
      if (distractors.length >= 3) break;
    }
  } else if (format === "SYNONYM") {
    const validSynonyms = w.synonyms.map((s) => s.trim()).filter(Boolean);
    if (validSynonyms.length === 0) return null;
    const pickIdx = Math.floor(rng() * Math.min(3, validSynonyms.length));
    correctAnswer = validSynonyms[pickIdx];
    promptEn = `Choose the closest SYNONYM for "${w.word}":`;
    promptBn = `"${w.word}" শব্দটির সঠিক সমার্থক শব্দ (Synonym) কোনটি?`;

    const excluded = new Set<string>([
      norm(w.word),
      ...w.synonyms.map(norm),
      ...w.antonyms.map(norm),
    ]);
    const candidates: string[] = [];
    for (const c of distractorPool) {
      if (c.word.trim()) candidates.push(c.word.trim());
      for (const s of c.synonyms) {
        if (s.trim()) candidates.push(s.trim());
      }
    }
    const shuffled = shuffleArray(candidates, rng);
    for (const cand of shuffled) {
      const key = norm(cand);
      if (!key || excluded.has(key)) continue;
      excluded.add(key);
      distractors.push(cand);
      if (distractors.length >= 3) break;
    }
  } else if (format === "ANTONYM") {
    const validAntonyms = w.antonyms.map((a) => a.trim()).filter(Boolean);
    if (validAntonyms.length === 0) return null;
    const pickIdx = Math.floor(rng() * Math.min(3, validAntonyms.length));
    correctAnswer = validAntonyms[pickIdx];
    promptEn = `Choose the closest ANTONYM for "${w.word}":`;
    promptBn = `"${w.word}" শব্দটির সঠিক বিপরীত শব্দ (Antonym) কোনটি?`;

    const excluded = new Set<string>([
      norm(w.word),
      ...w.antonyms.map(norm),
      ...w.synonyms.map(norm),
    ]);
    const candidates: string[] = [];
    for (const c of distractorPool) {
      if (c.word.trim()) candidates.push(c.word.trim());
      for (const a of c.antonyms) {
        if (a.trim()) candidates.push(a.trim());
      }
    }
    const shuffled = shuffleArray(candidates, rng);
    for (const cand of shuffled) {
      const key = norm(cand);
      if (!key || excluded.has(key)) continue;
      excluded.add(key);
      distractors.push(cand);
      if (distractors.length >= 3) break;
    }
  } else {
    correctAnswer = w.englishMeaning.trim();
    if (!correctAnswer) return null;
    promptEn = `Which English definition matches "${w.word}"?`;
    promptBn = `"${w.word}" শব্দটির সঠিক ইংরেজি ব্যাখ্যা কোনটি?`;

    const seen = new Set<string>([norm(correctAnswer)]);
    const candidates = shuffleArray(distractorPool, rng);
    for (const c of candidates) {
      const candidate = c.englishMeaning.trim();
      const key = norm(candidate);
      if (!candidate || seen.has(key)) continue;
      seen.add(key);
      distractors.push(candidate);
      if (distractors.length >= 3) break;
    }
  }

  if (distractors.length < 3) return null;

  const options = shuffleArray([correctAnswer, ...distractors.slice(0, 3)], rng);
  const correctIndex = options.indexOf(correctAnswer);
  if (correctIndex === -1) return null;

  return {
    id: `${norm(w.word)}_${format}_${Math.floor(rng() * 1e6)}`,
    format,
    word: w,
    promptEn,
    promptBn,
    options,
    correctIndex,
    correctAnswer,
  };
}

export function generateMcqQuestions(params: {
  targetWords: StudyWord[];
  distractorPool: StudyWord[];
  format: McqFormat;
  count: number | "ALL";
  rng?: () => number;
}): McqQuestion[] {
  const rng = params.rng ?? Math.random;

  // Deduplicate targetWords by lowercase word
  const uniqueTargets: StudyWord[] = [];
  const seenTargets = new Set<string>();
  for (const w of params.targetWords) {
    const k = norm(w.word);
    if (!k || seenTargets.has(k)) continue;
    seenTargets.add(k);
    uniqueTargets.push(w);
  }

  if (uniqueTargets.length === 0) return [];

  const poolMap = new Map<string, StudyWord>();
  for (const w of [...params.distractorPool, ...uniqueTargets]) {
    const k = norm(w.word);
    if (k && !poolMap.has(k)) poolMap.set(k, w);
  }
  const combinedPool = Array.from(poolMap.values());

  const shuffledTargets = shuffleArray(uniqueTargets, rng);
  const desiredCount =
    params.count === "ALL" ? shuffledTargets.length : Math.max(1, params.count);

  const questions: McqQuestion[] = [];
  const usedPairs = new Set<string>();

  if (params.format !== "MIXED") {
    for (const w of shuffledTargets) {
      if (questions.length >= desiredCount) break;
      const q = buildQuestionForPair(w, params.format, combinedPool, rng);
      if (q) {
        usedPairs.add(`${norm(w.word)}::${params.format}`);
        questions.push(q);
      }
    }
    return shuffleArray(questions, rng);
  }

  // Pass 1: Balanced cycle across all 4 formats (~25% each where eligible)
  let formatCursor = 0;
  for (const w of shuffledTargets) {
    if (questions.length >= desiredCount) break;
    const eligible = getEligibleFormats(w);
    if (eligible.length === 0) continue;

    let chosenQuestion: McqQuestion | null = null;
    for (let offset = 0; offset < CONCRETE_FORMATS.length; offset++) {
      const candidateFormat = CONCRETE_FORMATS[(formatCursor + offset) % CONCRETE_FORMATS.length];
      if (!eligible.includes(candidateFormat)) continue;
      const built = buildQuestionForPair(w, candidateFormat, combinedPool, rng);
      if (built) {
        chosenQuestion = built;
        usedPairs.add(`${norm(w.word)}::${candidateFormat}`);
        formatCursor = (formatCursor + offset + 1) % CONCRETE_FORMATS.length;
        break;
      }
    }
    if (chosenQuestion) {
      questions.push(chosenQuestion);
    }
  }

  // Pass 2: If lesson has fewer words than desiredCount, expand using unused eligible formats per word
  if (questions.length < desiredCount) {
    let added = true;
    while (questions.length < desiredCount && added) {
      added = false;
      const roundWords = shuffleArray(shuffledTargets, rng);
      for (const w of roundWords) {
        if (questions.length >= desiredCount) break;
        const eligible = getEligibleFormats(w);
        for (const offset of [0, 1, 2, 3]) {
          const fmt = CONCRETE_FORMATS[(formatCursor + offset) % CONCRETE_FORMATS.length];
          if (!eligible.includes(fmt)) continue;
          const pairKey = `${norm(w.word)}::${fmt}`;
          if (usedPairs.has(pairKey)) continue;
          const built = buildQuestionForPair(w, fmt, combinedPool, rng);
          if (built) {
            usedPairs.add(pairKey);
            questions.push(built);
            formatCursor = (formatCursor + offset + 1) % CONCRETE_FORMATS.length;
            added = true;
            break;
          }
        }
      }
    }
  }

  return shuffleArray(questions, rng);
}
