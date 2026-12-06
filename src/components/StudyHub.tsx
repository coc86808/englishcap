"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import {
  ConcreteMcqFormat,
  generateMcqQuestions,
  McqFormat,
  McqQuestion,
  shuffleArray,
  StudyWord,
} from "@/lib/mcqGenerator";
import { ClientFlashcard } from "@/lib/types";
import { FlashcardStageSkeleton, StudySetupSkeleton } from "@/components/Skeletons";
import styles from "./StudyHub.module.css";

interface CurriculumLesson {
  id: string;
  lessonNumber: string;
  titleEn: string;
  titleBn: string;
  wordCount: number;
}

interface CurriculumUnit {
  id: string;
  unitNumber: number;
  titleEn: string;
  titleBn: string;
  wordCount: number;
  lessons: CurriculumLesson[];
}

interface WeakWordItem extends StudyWord {
  misses: number;
  streak: number;
}

interface ScopeWordsResponse {
  scopeLabelEn: string;
  scopeLabelBn: string;
  wordCount: number;
  words: StudyWord[];
  distractorPool: StudyWord[];
}

const WEAK_STORAGE_KEY = "englishcap_weak_words";

function toClientFlashcardInput(w: StudyWord): Omit<ClientFlashcard, "id"> {
  return {
    word: w.word,
    phonetic: w.phonetic || "",
    audioUrl: w.audioUrl || "",
    partOfSpeech: w.partOfSpeech || "",
    englishMeaning: w.englishMeaning || "",
    banglaMeaning: w.banglaMeaning || "",
    synonyms: w.synonyms || [],
    antonyms: w.antonyms || [],
    exampleSentence: w.exampleSentence || "",
  };
}

function fromClientFlashcard(c: ClientFlashcard): StudyWord {
  return {
    word: c.word,
    phonetic: c.phonetic || "",
    audioUrl: c.audioUrl || "",
    partOfSpeech: c.partOfSpeech || "",
    englishMeaning: c.englishMeaning || "",
    banglaMeaning: c.banglaMeaning || "",
    synonyms: c.synonyms || [],
    antonyms: c.antonyms || [],
    exampleSentence: c.exampleSentence || "",
    boardTags: [],
  };
}

function formatBadgeLabel(fmt: ConcreteMcqFormat, lang: "en" | "bn"): string {
  if (fmt === "BANGLA") return lang === "bn" ? "বাংলা অর্থ" : "BANGLA MEANING";
  if (fmt === "SYNONYM") return lang === "bn" ? "সমার্থক (Synonym)" : "SYNONYM";
  if (fmt === "ANTONYM") return lang === "bn" ? "বিপরীত (Antonym)" : "ANTONYM";
  return lang === "bn" ? "ইংরেজি ব্যাখ্যা" : "DEFINITION";
}

export function StudyHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    lang,
    t,
    user,
    studioCards,
    addCardsToStudio,
    loadPackIntoStudio,
    openAuthModal,
  } = useApp();

  // Top mode tab
  const initialMode = searchParams.get("mode") === "flashcards" ? "flashcards" : "mcq";
  const initialSourceParam = searchParams.get("source");
  const initialUnitParam = searchParams.get("unitId") || "ALL";
  const initialLessonParam = searchParams.get("lessonId") || "ALL";

  const [mode, setMode] = useState<"mcq" | "flashcards">(initialMode);

  // Curriculum state
  const [units, setUnits] = useState<CurriculumUnit[]>([]);
  const [totalUniqueWords, setTotalUniqueWords] = useState(0);
  const [curriculumLoading, setCurriculumLoading] = useState(true);

  const [selectedUnitId, setSelectedUnitId] = useState<string>(initialUnitParam);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialLessonParam);

  // Client cache for fetched scope words
  const scopeCacheRef = useRef<Map<string, ScopeWordsResponse>>(new Map());
  const [globalDistractorPool, setGlobalDistractorPool] = useState<StudyWord[]>([]);

  // Weak words persistence
  const [weakWords, setWeakWords] = useState<WeakWordItem[]>([]);
  const [weakHydrated, setWeakHydrated] = useState(false);

  // MCQ setup & active quiz state
  const [mcqFormat, setMcqFormat] = useState<McqFormat>("MIXED");
  const [mcqCount, setMcqCount] = useState<number | "ALL">(10);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [phase, setPhase] = useState<"setup" | "playing" | "results">("setup");
  const [quizScopeLabel, setQuizScopeLabel] = useState("");
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOutCurrent, setTimedOutCurrent] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [answers, setAnswers] = useState<
    Array<{ question: McqQuestion; pickedIndex: number | null; isCorrect: boolean }>
  >([]);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [quizError, setQuizError] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // 3D Flashcards state
  const [cardSource, setCardSource] = useState<"curriculum" | "studio" | "weak">(
    initialSourceParam === "studio"
      ? "studio"
      : initialSourceParam === "weak"
      ? "weak"
      : "curriculum"
  );
  const [studyDeck, setStudyDeck] = useState<StudyWord[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loadingCards, setLoadingCards] = useState(false);

  // Load weak words from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(WEAK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setWeakWords(parsed);
      }
    } catch {
      // ignore storage failure
    }
    setWeakHydrated(true);
  }, []);

  useEffect(() => {
    if (!weakHydrated) return;
    try {
      localStorage.setItem(WEAK_STORAGE_KEY, JSON.stringify(weakWords));
    } catch {
      // ignore
    }
  }, [weakWords, weakHydrated]);

  // Fetch curriculum Units & Lessons
  useEffect(() => {
    let active = true;
    fetch("/api/study/curriculum", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const loadedUnits: CurriculumUnit[] = Array.isArray(data?.units) ? data.units : [];
        setUnits(loadedUnits);
        setTotalUniqueWords(Number(data?.totalUniqueWords || 0));

        // Sync initial URL query unit/lesson safely
        if (initialLessonParam !== "ALL") {
          for (const u of loadedUnits) {
            if (u.lessons.some((l) => l.id === initialLessonParam)) {
              setSelectedUnitId(u.id);
              setSelectedLessonId(initialLessonParam);
              break;
            }
          }
        } else if (initialUnitParam !== "ALL") {
          const exists = loadedUnits.some((u) => u.id === initialUnitParam);
          if (!exists) setSelectedUnitId("ALL");
        }
      })
      .finally(() => {
        if (active) setCurriculumLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialUnitParam, initialLessonParam]);

  const activeUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) || null,
    [units, selectedUnitId]
  );

  const activeLesson = useMemo(() => {
    if (!activeUnit || selectedLessonId === "ALL") return null;
    return activeUnit.lessons.find((l) => l.id === selectedLessonId) || null;
  }, [activeUnit, selectedLessonId]);

  const selectedScopeWordCount = useMemo(() => {
    if (activeLesson) return activeLesson.wordCount;
    if (activeUnit) return activeUnit.wordCount;
    return totalUniqueWords;
  }, [activeLesson, activeUnit, totalUniqueWords]);

  const selectedScopeLabel = useMemo(() => {
    if (activeLesson && activeUnit) {
      return lang === "bn"
        ? `ইউনিট ${activeUnit.unitNumber} · লেসন ${activeLesson.lessonNumber}: ${activeLesson.titleEn}`
        : `Unit ${activeUnit.unitNumber} · Lesson ${activeLesson.lessonNumber}: ${activeLesson.titleEn}`;
    }
    if (activeUnit) {
      return lang === "bn"
        ? `ইউনিট ${activeUnit.unitNumber}: ${activeUnit.titleBn || activeUnit.titleEn} (সব লেসন)`
        : `Unit ${activeUnit.unitNumber}: ${activeUnit.titleEn} (All Lessons)`;
    }
    return t("studyAllUnits");
  }, [activeLesson, activeUnit, lang, t]);

  const fetchScopeWords = useCallback(
    async (unitId: string, lessonId: string): Promise<ScopeWordsResponse> => {
      const cacheKey = `${unitId}::${lessonId}`;
      const cached = scopeCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const params = new URLSearchParams();
      if (unitId && unitId !== "ALL") params.set("unitId", unitId);
      if (lessonId && lessonId !== "ALL") params.set("lessonId", lessonId);
      const res = await fetch(`/api/study/words?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.words)) {
        throw new Error(data?.error || "Failed to load words for this unit/lesson.");
      }
      const typed = data as ScopeWordsResponse;
      scopeCacheRef.current.set(cacheKey, typed);
      if (typed.distractorPool.length > globalDistractorPool.length) {
        setGlobalDistractorPool(typed.distractorPool);
      }
      return typed;
    },
    [globalDistractorPool.length]
  );

  const recordWeakWordOutcome = useCallback((word: StudyWord, isCorrect: boolean) => {
    const key = word.word.trim().toLowerCase();
    setWeakWords((prev) => {
      const idx = prev.findIndex((item) => item.word.trim().toLowerCase() === key);
      if (isCorrect) {
        if (idx === -1) return prev;
        const current = prev[idx];
        const nextStreak = current.streak + 1;
        if (nextStreak >= 3) {
          return prev.filter((_, i) => i !== idx);
        }
        const next = [...prev];
        next[idx] = { ...current, streak: nextStreak };
        return next;
      } else {
        if (idx === -1) {
          return [{ ...word, misses: 1, streak: 0 }, ...prev];
        }
        const next = [...prev];
        next[idx] = {
          ...word,
          misses: next[idx].misses + 1,
          streak: 0,
        };
        return next;
      }
    });
  }, []);

  const playAudio = useCallback((word: StudyWord) => {
    if (word.audioUrl) {
      const audio = new Audio(word.audioUrl);
      audio.play().catch(() => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(word.word);
          u.lang = "en-US";
          window.speechSynthesis.speak(u);
        }
      });
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(word.word);
      u.lang = "en-US";
      window.speechSynthesis.speak(u);
    }
  }, []);

  // Start MCQ from Unit & Lesson
  async function startUnitLessonMcq() {
    setQuizError("");
    setToastMsg("");
    setLoadingQuiz(true);
    try {
      const payload = await fetchScopeWords(selectedUnitId, selectedLessonId);
      const generated = generateMcqQuestions({
        targetWords: payload.words,
        distractorPool: payload.distractorPool,
        format: mcqFormat,
        count: mcqCount,
      });

      if (generated.length === 0) {
        setQuizError(
          lang === "bn"
            ? "এই লেসন ও প্রশ্নের ধরনে পর্যাপ্ত শব্দ নেই। অনুগ্রহ করে 'Mixed' অথবা পুরো ইউনিট বাছাই করুন।"
            : "Not enough matching words for this filter in the selected lesson. Try 'Mixed' or 'All Lessons'."
        );
        return;
      }

      setQuizScopeLabel(lang === "bn" ? payload.scopeLabelBn : payload.scopeLabelEn);
      setQuestions(generated);
      setQIndex(0);
      setSelectedOption(null);
      setTimedOutCurrent(false);
      setTimeLeft(30);
      setAnswers([]);
      setShowReview(false);
      setPhase("playing");
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : "Failed to start quiz.");
    } finally {
      setLoadingQuiz(false);
    }
  }

  // Start targeted MCQ on specific list (e.g. Missed or Weak words)
  async function startCustomWordMcq(customWords: StudyWord[], label: string) {
    if (customWords.length === 0) return;
    setQuizError("");
    setToastMsg("");
    setLoadingQuiz(true);
    try {
      let pool = globalDistractorPool;
      if (pool.length < 15) {
        const allScope = await fetchScopeWords("ALL", "ALL");
        pool = allScope.distractorPool;
      }
      const generated = generateMcqQuestions({
        targetWords: customWords,
        distractorPool: pool,
        format: "MIXED",
        count: Math.min(20, Math.max(customWords.length, 5)),
      });
      if (generated.length === 0) {
        setQuizError("Need at least a few enriched words to build MCQs.");
        return;
      }
      setQuizScopeLabel(label);
      setQuestions(generated);
      setQIndex(0);
      setSelectedOption(null);
      setTimedOutCurrent(false);
      setTimeLeft(30);
      setAnswers([]);
      setShowReview(false);
      setMode("mcq");
      setPhase("playing");
    } catch {
      setQuizError("Could not build targeted quiz.");
    } finally {
      setLoadingQuiz(false);
    }
  }

  const currentQuestion = questions[qIndex] || null;
  const isAnswered = selectedOption !== null || timedOutCurrent;

  const submitAnswer = useCallback(
    (optionIdx: number) => {
      if (!currentQuestion || selectedOption !== null || timedOutCurrent) return;
      const isCorrect = optionIdx === currentQuestion.correctIndex;
      setSelectedOption(optionIdx);
      setAnswers((prev) => [
        ...prev,
        { question: currentQuestion, pickedIndex: optionIdx, isCorrect },
      ]);
      recordWeakWordOutcome(currentQuestion.word, isCorrect);
    },
    [currentQuestion, selectedOption, timedOutCurrent, recordWeakWordOutcome]
  );

  const handleNextQuestion = useCallback(() => {
    if (qIndex + 1 >= questions.length) {
      setPhase("results");
    } else {
      setQIndex((prev) => prev + 1);
      setSelectedOption(null);
      setTimedOutCurrent(false);
      setTimeLeft(30);
    }
  }, [qIndex, questions.length]);

  // Countdown timer when timerEnabled & active MCQ
  useEffect(() => {
    if (mode !== "mcq" || phase !== "playing" || !timerEnabled || isAnswered || !currentQuestion) {
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimedOutCurrent(true);
          setAnswers((a) => [
            ...a,
            { question: currentQuestion, pickedIndex: null, isCorrect: false },
          ]);
          recordWeakWordOutcome(currentQuestion.word, false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, phase, timerEnabled, isAnswered, currentQuestion, recordWeakWordOutcome]);

  // Keyboard shortcuts for MCQ & 3D Flashcards
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (mode === "mcq" && phase === "playing" && currentQuestion) {
        if (!isAnswered) {
          const map: Record<string, number> = {
            "1": 0,
            "2": 1,
            "3": 2,
            "4": 3,
            a: 0,
            b: 1,
            c: 2,
            d: 3,
          };
          const picked = map[e.key.toLowerCase()];
          if (picked !== undefined && picked < currentQuestion.options.length) {
            e.preventDefault();
            submitAnswer(picked);
          }
        } else if (e.key === "Enter") {
          e.preventDefault();
          handleNextQuestion();
        }
      } else if (mode === "flashcards" && studyDeck.length > 0) {
        if (e.key === " ") {
          e.preventDefault();
          setIsFlipped((f) => !f);
        } else if (e.key === "ArrowRight") {
          setIsFlipped(false);
          setCardIdx((i) => (i + 1) % studyDeck.length);
        } else if (e.key === "ArrowLeft") {
          setIsFlipped(false);
          setCardIdx((i) => (i - 1 + studyDeck.length) % studyDeck.length);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, phase, currentQuestion, isAnswered, submitAnswer, handleNextQuestion, studyDeck.length]);

  // Load 3D flashcard deck whenever source or unit/lesson changes in flashcards mode
  const loadFlashcardDeck = useCallback(
    async (src: "curriculum" | "studio" | "weak") => {
      setLoadingCards(true);
      setIsFlipped(false);
      setCardIdx(0);
      try {
        if (src === "studio") {
          setStudyDeck(studioCards.map(fromClientFlashcard));
          return;
        }
        if (src === "weak") {
          setStudyDeck([...weakWords]);
          return;
        }
        const payload = await fetchScopeWords(selectedUnitId, selectedLessonId);
        setStudyDeck(payload.words);
      } finally {
        setLoadingCards(false);
      }
    },
    [fetchScopeWords, selectedUnitId, selectedLessonId, studioCards, weakWords]
  );

  useEffect(() => {
    if (mode === "flashcards") {
      loadFlashcardDeck(cardSource);
    }
    // Intentionally sync on mode/source/scope change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, cardSource, selectedUnitId, selectedLessonId]);

  // Results computed stats
  const correctCount = useMemo(() => answers.filter((a) => a.isCorrect).length, [answers]);
  const accuracyPct = useMemo(
    () => (answers.length > 0 ? Math.round((correctCount / answers.length) * 100) : 0),
    [answers.length, correctCount]
  );

  const missedUniqueWords = useMemo(() => {
    const map = new Map<string, StudyWord>();
    for (const a of answers) {
      if (!a.isCorrect) {
        const k = a.question.word.word.toLowerCase();
        if (!map.has(k)) map.set(k, a.question.word);
      }
    }
    return Array.from(map.values());
  }, [answers]);

  const formatBreakdown = useMemo(() => {
    const stats: Record<ConcreteMcqFormat, { right: number; total: number }> = {
      BANGLA: { right: 0, total: 0 },
      SYNONYM: { right: 0, total: 0 },
      ANTONYM: { right: 0, total: 0 },
      DEFINITION: { right: 0, total: 0 },
    };
    for (const a of answers) {
      stats[a.question.format].total += 1;
      if (a.isCorrect) stats[a.question.format].right += 1;
    }
    return stats;
  }, [answers]);

  function handleAddMissedToStudio() {
    if (missedUniqueWords.length === 0) return;
    addCardsToStudio(missedUniqueWords.map(toClientFlashcardInput));
    setToastMsg(
      lang === "bn"
        ? `${missedUniqueWords.length}টি দুর্বল শব্দ আপনার ফ্ল্যাশকার্ড স্টুডিওতে যুক্ত হয়েছে!`
        : `Added ${missedUniqueWords.length} missed words to Flashcard Studio!`
    );
  }

  function handleOrderWeakSet(wordsList: StudyWord[], title: string) {
    if (wordsList.length === 0) return;
    loadPackIntoStudio(title, wordsList.map(toClientFlashcardInput));
    if (!user) {
      openAuthModal({ type: "order" });
    } else {
      router.push("/order");
    }
  }

  const activeFlashcard = studyDeck[cardIdx] || null;

  return (
    <div className="container page-shell">
      <div className={styles.heroWrap}>
        <span className="badge badge-green">{t("heroBadge")}</span>
        <h1 className={`${styles.heroTitle} ${lang === "bn" ? "bn-text" : ""}`}>
          {t("studyTitle")}
        </h1>
        <p className={`${styles.heroSub} ${lang === "bn" ? "bn-text" : ""}`}>
          {t("studySubtitle")}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className={styles.tabBar} role="tablist" aria-label="Study Mode">
        <button
          type="button"
          id="tab-mcq-practice"
          role="tab"
          aria-selected={mode === "mcq"}
          className={`${styles.tabBtn} ${mode === "mcq" ? styles.tabBtnActive : ""}`}
          onClick={() => setMode("mcq")}
        >
          {t("studyTabMcq")}
        </button>
        <button
          type="button"
          id="tab-3d-flashcards"
          role="tab"
          aria-selected={mode === "flashcards"}
          className={`${styles.tabBtn} ${mode === "flashcards" ? styles.tabBtnActive : ""}`}
          onClick={() => setMode("flashcards")}
        >
          {t("studyTabFlashcards")}
        </button>
      </div>

      {toastMsg && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {toastMsg}
        </div>
      )}

      {/* ==================== TAB 1: UNIT & LESSON MCQ PRACTICE ==================== */}
      {mode === "mcq" && (
        <>
          {phase === "setup" && (
            <div className={`paper-card ${styles.setupCard}`}>
              {curriculumLoading ? (
                <StudySetupSkeleton />
              ) : (
                <>
              <div className={styles.setupGrid}>
                <div className="field-group">
                  <label className="field-label" htmlFor="study-unit-select">
                    {t("studySelectUnit")}
                  </label>
                  <select
                    id="study-unit-select"
                    className="select"
                    value={selectedUnitId}
                    onChange={(e) => {
                      setSelectedUnitId(e.target.value);
                      setSelectedLessonId("ALL");
                    }}
                  >
                    <option value="ALL">
                      {t("studyAllUnits")} ({totalUniqueWords} words)
                    </option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unitNumber}: {u.titleEn} ({u.wordCount} words)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="study-lesson-select">
                    {t("studySelectLesson")}
                  </label>
                  <select
                    id="study-lesson-select"
                    className="select"
                    disabled={!activeUnit}
                    value={selectedLessonId}
                    onChange={(e) => setSelectedLessonId(e.target.value)}
                  >
                    <option value="ALL">
                      {activeUnit
                        ? `${t("studyAllLessons")} (${activeUnit.wordCount} words)`
                        : "Select a specific Unit first to pick a Lesson"}
                    </option>
                    {activeUnit?.lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        Lesson {l.lessonNumber}: {l.titleEn} ({l.wordCount} words)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Clickable Lesson Pills when a Unit is selected */}
              {activeUnit && activeUnit.lessons.length > 0 && (
                <div className={styles.lessonChipsBox}>
                  <div className={styles.lessonChipsTitle}>
                    Unit {activeUnit.unitNumber} Lessons — Quick Select
                  </div>
                  <div className={styles.pillWrap}>
                    <button
                      type="button"
                      className={`${styles.pillBtn} ${
                        selectedLessonId === "ALL" ? styles.pillBtnActive : ""
                      }`}
                      onClick={() => setSelectedLessonId("ALL")}
                    >
                      All Unit {activeUnit.unitNumber} ({activeUnit.wordCount})
                    </button>
                    {activeUnit.lessons.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className={`${styles.pillBtn} ${
                          selectedLessonId === l.id ? styles.pillBtnActive : ""
                        }`}
                        onClick={() => setSelectedLessonId(l.id)}
                      >
                        L{l.lessonNumber}: {l.titleEn} ({l.wordCount})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quiz Configuration */}
              <div className={styles.configRow}>
                <div>
                  <div className="field-label" style={{ marginBottom: 8 }}>
                    {t("studyFormatLabel")}
                  </div>
                  <div className={styles.pillWrap}>
                    {(
                      [
                        { id: "MIXED", label: lang === "bn" ? "মিশ্র (সব ৪ ধরন)" : "Mixed (All 4)" },
                        { id: "BANGLA", label: lang === "bn" ? "বাংলা অর্থ" : "Bangla Meaning" },
                        { id: "SYNONYM", label: "Synonym" },
                        { id: "ANTONYM", label: "Antonym" },
                        { id: "DEFINITION", label: lang === "bn" ? "ইংরেজি ব্যাখ্যা" : "English Def" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`${styles.pillBtn} ${
                          mcqFormat === opt.id ? styles.pillBtnActive : ""
                        }`}
                        onClick={() => setMcqFormat(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="field-label" style={{ marginBottom: 8 }}>
                    {t("studyCountLabel")}
                  </div>
                  <div className={styles.pillWrap}>
                    {([10, 15, 20, "ALL"] as const).map((cnt) => (
                      <button
                        key={String(cnt)}
                        type="button"
                        className={`${styles.pillBtn} ${
                          mcqCount === cnt ? styles.pillBtnActive : ""
                        }`}
                        onClick={() => setMcqCount(cnt)}
                      >
                        {cnt === "ALL" ? (lang === "bn" ? "সবগুলো" : "All") : cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="field-label" style={{ marginBottom: 8 }}>
                    {t("studyTimerLabel")}
                  </div>
                  <div className={styles.pillWrap}>
                    <button
                      type="button"
                      className={`${styles.pillBtn} ${!timerEnabled ? styles.pillBtnActive : ""}`}
                      onClick={() => setTimerEnabled(false)}
                    >
                      {t("studyTimerOff")}
                    </button>
                    <button
                      type="button"
                      className={`${styles.pillBtn} ${timerEnabled ? styles.pillBtnActive : ""}`}
                      onClick={() => setTimerEnabled(true)}
                    >
                      {t("studyTimerOn")}
                    </button>
                  </div>
                </div>
              </div>

              {/* Selected Scope Summary */}
              <div className={styles.scopeSummaryBar}>
                <div>
                  <strong style={{ color: "var(--primary)", display: "block" }}>
                    {selectedScopeLabel}
                  </strong>
                  <span style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}>
                    {selectedScopeWordCount} HSC vocabulary words available for MCQ &amp; 3D flashcards
                  </span>
                </div>
                {weakWords.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={loadingQuiz}
                    onClick={() =>
                      startCustomWordMcq(
                        weakWords,
                        lang === "bn"
                          ? `দুর্বল শব্দ প্র্যাকটিস (${weakWords.length}টি)`
                          : `Weak Words Practice (${weakWords.length} words)`
                      )
                    }
                  >
                    Practice {weakWords.length} Weak Words →
                  </button>
                )}
              </div>

              {quizError && (
                <div className="alert alert-error" style={{ marginBottom: 14 }}>
                  {quizError}
                </div>
              )}

              <div className={styles.startActions}>
                <button
                  type="button"
                  id="start-mcq-btn"
                  className="btn btn-primary"
                  disabled={loadingQuiz || selectedScopeWordCount === 0}
                  onClick={startUnitLessonMcq}
                >
                  {loadingQuiz ? "Preparing MCQs..." : t("studyStartMcq")}
                </button>
                <button
                  type="button"
                  id="start-3d-from-scope-btn"
                  className="btn btn-secondary"
                  disabled={selectedScopeWordCount === 0}
                  onClick={() => {
                    setCardSource("curriculum");
                    setMode("flashcards");
                  }}
                >
                  {t("studyStartCards")}
                </button>
              </div>
                </>
              )}
            </div>
          )}

          {/* Active MCQ Arena */}
          {phase === "playing" && currentQuestion && (
            <div className={styles.arenaWrap}>
              <div className={styles.arenaTopBar}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span className="badge badge-green">{quizScopeLabel}</span>
                  <span className="badge mono">
                    Q {qIndex + 1} / {questions.length}
                  </span>
                  <span className="badge badge-green mono">
                    Score: {correctCount}/{answers.length}
                  </span>
                  {timerEnabled && (
                    <span className={`badge mono ${timeLeft <= 7 ? "badge-danger" : ""}`}>
                      ⏱ {timeLeft}s
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPhase("setup")}
                >
                  {t("studyChangeLesson")}
                </button>
              </div>

              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${((qIndex + (isAnswered ? 1 : 0)) / questions.length) * 100}%` }}
                />
              </div>

              <div className={`paper-card ${styles.questionCard}`}>
                <div className={styles.questionMeta}>
                  <span className="badge badge-accent">
                    {formatBadgeLabel(currentQuestion.format, lang)}
                  </span>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {currentQuestion.word.boardTags.map((tag) => (
                      <span key={tag} className="badge badge-danger">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className={styles.wordStage}>
                  <h2 className={styles.wordDisplay}>{currentQuestion.word.word}</h2>
                  {currentQuestion.word.phonetic && (
                    <span className="mono" style={{ color: "var(--ink-muted)", fontSize: "0.92rem" }}>
                      {currentQuestion.word.phonetic}
                    </span>
                  )}
                  {currentQuestion.word.partOfSpeech && (
                    <span className="badge">{currentQuestion.word.partOfSpeech}</span>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => playAudio(currentQuestion.word)}
                    title={t("pronounce")}
                  >
                    🔊 {t("pronounce")}
                  </button>
                </div>

                <p className={`${styles.promptText} ${lang === "bn" ? "bn-text" : ""}`}>
                  {lang === "bn" ? currentQuestion.promptBn : currentQuestion.promptEn}
                </p>

                <div className={styles.optionsGrid}>
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    let stateClass = "";
                    if (isAnswered) {
                      if (idx === currentQuestion.correctIndex) {
                        stateClass = styles.optionCorrect;
                      } else if (idx === selectedOption) {
                        stateClass = styles.optionWrong;
                      } else {
                        stateClass = styles.optionDimmed;
                      }
                    }
                    const isBanglaOption = currentQuestion.format === "BANGLA";
                    return (
                      <button
                        key={idx}
                        type="button"
                        id={`mcq-opt-${idx}`}
                        disabled={isAnswered}
                        className={`${styles.optionBtn} ${stateClass} ${isBanglaOption ? "bn-text" : ""}`}
                        onClick={() => submitAnswer(idx)}
                      >
                        <span className={styles.optionLetter}>{letter}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className={styles.insightCard}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <strong
                        style={{
                          color:
                            selectedOption === currentQuestion.correctIndex
                              ? "var(--primary)"
                              : "var(--danger)",
                        }}
                      >
                        {timedOutCurrent
                          ? "⏱ Time's up!"
                          : selectedOption === currentQuestion.correctIndex
                          ? "✓ Correct!"
                          : `✕ Incorrect — Answer: ${currentQuestion.correctAnswer}`}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          addCardsToStudio([toClientFlashcardInput(currentQuestion.word)]);
                          setToastMsg(`Added "${currentQuestion.word.word}" to Flashcard Studio!`);
                        }}
                      >
                        {t("addToFlashcards")}
                      </button>
                    </div>
                    <div className="bn-text" style={{ fontWeight: 700, color: "var(--primary)", marginBottom: 4 }}>
                      বাংলা: {currentQuestion.word.banglaMeaning || "—"}
                    </div>
                    {currentQuestion.word.synonyms.length > 0 && (
                      <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                        <strong>Synonyms:</strong> {currentQuestion.word.synonyms.join(", ")}
                      </div>
                    )}
                    {currentQuestion.word.antonyms.length > 0 && (
                      <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                        <strong>Antonyms:</strong> {currentQuestion.word.antonyms.join(", ")}
                      </div>
                    )}
                    {currentQuestion.word.exampleSentence && (
                      <div style={{ fontSize: "0.84rem", fontStyle: "italic", color: "var(--ink-subtle)", marginTop: 4 }}>
                        “{currentQuestion.word.exampleSentence}”
                      </div>
                    )}
                  </div>
                )}

                <div className={styles.arenaFooter}>
                  <span style={{ fontSize: "0.78rem", color: "var(--ink-subtle)" }}>
                    Keys: A–D / 1–4 to pick · Enter for next
                  </span>
                  {isAnswered && (
                    <button
                      type="button"
                      id="mcq-next-btn"
                      className="btn btn-primary"
                      onClick={handleNextQuestion}
                    >
                      {qIndex + 1 >= questions.length ? t("studyFinishQuiz") : t("studyNextQuestion")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Quiz Results Summary */}
          {phase === "results" && (
            <div className={styles.arenaWrap}>
              <div className={`paper-card ${styles.resultsHero}`}>
                <span className="badge badge-green">{quizScopeLabel}</span>
                <div className={styles.scoreBig}>
                  {correctCount} / {answers.length} ({accuracyPct}%)
                </div>
                <p style={{ color: "var(--ink-muted)", fontSize: "0.96rem" }}>
                  {accuracyPct >= 80
                    ? "Outstanding HSC Exam Readiness!"
                    : accuracyPct >= 50
                    ? "Solid effort — review missed words below to hit 100%."
                    : "Great start — add these missed words to Flashcards & practice again."}
                </p>

                <div className={styles.breakdownGrid}>
                  {(["BANGLA", "SYNONYM", "ANTONYM", "DEFINITION"] as const).map((fmt) => {
                    const st = formatBreakdown[fmt];
                    return (
                      <div key={fmt} className={styles.breakdownTile}>
                        <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ink-muted)" }}>
                          {formatBadgeLabel(fmt, lang)}
                        </div>
                        <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--primary)", marginTop: 4 }}>
                          {st.total > 0 ? `${st.right}/${st.total}` : "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {missedUniqueWords.length > 0 && (
                <div className={`paper-card ${styles.missedBox}`}>
                  <h2 style={{ fontSize: "1.15rem", color: "var(--danger)", marginBottom: 4 }}>
                    Missed Words ({missedUniqueWords.length})
                  </h2>
                  <p style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                    Saved automatically to your Weak Words list (get 3 consecutive correct answers to master each word).
                  </p>

                  <div className={styles.missedGrid}>
                    {missedUniqueWords.map((mw) => (
                      <div key={mw.word} className={styles.missedItem}>
                        <strong style={{ display: "block", color: "var(--danger)" }}>{mw.word}</strong>
                        <span className="bn-text" style={{ fontSize: "0.86rem", color: "var(--ink)" }}>
                          {mw.banglaMeaning || mw.englishMeaning || "—"}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleAddMissedToStudio}
                    >
                      + {t("studyAddMissedToStudio")} ({missedUniqueWords.length})
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() =>
                        handleOrderWeakSet(
                          missedUniqueWords,
                          `Weak Words — ${quizScopeLabel}`.slice(0, 80)
                        )
                      }
                    >
                      {t("studyOrderWeakWords")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        startCustomWordMcq(
                          missedUniqueWords,
                          `Retry Missed (${missedUniqueWords.length} words)`
                        )
                      }
                    >
                      {t("studyRetryMissed")}
                    </button>
                  </div>
                </div>
              )}

              <div className="paper-card" style={{ padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-primary" onClick={startUnitLessonMcq}>
                      Practice Again (New Shuffle)
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setPhase("setup")}>
                      {t("studyChangeLesson")}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowReview((s) => !s)}
                  >
                    {showReview ? "Hide Answer Review" : `Review All ${answers.length} Answers`}
                  </button>
                </div>

                {showReview && (
                  <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                    {answers.map((a, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: 12,
                          borderRadius: 8,
                          border: `1px solid ${a.isCorrect ? "var(--primary-border)" : "var(--danger-border)"}`,
                          background: a.isCorrect ? "var(--bg-sage)" : "var(--danger-bg)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                          <strong>
                            {idx + 1}. {a.question.word.word} ({a.question.format})
                          </strong>
                          <span>{a.isCorrect ? "✓ Correct" : "✕ Missed"}</span>
                        </div>
                        <div style={{ fontSize: "0.86rem", marginTop: 4 }}>
                          Correct: <strong>{a.question.correctAnswer}</strong>
                          {!a.isCorrect && a.pickedIndex !== null && (
                            <> · Your pick: {a.question.options[a.pickedIndex]}</>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 2: 3D FLIP FLASHCARDS ==================== */}
      {mode === "flashcards" && (
        <div>
          <div className={styles.sourceRow}>
            <div className={styles.pillWrap}>
              <button
                type="button"
                className={`${styles.pillBtn} ${
                  cardSource === "curriculum" ? styles.pillBtnActive : ""
                }`}
                onClick={() => setCardSource("curriculum")}
              >
                Unit &amp; Lesson ({selectedScopeWordCount})
              </button>
              <button
                type="button"
                className={`${styles.pillBtn} ${
                  cardSource === "studio" ? styles.pillBtnActive : ""
                }`}
                onClick={() => setCardSource("studio")}
              >
                My Studio Deck ({studioCards.length})
              </button>
              <button
                type="button"
                className={`${styles.pillBtn} ${
                  cardSource === "weak" ? styles.pillBtnActive : ""
                }`}
                onClick={() => setCardSource("weak")}
              >
                Weak Words ({weakWords.length})
              </button>
            </div>

            {cardSource === "curriculum" && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select
                  className="select"
                  style={{ width: "auto", minWidth: 190 }}
                  value={selectedUnitId}
                  onChange={(e) => {
                    setSelectedUnitId(e.target.value);
                    setSelectedLessonId("ALL");
                  }}
                >
                  <option value="ALL">All Units ({totalUniqueWords})</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unitNumber}: {u.titleEn}
                    </option>
                  ))}
                </select>
                {activeUnit && (
                  <select
                    className="select"
                    style={{ width: "auto", minWidth: 190 }}
                    value={selectedLessonId}
                    onChange={(e) => setSelectedLessonId(e.target.value)}
                  >
                    <option value="ALL">All Lessons</option>
                    {activeUnit.lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        Lesson {l.lessonNumber}: {l.titleEn}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {loadingCards ? (
            <FlashcardStageSkeleton />
          ) : !activeFlashcard ? (
            <div className="paper-card-dashed" style={{ padding: 36, textAlign: "center" }}>
              <p style={{ color: "var(--ink-muted)", marginBottom: 14 }}>
                {cardSource === "studio"
                  ? "Your Flashcard Studio deck is currently empty. Add words on the homepage or switch to Unit & Lesson Words!"
                  : cardSource === "weak"
                  ? "No weak words yet! Missed words from MCQ practice will appear here automatically."
                  : "Select a Unit or Lesson to start studying 3D flashcards."}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setCardSource("curriculum");
                  setMode("mcq");
                }}
              >
                Go to Unit &amp; Lesson MCQ Practice
              </button>
            </div>
          ) : (
            <div>
              <div className={styles.flipStage}>
                <div
                  className={`${styles.flipCard} ${isFlipped ? styles.flipCardFlipped : ""}`}
                  onClick={() => setIsFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Flip flashcard for ${activeFlashcard.word}`}
                >
                  {/* Front Face */}
                  <div className={styles.cardFace}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <span className="badge mono">
                        Card {cardIdx + 1} / {studyDeck.length}
                      </span>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {activeFlashcard.boardTags.map((tag) => (
                          <span key={tag} className="badge badge-danger">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className={styles.cardFrontMain}>
                      {activeFlashcard.partOfSpeech && (
                        <span className="badge badge-green" style={{ marginBottom: 10 }}>
                          {activeFlashcard.partOfSpeech}
                        </span>
                      )}
                      <h2 style={{ fontSize: "clamp(2rem, 4vw, 2.75rem)", fontWeight: 800, color: "var(--ink)" }}>
                        {activeFlashcard.word}
                      </h2>
                      {activeFlashcard.phonetic && (
                        <div className="mono" style={{ color: "var(--ink-muted)", fontSize: "1rem", marginTop: 4 }}>
                          {activeFlashcard.phonetic}
                        </div>
                      )}
                      <div style={{ marginTop: 14 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            playAudio(activeFlashcard);
                          }}
                        >
                          🔊 {t("pronounce")}
                        </button>
                      </div>
                    </div>

                    <div style={{ textAlign: "center", fontSize: "0.82rem", color: "var(--ink-subtle)" }}>
                      Tap card or press Space to reveal Bangla meaning &amp; synonyms
                    </div>
                  </div>

                  {/* Back Face */}
                  <div className={`${styles.cardFace} ${styles.cardFaceBack}`}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: "1.1rem", color: "var(--primary)" }}>
                        {activeFlashcard.word}
                      </strong>
                      <span className="badge badge-green">Back</span>
                    </div>

                    <div className={styles.cardBackMain}>
                      <div
                        className="bn-text"
                        style={{ fontSize: "1.65rem", fontWeight: 800, color: "var(--primary)", lineHeight: 1.3 }}
                      >
                        {activeFlashcard.banglaMeaning || "—"}
                      </div>
                      {activeFlashcard.englishMeaning && (
                        <div style={{ fontSize: "0.94rem", color: "var(--ink)" }}>
                          {activeFlashcard.englishMeaning}
                        </div>
                      )}
                      {activeFlashcard.synonyms.length > 0 && (
                        <div style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                          <strong style={{ color: "var(--primary)" }}>Synonyms:</strong>{" "}
                          {activeFlashcard.synonyms.join(", ")}
                        </div>
                      )}
                      {activeFlashcard.antonyms.length > 0 && (
                        <div style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                          <strong style={{ color: "var(--accent)" }}>Antonyms:</strong>{" "}
                          {activeFlashcard.antonyms.join(", ")}
                        </div>
                      )}
                      {activeFlashcard.exampleSentence && (
                        <div style={{ fontSize: "0.84rem", fontStyle: "italic", color: "var(--ink-subtle)" }}>
                          “{activeFlashcard.exampleSentence}”
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: "center", fontSize: "0.8rem", color: "var(--ink-subtle)" }}>
                      Rate your recall below or click card to flip back
                    </div>
                  </div>
                </div>
              </div>

              {isFlipped && (
                <div className={styles.rateRow}>
                  {(
                    [
                      { label: "Again", good: false, cls: "btn btn-danger btn-sm" },
                      { label: "Hard", good: false, cls: "btn btn-secondary btn-sm" },
                      { label: "Good", good: true, cls: "btn btn-secondary btn-sm" },
                      { label: "Easy ✓", good: true, cls: "btn btn-primary btn-sm" },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      className={btn.cls}
                      onClick={() => {
                        recordWeakWordOutcome(activeFlashcard, btn.good);
                        setIsFlipped(false);
                        setCardIdx((i) => (i + 1) % studyDeck.length);
                      }}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.navRow}>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsFlipped(false);
                      setCardIdx((i) => (i - 1 + studyDeck.length) % studyDeck.length);
                    }}
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsFlipped(false);
                      setCardIdx((i) => (i + 1) % studyDeck.length);
                    }}
                  >
                    Next →
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setStudyDeck((prev) => shuffleArray(prev));
                      setCardIdx(0);
                      setIsFlipped(false);
                    }}
                  >
                    Shuffle
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      loadPackIntoStudio(selectedScopeLabel, studyDeck.map(toClientFlashcardInput));
                      setToastMsg(`Loaded ${studyDeck.length} words into Flashcard Studio!`);
                    }}
                  >
                    Load into Studio
                  </button>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => handleOrderWeakSet(studyDeck, selectedScopeLabel.slice(0, 80))}
                  >
                    Order Printed ({studyDeck.length})
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
