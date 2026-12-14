"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { AdmissionOption, BoardQuestionRecord, normalizeBookWord } from "@/lib/bookLinkerPure";
import { extractPrepositionChartHint } from "@/lib/connectionHighlight";
import {
  ChartBoardBadge,
  ChartTermHighlight,
  splitChartTerms,
} from "@/lib/masterChartEnricher";
import { recordStudyProgress } from "@/lib/trackProgress";
import { HighlightedText } from "@/components/ExamQuestionModal";
import { LoadMoreFooter } from "@/components/ProgressiveLoad";
import { MasterChartPrintModal } from "@/components/MasterChartPrintModal";
import {
  AdmissionListSkeleton,
  BoardQuestionsSkeleton,
  CardBatchSkeleton,
  ChartRowsMoreSkeleton,
  MasterChartSkeleton,
} from "@/components/Skeletons";
import styles from "./page.module.css";

interface AdmissionQuestionDto {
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
  options: AdmissionOption[];
  correctOption: string;
  correctText: string;
  explanation: string;
  linkCategory: "SYN_ANT" | "SPELLING" | "NONE";
  targetWord: string;
  orderIndex: number;
}

interface RelatedMatchDto {
  id: string;
  sourceTag: string;
  questionNumber: number;
  topicSlug: string;
  targetWord: string;
}

interface AdmissionFacets {
  topics: Array<{ slug: string; name: string; count: number }>;
  universities: Array<{ code: string; count: number }>;
  sessions: Array<{ label: string; count: number }>;
}

type ChartType = "SYN_ANT" | "SPELLING" | "PREPOSITION";

interface MasterChartEntryDto {
  id: string;
  chartType: ChartType;
  part: "A" | "B" | "BOARD";
  rowNumber: number;
  word: string;
  normalizedKey: string;
  synonymsText: string;
  antonymsText: string;
  tipOrUsage: string;
  banglaMeaning: string;
  synBadges: string[];
  antBadges: string[];
  examBadges: string[];
  headwordCameAtAdmission?: boolean;
  headwordAdmissionBadges?: string[];
  headwordAdmissionQuestionId?: string;
  synTermHighlights?: ChartTermHighlight[];
  antTermHighlights?: ChartTermHighlight[];
  boardSynBadges?: ChartBoardBadge[];
  boardAntBadges?: ChartBoardBadge[];
  boardBadges?: ChartBoardBadge[];
}

interface ChartCountsDto {
  SYN_ANT_A: number;
  SYN_ANT_B: number;
  SYN_ANT_BOARD: number;
  SYN_ANT_BOARD_ONLY: number;
  SYN_ANT_TOTAL: number;
  SPELLING_A: number;
  SPELLING_B: number;
  PREPOSITION_A: number;
  total: number;
}

function ChartTermsList({
  text,
  highlights,
  onPickAdmission,
}: {
  text: string;
  highlights?: ChartTermHighlight[];
  onPickAdmission: (questionId: string | undefined, term: string) => void;
}) {
  const terms = splitChartTerms(text);
  if (terms.length === 0) return <>—</>;

  const highlightByTerm = new Map<string, ChartTermHighlight>();
  for (const h of highlights || []) {
    highlightByTerm.set(h.term.trim().toLowerCase(), h);
  }

  return (
    <div className={styles.chartTermsWrap}>
      {terms.map((term, idx) => {
        const hi = highlightByTerm.get(term.trim().toLowerCase());
        const isLast = idx === terms.length - 1;
        return (
          <span key={`${term}-${idx}`} className={styles.chartTermPiece}>
            {hi ? (
              <button
                type="button"
                className={
                  hi.kind === "direct"
                    ? styles.chartTermAdmDirect
                    : styles.chartTermAdmAlso
                }
                title={
                  hi.kind === "direct"
                    ? `Came at Admission (${hi.badges.join(", ")}) — Click to open MCQ`
                    : `Also asked in Admission (${hi.badges.join(", ")}) — Click to open MCQ`
                }
                onClick={() => onPickAdmission(hi.questionId, term)}
              >
                {term}
              </button>
            ) : (
              <span>{term}</span>
            )}
            {!isLast && <span className={styles.chartTermComma}>,</span>}
          </span>
        );
      })}
    </div>
  );
}

const SHORT_TOPIC_LABELS: Record<string, string> = {
  vocabulary: "Vocabulary (Syn/Ant)",
  prepositions: "Prepositions",
  "grammar-verbs": "Grammar & Verbs",
  "reading-comprehension": "Reading Passage",
  "sentence-correction": "Correction & Errors",
  analogy: "Analogy",
  "idioms-phrases": "Idioms & Phrases",
  "voice-narration": "Voice & Narration",
  "tense-conditionals": "Tense & Conditionals",
  "clauses-structure": "Clauses & Transform",
  "parts-of-speech": "Parts of Speech & Usage",
  spelling: "Spelling",
  "articles-determiners": "Articles & Punctuation",
  "literature-translation": "Literature & Translation",
};

function parseChartParam(raw: string | null): ChartType {
  const s = (raw || "").toLowerCase();
  if (s === "spelling") return "SPELLING";
  if (s === "preposition" || s === "prepositions") return "PREPOSITION";
  return "SYN_ANT";
}

function getChartForQuestion(q: AdmissionQuestionDto): { chart: ChartType; hint: string } | null {
  if (q.topicSlug === "vocabulary") {
    return { chart: "SYN_ANT", hint: q.targetWord || q.correctText };
  }
  if (q.topicSlug === "spelling") {
    return { chart: "SPELLING", hint: q.targetWord || q.correctText };
  }
  if (q.topicSlug === "prepositions") {
    return {
      chart: "PREPOSITION",
      hint: extractPrepositionChartHint(q.questionText, q.explanation),
    };
  }
  return null;
}

function BoardQuestionsContent() {
  const { t, user, addCardsToStudio } = useApp();
  const searchParams = useSearchParams();

  const paramTab = searchParams.get("tab");
  const paramHscQ = searchParams.get("hscQ") || "";
  const initialTab: "hsc" | "admission" | "charts" =
    paramTab === "charts"
      ? "charts"
      : paramTab === "hsc" || Boolean(paramHscQ)
        ? "hsc"
        : paramTab === "admission" || Boolean(searchParams.get("q"))
          ? "admission"
          : "hsc";

  const initialTopic = searchParams.get("topic") || "ALL";
  const initialFocusId = searchParams.get("q") || "";
  const initialWord = searchParams.get("word") || "";
  const initialLetter = searchParams.get("letter") || "";
  const initialFrom = searchParams.get("from") || "";
  const initialChartType = parseChartParam(searchParams.get("chart"));
  const initialChartHighlight = searchParams.get("highlight") || "";

  const [activeTab, setActiveTab] = useState<"hsc" | "admission" | "charts">(initialTab);
  const [hscLoading, setHscLoading] = useState(initialTab === "hsc");
  const [hscLoaded, setHscLoaded] = useState(false);
  const [hscLoadingMore, setHscLoadingMore] = useState(false);
  const [hscVisibleCount, setHscVisibleCount] = useState(6);
  const [bookPublished, setBookPublished] = useState(true);

  // HSC Board State
  const [hscQuestions, setHscQuestions] = useState<BoardQuestionRecord[]>([]);
  const [boardFilter, setBoardFilter] = useState("ALL");
  const [hscSearch, setHscSearch] = useState("");
  const [hscFocusId, setHscFocusId] = useState(paramHscQ);
  const [hscFocusWord, setHscFocusWord] = useState(paramHscQ ? initialWord : "");
  const [hscFocusLetter, setHscFocusLetter] = useState(paramHscQ ? initialLetter : "");
  const [addingBoardId, setAddingBoardId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  // Admission State
  const [admTopic, setAdmTopic] = useState(initialTopic);
  const [admUniversity, setAdmUniversity] = useState("ALL");
  const [admSession, setAdmSession] = useState("ALL");
  const [admSearchInput, setAdmSearchInput] = useState("");
  const [admSearch, setAdmSearch] = useState("");
  const [admPage, setAdmPage] = useState(1);
  const [focusId, setFocusId] = useState(initialFocusId);
  const [focusWord, setFocusWord] = useState(initialWord);
  const [fromSource, setFromSource] = useState(initialFrom);

  const [admLoading, setAdmLoading] = useState(false);
  const [admLoadingMore, setAdmLoadingMore] = useState(false);
  const [admQuestions, setAdmQuestions] = useState<AdmissionQuestionDto[]>([]);
  const [admTotal, setAdmTotal] = useState(1320);
  const [admTotalPages, setAdmTotalPages] = useState(1);
  const [admFacets, setAdmFacets] = useState<AdmissionFacets>({
    topics: [],
    universities: [],
    sessions: [],
  });
  const [focusQuestion, setFocusQuestion] = useState<AdmissionQuestionDto | null>(null);
  const [relatedMatches, setRelatedMatches] = useState<RelatedMatchDto[]>([]);

  // Master Charts State
  const [chartType, setChartType] = useState<ChartType>(initialChartType);
  const [chartPart, setChartPart] = useState<"ALL" | "A" | "B" | "BOARD">("ALL");
  const [chartSearchInput, setChartSearchInput] = useState("");
  const [chartSearch, setChartSearch] = useState("");
  const [chartHighlight, setChartHighlight] = useState(initialChartHighlight);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartLoadingMore, setChartLoadingMore] = useState(false);
  const [chartHasMore, setChartHasMore] = useState(false);
  const [chartTotal, setChartTotal] = useState(0);
  const [chartEntries, setChartEntries] = useState<MasterChartEntryDto[]>([]);
  const [chartCounts, setChartCounts] = useState<ChartCountsDto>({
    SYN_ANT_A: 203,
    SYN_ANT_B: 141,
    SYN_ANT_BOARD: 310,
    SYN_ANT_BOARD_ONLY: 305,
    SYN_ANT_TOTAL: 649,
    SPELLING_A: 40,
    SPELLING_B: 30,
    PREPOSITION_A: 38,
    total: 757,
  });
  const [highlightEntryId, setHighlightEntryId] = useState<string | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  // Interactive Quiz / Study Mode state
  const [studyMode, setStudyMode] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, { choice: string; isCorrect: boolean }>
  >({});
  const [addingWordKey, setAddingWordKey] = useState<string | null>(null);

  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const topListRef = useRef<HTMLDivElement | null>(null);
  const highlightRowRef = useRef<HTMLTableRowElement | null>(null);
  const hscFocusRef = useRef<HTMLDivElement | null>(null);

  // Sync URL parameters when user jumps via Link
  useEffect(() => {
    const pTab = searchParams.get("tab");
    const pHscQ = searchParams.get("hscQ") || "";
    const pQ = searchParams.get("q") || "";
    const pTopic = searchParams.get("topic");
    const pWord = searchParams.get("word") || "";
    const pLetter = searchParams.get("letter") || "";
    const pFrom = searchParams.get("from") || "";
    const pChart = searchParams.get("chart");
    const pHighlight = searchParams.get("highlight") || "";

    if (pTab === "charts") {
      setActiveTab("charts");
      if (pChart) setChartType(parseChartParam(pChart));
      setChartPart("ALL");
      setChartHighlight(pHighlight);
      setFromSource(pFrom);
    } else if (pTab === "hsc" || pHscQ) {
      setActiveTab("hsc");
      if (pHscQ) {
        setHscFocusId(pHscQ);
        setHscFocusWord(pWord);
        setHscFocusLetter(pLetter);
        setFromSource(pFrom);
        setBoardFilter("ALL");
        setHscSearch("");
      }
    } else if (pTab === "admission" || pQ) {
      setActiveTab("admission");
    }

    if (pQ) {
      setFocusId(pQ);
      setFocusWord(pWord);
      setFromSource(pFrom);
    }
    if (pTopic) {
      setAdmTopic(pTopic);
      setAdmPage(1);
    }
  }, [searchParams]);

  // Lazy HSC Board Questions load (scoped payload, only fetched when HSC tab opens)
  useEffect(() => {
    if (activeTab !== "hsc" || hscLoaded) return;
    setHscLoading(true);
    fetch("/api/book?scope=board")
      .then((r) => r.json())
      .then((data) => {
        setBookPublished(Boolean(data.bookPublished));
        setHscQuestions(data.boardQuestions || []);
        setHscLoaded(true);
      })
      .finally(() => setHscLoading(false));
  }, [activeTab, hscLoaded]);

  useEffect(() => {
    setHscVisibleCount(6);
  }, [boardFilter, hscSearch]);

  // Debounce Admission search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setAdmSearch(admSearchInput.trim());
      setAdmPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [admSearchInput]);

  // Debounce Chart search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setChartSearch(chartSearchInput.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [chartSearchInput]);

  // Fetch initial batch of Admission MCQs (15 items per batch)
  const fetchAdmission = useCallback(async () => {
    setAdmLoading(true);
    try {
      const params = new URLSearchParams();
      if (admTopic && admTopic !== "ALL") params.set("topic", admTopic);
      if (admUniversity && admUniversity !== "ALL") params.set("university", admUniversity);
      if (admSession && admSession !== "ALL") params.set("session", admSession);
      if (admSearch) params.set("q", admSearch);
      if (focusId) params.set("questionId", focusId);
      if (focusWord) params.set("word", focusWord);
      params.set("page", "1");
      params.set("limit", "15");

      const res = await fetch(`/api/admission-questions?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setAdmQuestions(data.questions || []);
        setAdmPage(1);
        setAdmTotal(data.total ?? 0);
        setAdmTotalPages(data.totalPages ?? 1);
        if (data.facets) {
          setAdmFacets(data.facets);
        }
        setFocusQuestion(data.focusQuestion || null);
        setRelatedMatches(data.relatedWordMatches || []);
      }
    } finally {
      setAdmLoading(false);
    }
  }, [admTopic, admUniversity, admSession, admSearch, focusId, focusWord]);

  const loadMoreAdmission = useCallback(async () => {
    if (admLoadingMore || admLoading || admPage >= admTotalPages) return;
    const nextPage = admPage + 1;
    setAdmLoadingMore(true);
    try {
      const params = new URLSearchParams();
      if (admTopic && admTopic !== "ALL") params.set("topic", admTopic);
      if (admUniversity && admUniversity !== "ALL") params.set("university", admUniversity);
      if (admSession && admSession !== "ALL") params.set("session", admSession);
      if (admSearch) params.set("q", admSearch);
      params.set("page", String(nextPage));
      params.set("limit", "15");
      params.set("skipFacets", "1");

      const res = await fetch(`/api/admission-questions?${params.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.questions)) {
        setAdmQuestions((prev) => {
          const seen = new Set(prev.map((q) => q.id));
          const additions = (data.questions as AdmissionQuestionDto[]).filter(
            (q) => !seen.has(q.id)
          );
          return [...prev, ...additions];
        });
        setAdmPage(nextPage);
        setAdmTotal(data.total ?? admTotal);
        setAdmTotalPages(data.totalPages ?? admTotalPages);
      }
    } finally {
      setAdmLoadingMore(false);
    }
  }, [
    admLoadingMore,
    admLoading,
    admPage,
    admTotalPages,
    admTopic,
    admUniversity,
    admSession,
    admSearch,
    admTotal,
  ]);

  useEffect(() => {
    if (activeTab === "admission") {
      fetchAdmission();
    }
  }, [activeTab, fetchAdmission]);

  // Fetch initial batch of Master Charts (30 rows, expands automatically for deep-link highlights)
  const fetchCharts = useCallback(async () => {
    setChartLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("chart", chartType);
      if (chartPart !== "ALL") params.set("part", chartPart);
      if (chartSearch) params.set("q", chartSearch);
      if (chartHighlight) params.set("highlight", chartHighlight);
      params.set("offset", "0");
      params.set("limit", "30");

      const res = await fetch(`/api/master-charts?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setChartEntries(data.entries || []);
        setChartTotal(data.total ?? (data.entries?.length || 0));
        setChartHasMore(Boolean(data.hasMore));
        if (data.counts) setChartCounts(data.counts);
        setHighlightEntryId(data.highlightEntryId || null);
      }
    } finally {
      setChartLoading(false);
    }
  }, [chartType, chartPart, chartSearch, chartHighlight]);

  const loadMoreCharts = useCallback(async () => {
    if (chartLoadingMore || chartLoading || !chartHasMore) return;
    setChartLoadingMore(true);
    try {
      const params = new URLSearchParams();
      params.set("chart", chartType);
      if (chartPart !== "ALL") params.set("part", chartPart);
      if (chartSearch) params.set("q", chartSearch);
      params.set("offset", String(chartEntries.length));
      params.set("limit", "30");

      const res = await fetch(`/api/master-charts?${params.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.entries)) {
        setChartEntries((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          const additions = (data.entries as MasterChartEntryDto[]).filter(
            (e) => !seen.has(e.id)
          );
          return [...prev, ...additions];
        });
        setChartTotal(data.total ?? chartTotal);
        setChartHasMore(Boolean(data.hasMore));
      }
    } finally {
      setChartLoadingMore(false);
    }
  }, [chartLoadingMore, chartLoading, chartHasMore, chartType, chartPart, chartSearch, chartEntries.length, chartTotal]);

  const showAllCharts = useCallback(async () => {
    if (chartLoadingMore || chartLoading || !chartHasMore) return;
    setChartLoadingMore(true);
    try {
      const params = new URLSearchParams();
      params.set("chart", chartType);
      if (chartPart !== "ALL") params.set("part", chartPart);
      if (chartSearch) params.set("q", chartSearch);
      if (chartHighlight) params.set("highlight", chartHighlight);
      params.set("all", "1");

      const res = await fetch(`/api/master-charts?${params.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.entries)) {
        setChartEntries(data.entries);
        setChartTotal(data.total ?? data.entries.length);
        setChartHasMore(false);
      }
    } finally {
      setChartLoadingMore(false);
    }
  }, [chartLoadingMore, chartLoading, chartHasMore, chartType, chartPart, chartSearch, chartHighlight]);

  useEffect(() => {
    if (activeTab === "charts") {
      fetchCharts();
    }
  }, [activeTab, fetchCharts]);

  useEffect(() => {
    if (focusQuestion && spotlightRef.current) {
      spotlightRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [focusQuestion]);

  useEffect(() => {
    if (activeTab !== "charts" || chartLoading || !highlightEntryId) {
      return;
    }
    const timer = setTimeout(() => {
      highlightRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    return () => clearTimeout(timer);
  }, [highlightEntryId, chartEntries, chartLoading, activeTab]);

  const boards = useMemo(() => {
    const s = new Set(hscQuestions.map((q) => q.boardCode));
    return ["ALL", ...Array.from(s)];
  }, [hscQuestions]);

  const filteredHsc = useMemo(() => {
    return hscQuestions.filter((q) => {
      if (boardFilter !== "ALL" && q.boardCode !== boardFilter) return false;
      if (hscSearch.trim()) {
        const lq = hscSearch.toLowerCase();
        const matchWord = q.items.some((it) => it.word.toLowerCase().includes(lq));
        if (
          !q.boardLabel.toLowerCase().includes(lq) &&
          !q.passageText.toLowerCase().includes(lq) &&
          !matchWord
        ) {
          return false;
        }
      }
      return true;
    });
  }, [hscQuestions, boardFilter, hscSearch]);

  const focusedHscQuestion = useMemo(() => {
    if (!hscFocusId) return null;
    const low = hscFocusId.toLowerCase();
    return (
      hscQuestions.find((q) => q.id === hscFocusId || q.boardLabel.toLowerCase() === low) || null
    );
  }, [hscQuestions, hscFocusId]);

  // Expand HSC slice automatically if deep-linked focus question is past current batch
  useEffect(() => {
    if (!focusedHscQuestion) return;
    const idx = filteredHsc.findIndex((q) => q.id === focusedHscQuestion.id);
    if (idx >= 0 && idx >= hscVisibleCount) {
      setHscVisibleCount(idx + 1);
    }
  }, [focusedHscQuestion, filteredHsc, hscVisibleCount]);

  const visibleHscQuestions = useMemo(
    () => filteredHsc.slice(0, hscVisibleCount),
    [filteredHsc, hscVisibleCount]
  );

  useEffect(() => {
    if (activeTab !== "hsc" || hscLoading || !focusedHscQuestion) return;
    const timer = setTimeout(() => {
      hscFocusRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => clearTimeout(timer);
  }, [activeTab, hscLoading, focusedHscQuestion, visibleHscQuestions.length]);

  const quizStats = useMemo(() => {
    const vals = Object.values(selectedAnswers);
    return {
      attempted: vals.length,
      correct: vals.filter((v) => v.isCorrect).length,
    };
  }, [selectedAnswers]);

  function openChartFromQuestion(q: AdmissionQuestionDto) {
    const target = getChartForQuestion(q);
    if (!target) return;
    setChartType(target.chart);
    setChartPart("ALL");
    setChartSearchInput("");
    setChartSearch("");
    setChartHighlight(target.hint);
    setActiveTab("charts");
    if (!target.hint) {
      topListRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function openAdmissionForChartRow(
    entry: MasterChartEntryDto,
    questionId?: string,
    wordTerm?: string
  ) {
    const targetTopic =
      entry.chartType === "SPELLING"
        ? "spelling"
        : entry.chartType === "PREPOSITION"
          ? "prepositions"
          : "vocabulary";
    const resolvedQId = questionId || entry.headwordAdmissionQuestionId || "";
    const resolvedWord = wordTerm || entry.word;
    setAdmTopic(targetTopic);
    setAdmUniversity("ALL");
    setAdmSession("ALL");
    setAdmSearchInput(resolvedWord);
    setAdmSearch(resolvedWord);
    setAdmPage(1);
    setFocusId(resolvedQId);
    setFocusWord(resolvedQId ? resolvedWord : "");
    if (!resolvedQId) {
      setFocusQuestion(null);
    }
    setActiveTab("admission");
    topListRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function openHscBoardFromChart(badge: ChartBoardBadge) {
    setHscFocusId(badge.questionId);
    setHscFocusWord(badge.word);
    setHscFocusLetter(badge.letter);
    setBoardFilter("ALL");
    setHscSearch("");
    setFromSource("");
    setActiveTab("hsc");
  }

  async function addQuestionWords(q: BoardQuestionRecord) {
    setAddingBoardId(q.id);
    setToast("");
    try {
      const words = q.items.map((it) => it.word);
      const res = await fetch("/api/words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.words)) {
        addCardsToStudio(data.words);
        setToast(`Added ${data.words.length} words from ${q.boardLabel} to Flashcard Studio!`);
      }
    } finally {
      setAddingBoardId(null);
    }
  }

  async function addAdmissionWordToStudio(word: string, keyId: string) {
    const clean = word.trim();
    if (!clean) return;
    setAddingWordKey(keyId);
    setToast("");
    try {
      const res = await fetch(`/api/words/lookup?word=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (res.ok && data.word) {
        addCardsToStudio([data.word]);
        setToast(`Added "${clean}" to Flashcard Studio!`);
      }
    } finally {
      setAddingWordKey(null);
    }
  }

  function handleOptionClick(questionId: string, letter: string, correctOption: string) {
    const isFirstAttempt = !selectedAnswers[questionId];
    const isCorrect = letter === correctOption;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: { choice: letter, isCorrect },
    }));
    if (isFirstAttempt) {
      recordStudyProgress(
        { mcqAttempted: 1, mcqCorrect: isCorrect ? 1 : 0 },
        Boolean(user)
      );
    }
  }

  if (!bookPublished && hscLoaded && hscQuestions.length === 0 && activeTab === "hsc") {
    return (
      <div className="container page-shell" style={{ maxWidth: 640, textAlign: "center" }}>
        <div className="paper-card-dashed" style={{ padding: 36 }}>
          <h1 style={{ fontSize: "1.4rem", marginBottom: 10 }}>{t("boardQTitle")}</h1>
          <p style={{ color: "var(--ink-muted)" }}>{t("bookNotPublished")}</p>
        </div>
      </div>
    );
  }

  const totalAdmissionAllTopics =
    admFacets.topics.reduce((sum, tp) => sum + tp.count, 0) || 1320;

  return (
    <div className="container page-shell" ref={topListRef}>
      <h1 style={{ fontSize: "1.65rem", marginBottom: 14 }}>{t("boardQTitle")}</h1>

      {/* Mode Switcher Tabs (HSC Board | Admission MCQs | Master Charts) */}
      <div className={styles.modeTabs} role="tablist" aria-label="Question bank mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "hsc"}
          className={`${styles.modeTabBtn} ${activeTab === "hsc" ? styles.modeTabActive : ""}`}
          onClick={() => setActiveTab("hsc")}
        >
          <span>{t("tabHscBoard")}</span>
          {hscLoaded && <span className="badge badge-danger">{hscQuestions.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "admission"}
          className={`${styles.modeTabBtn} ${activeTab === "admission" ? styles.modeTabActive : ""}`}
          onClick={() => setActiveTab("admission")}
        >
          <span>{t("tabAdmissionMcq")}</span>
          <span className="badge badge-green">{totalAdmissionAllTopics}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "charts"}
          className={`${styles.modeTabBtn} ${activeTab === "charts" ? styles.modeTabActive : ""}`}
          onClick={() => setActiveTab("charts")}
        >
          <span>{t("tabMasterCharts")}</span>
          <span className="badge badge-amber">{chartCounts.total || 757}</span>
        </button>
      </div>

      {toast && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {toast}
        </div>
      )}

      {activeTab === "hsc" ? (
        <>
          {focusedHscQuestion && (
            <div className={styles.hscFocusBanner}>
              <span>
                Showing HSC Board Question:{" "}
                <strong>{focusedHscQuestion.boardLabel}</strong>
                {hscFocusWord ? ` · Word: “${hscFocusWord}”` : ""}
                {hscFocusLetter ? ` (${hscFocusLetter})` : ""}
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                {fromSource === "book" && (
                  <Link href="/book" className="btn btn-secondary btn-sm">
                    {t("backToHscBook")}
                  </Link>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setHscFocusId("");
                    setHscFocusWord("");
                    setHscFocusLetter("");
                  }}
                >
                  ✕ Dismiss
                </button>
              </div>
            </div>
          )}

          <div className={styles.controlsRow}>
            <input
              className="input"
              style={{ maxWidth: 320 }}
              value={hscSearch}
              onChange={(e) => setHscSearch(e.target.value)}
              placeholder="Search board, year, or word..."
            />
            <select
              className="select"
              style={{ maxWidth: 180 }}
              value={boardFilter}
              onChange={(e) => setBoardFilter(e.target.value)}
            >
              {boards.map((b) => (
                <option key={b} value={b}>
                  {b === "ALL" ? "All Boards" : b}
                </option>
              ))}
            </select>
          </div>

          {hscLoading ? (
            <CardBatchSkeleton count={3} />
          ) : filteredHsc.length === 0 ? (
            <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
              No board questions match your filter.
            </div>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {visibleHscQuestions.map((q) => {
                  const isFocused = Boolean(
                    focusedHscQuestion && q.id === focusedHscQuestion.id
                  );
                  return (
                    <div
                      key={q.id}
                      id={`hsc-q-${q.id}`}
                      ref={isFocused ? hscFocusRef : undefined}
                      data-hsc-focused={isFocused ? "true" : undefined}
                      className={`paper-card ${isFocused ? styles.hscCardFocused : ""}`}
                      style={{ padding: 22 }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span className="badge badge-danger">{q.boardLabel}</span>
                          <span className="badge">{q.items.length} words</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={addingBoardId === q.id}
                          onClick={() => addQuestionWords(q)}
                        >
                          {addingBoardId === q.id ? "Adding..." : `+ Add All ${q.items.length} Words to Flashcards`}
                        </button>
                      </div>

                      <p style={{ fontSize: "0.96rem", lineHeight: 1.75, marginBottom: 14 }}>
                        {isFocused && hscFocusWord ? (
                          <HighlightedText
                            text={q.passageText}
                            terms={[hscFocusWord]}
                            primaryWord={hscFocusWord}
                          />
                        ) : (
                          q.passageText
                        )}
                      </p>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {q.items.map((it, idx) => {
                          const isFocusedItem =
                            isFocused &&
                            (Boolean(
                              hscFocusLetter &&
                                it.letter.toLowerCase() === hscFocusLetter.toLowerCase()
                            ) ||
                              Boolean(
                                hscFocusWord &&
                                  normalizeBookWord(it.word) === normalizeBookWord(hscFocusWord)
                              ));
                          return (
                            <span
                              key={idx}
                              className={
                                isFocusedItem
                                  ? `badge ${styles.hscItemHighlight}`
                                  : "badge badge-accent"
                              }
                            >
                              ({it.letter}) {it.word} · {it.askType}
                              {it.answer ? ` → ${it.answer}` : ""}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredHsc.length > 6 && (
                <LoadMoreFooter
                  autoLoadOnScroll
                  buttonId="hsc-load-more-btn"
                  loadedCount={visibleHscQuestions.length}
                  totalCount={filteredHsc.length}
                  hasMore={visibleHscQuestions.length < filteredHsc.length}
                  loading={hscLoadingMore}
                  onLoadMore={() => {
                    setHscLoadingMore(true);
                    requestAnimationFrame(() => {
                      setHscVisibleCount((c) => Math.min(filteredHsc.length, c + 6));
                      setHscLoadingMore(false);
                    });
                  }}
                  buttonLabel={t("loadMoreQuestions", {
                    count: Math.min(6, filteredHsc.length - visibleHscQuestions.length),
                  })}
                  loadingLabel={t("loadingMore")}
                  showingText={t("showingCountOf", {
                    loaded: visibleHscQuestions.length,
                    total: filteredHsc.length,
                  })}
                  loadingSkeleton={<CardBatchSkeleton count={2} />}
                />
              )}
            </>
          )}
        </>
      ) : activeTab === "charts" ? (
        <>
          {/* Master Charts Sub-tabs + Print/PDF CTA */}
          <div className={styles.chartSubHeaderRow}>
            <div className={styles.chartSubTabs}>
              <button
                type="button"
                className={`${styles.topicPill} ${chartType === "SYN_ANT" ? styles.topicPillActive : ""}`}
                onClick={() => {
                  setChartType("SYN_ANT");
                  setChartPart("ALL");
                  setChartHighlight("");
                }}
              >
                {t("chartSynAnt")} ({chartCounts.SYN_ANT_TOTAL || chartCounts.SYN_ANT_A + chartCounts.SYN_ANT_B})
              </button>
              <button
                type="button"
                className={`${styles.topicPill} ${chartType === "SPELLING" ? styles.topicPillActive : ""}`}
                onClick={() => {
                  setChartType("SPELLING");
                  setChartPart("ALL");
                  setChartHighlight("");
                }}
              >
                {t("chartSpelling")} ({chartCounts.SPELLING_A + chartCounts.SPELLING_B})
              </button>
              <button
                type="button"
                className={`${styles.topicPill} ${chartType === "PREPOSITION" ? styles.topicPillActive : ""}`}
                onClick={() => {
                  setChartType("PREPOSITION");
                  setChartPart("ALL");
                  setChartHighlight("");
                }}
              >
                {t("chartPrepositions")} ({chartCounts.PREPOSITION_A})
              </button>
            </div>

            <button
              type="button"
              id="master-chart-print-btn"
              className="btn btn-primary btn-sm"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}
              onClick={() => setPrintModalOpen(true)}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>{t("chartPrintPdfBtn")}</span>
            </button>
          </div>

          {/* Search & Part Filters */}
          <div className={styles.controlsRow}>
            <input
              className="input"
              style={{ flex: "1 1 260px", maxWidth: 420 }}
              value={chartSearchInput}
              onChange={(e) => setChartSearchInput(e.target.value)}
              placeholder={t("chartSearchPlaceholder")}
            />
            {chartType !== "PREPOSITION" && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`${styles.topicPill} ${chartPart === "ALL" ? styles.topicPillActive : ""}`}
                  onClick={() => setChartPart("ALL")}
                >
                  {t("chartPartAll")}
                </button>
                <button
                  type="button"
                  className={`${styles.topicPill} ${chartPart === "A" ? styles.topicPillActive : ""}`}
                  onClick={() => setChartPart("A")}
                >
                  {t("chartPartA")} (
                  {chartType === "SYN_ANT" ? chartCounts.SYN_ANT_A : chartCounts.SPELLING_A})
                </button>
                <button
                  type="button"
                  className={`${styles.topicPill} ${chartPart === "B" ? styles.topicPillActive : ""}`}
                  onClick={() => setChartPart("B")}
                >
                  {t("chartPartB")} (
                  {chartType === "SYN_ANT" ? chartCounts.SYN_ANT_B : chartCounts.SPELLING_B})
                </button>
                {chartType === "SYN_ANT" && (
                  <button
                    type="button"
                    className={`${styles.topicPill} ${
                      chartPart === "BOARD" ? styles.topicPillBoardActive : ""
                    }`}
                    onClick={() => setChartPart("BOARD")}
                  >
                    {t("chartPartBoard")} ({chartCounts.SYN_ANT_BOARD})
                  </button>
                )}
              </div>
            )}
            {fromSource === "book" && (
              <Link href="/book" className="btn btn-secondary btn-sm">
                {t("backToHscBook")}
              </Link>
            )}
          </div>

          {chartType === "SYN_ANT" && (
            <div className={styles.chartLegendBar}>
              <span className={styles.chartLegendItem}>
                <span className={styles.chartSwatchAdmDirect} />
                {t("chartLegendAdmAnswer")}
              </span>
              <span className={styles.chartLegendItem}>
                <span className={styles.chartSwatchAdmAlso} />
                {t("chartLegendAdmAlso")}
              </span>
              <span className={styles.chartLegendItem}>
                <span className={styles.chartSwatchBoard} />
                {t("chartLegendHscBoard")}
              </span>
            </div>
          )}

          {chartHighlight && (
            <div className={styles.chartHighlightBanner}>
              <span>
                Showing Master Chart spotlight for: <strong className="mono">{chartHighlight}</strong>
                {!highlightEntryId && !chartLoading ? " (exact row filtered out or closest section shown)" : ""}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setChartHighlight("");
                  setHighlightEntryId(null);
                }}
              >
                ✕ Clear highlight
              </button>
            </div>
          )}

          {chartLoading ? (
            <MasterChartSkeleton />
          ) : chartEntries.length === 0 ? (
            <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
              No master chart entries match your search.
            </div>
          ) : (
            <div className="paper-card" style={{ overflow: "hidden" }}>
              <div className="table-wrap">
                <table className="editorial-table">
                  {chartType === "SYN_ANT" ? (
                    <>
                      <thead>
                        <tr>
                          <th style={{ width: 76 }}>#</th>
                          <th>Word</th>
                          <th>Synonyms</th>
                          <th>Antonyms</th>
                          <th>বাংলা অর্থ</th>
                          <th>Exam / Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartEntries.map((entry) => {
                          const isHi = entry.id === highlightEntryId;
                          const isBoardRow = entry.part === "BOARD";
                          const boardSynBadges = entry.boardSynBadges || [];
                          const boardAntBadges = entry.boardAntBadges || [];
                          const boardBadges = entry.boardBadges || [];
                          const admHeadBadges = entry.headwordAdmissionBadges || [];
                          const primaryAdmBadge = entry.examBadges[0] || admHeadBadges[0];
                          const showBoardOriginTag = boardBadges.length > 0;
                          const showAdmOriginTag = Boolean(entry.headwordCameAtAdmission);

                          return (
                            <tr
                              key={entry.id}
                              ref={isHi ? highlightRowRef : undefined}
                              className={isHi ? styles.chartRowHighlight : undefined}
                            >
                              <td
                                className={`mono ${isBoardRow ? styles.chartRowNumBoard : ""}`}
                                style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}
                              >
                                {isBoardRow ? `HSC-${entry.rowNumber}` : `${entry.part}-${entry.rowNumber}`}
                              </td>
                              <td>
                                <div className={styles.chartHeadwordCell}>
                                  {showAdmOriginTag ? (
                                    <button
                                      type="button"
                                      className={styles.chartHeadwordAdmBtn}
                                      title={
                                        admHeadBadges.length > 0
                                          ? `Came at Admission (${admHeadBadges.join(", ")}) — Click to open MCQ`
                                          : "Came at Admission — Click to open MCQ"
                                      }
                                      onClick={() =>
                                        openAdmissionForChartRow(
                                          entry,
                                          entry.headwordAdmissionQuestionId,
                                          entry.word
                                        )
                                      }
                                    >
                                      {entry.word}
                                    </button>
                                  ) : (
                                    <strong style={{ color: "var(--primary)", fontSize: "0.96rem" }}>
                                      {entry.word}
                                    </strong>
                                  )}
                                  {showBoardOriginTag && (
                                    <div className={styles.chartOriginTags}>
                                      <span className={styles.chartOriginBoard}>
                                        {t("chartHscBoardTag")}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <ChartTermsList
                                  text={entry.synonymsText}
                                  highlights={entry.synTermHighlights}
                                  onPickAdmission={(qId, term) =>
                                    openAdmissionForChartRow(entry, qId, term)
                                  }
                                />
                                {(entry.synBadges.length > 0 || boardSynBadges.length > 0) && (
                                  <div className={styles.chartBadgesRow}>
                                    {entry.synBadges.map((b) => (
                                      <button
                                        key={`adm-syn-${b}`}
                                        type="button"
                                        className={styles.chartBadgeBtn}
                                        onClick={() => openAdmissionForChartRow(entry)}
                                        title="View matching Admission MCQ"
                                      >
                                        Syn: {b}
                                      </button>
                                    ))}
                                    {boardSynBadges.map((b, bIdx) => (
                                      <button
                                        key={`hsc-syn-${b.questionId}-${b.letter}-${bIdx}`}
                                        type="button"
                                        className={styles.chartBoardBadgeBtn}
                                        onClick={() => openHscBoardFromChart(b)}
                                        title={`Open HSC Board Question: ${b.fullLabel} (${b.letter}) Synonym`}
                                      >
                                        Syn: {b.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td>
                                <ChartTermsList
                                  text={entry.antonymsText}
                                  highlights={entry.antTermHighlights}
                                  onPickAdmission={(qId, term) =>
                                    openAdmissionForChartRow(entry, qId, term)
                                  }
                                />
                                {(entry.antBadges.length > 0 || boardAntBadges.length > 0) && (
                                  <div className={styles.chartBadgesRow}>
                                    {entry.antBadges.map((b) => (
                                      <button
                                        key={`adm-ant-${b}`}
                                        type="button"
                                        className={styles.chartBadgeBtn}
                                        onClick={() => openAdmissionForChartRow(entry)}
                                        title="View matching Admission MCQ"
                                      >
                                        Ant: {b}
                                      </button>
                                    ))}
                                    {boardAntBadges.map((b, bIdx) => (
                                      <button
                                        key={`hsc-ant-${b.questionId}-${b.letter}-${bIdx}`}
                                        type="button"
                                        className={styles.chartBoardBadgeBtn}
                                        onClick={() => openHscBoardFromChart(b)}
                                        title={`Open HSC Board Question: ${b.fullLabel} (${b.letter}) Antonym`}
                                      >
                                        Ant: {b.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="bn-text">{entry.banglaMeaning || "—"}</td>
                              <td>
                                <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                                  {primaryAdmBadge && (
                                    <button
                                      type="button"
                                      className={styles.chartBadgeBtn}
                                      onClick={() => openAdmissionForChartRow(entry)}
                                      title="View matching Admission MCQ"
                                    >
                                      {primaryAdmBadge} →
                                    </button>
                                  )}
                                  {boardBadges.slice(0, 2).map((b, bIdx) => (
                                    <button
                                      key={`hsc-act-${b.questionId}-${b.letter}-${bIdx}`}
                                      type="button"
                                      className={styles.chartBoardBadgeBtn}
                                      onClick={() => openHscBoardFromChart(b)}
                                      title={`Open HSC Board Question: ${b.fullLabel} (${b.letter})`}
                                    >
                                      {b.label} →
                                    </button>
                                  ))}
                                  {boardBadges.length > 2 && (
                                    <button
                                      type="button"
                                      className={styles.chartBoardBadgeBtn}
                                      onClick={() => openHscBoardFromChart(boardBadges[2])}
                                      title={`+${boardBadges.length - 2} more HSC Board appearance(s)`}
                                    >
                                      +{boardBadges.length - 2} Board →
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    disabled={addingWordKey === `ch-${entry.id}`}
                                    onClick={() => addAdmissionWordToStudio(entry.word, `ch-${entry.id}`)}
                                  >
                                    {addingWordKey === `ch-${entry.id}` ? "..." : "+ Add"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </>
                  ) : chartType === "SPELLING" ? (
                    <>
                      <thead>
                        <tr>
                          <th style={{ width: 64 }}>#</th>
                          <th>Correct Spelling</th>
                          <th>Spelling Tip / Tricky Spot</th>
                          <th>বাংলা অর্থ</th>
                          <th>University / Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartEntries.map((entry) => {
                          const isHi = entry.id === highlightEntryId;
                          return (
                            <tr
                              key={entry.id}
                              ref={isHi ? highlightRowRef : undefined}
                              className={isHi ? styles.chartRowHighlight : undefined}
                            >
                              <td className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                                {entry.part}-{entry.rowNumber}
                              </td>
                              <td>
                                <strong style={{ color: "var(--adm-spell)", fontSize: "0.96rem" }}>
                                  {entry.word}
                                </strong>
                              </td>
                              <td>{entry.tipOrUsage || "—"}</td>
                              <td className="bn-text">{entry.banglaMeaning || "—"}</td>
                              <td>
                                <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                                  {entry.examBadges.map((b) => (
                                    <button
                                      key={b}
                                      type="button"
                                      className={styles.chartBadgeBtn}
                                      onClick={() => openAdmissionForChartRow(entry)}
                                    >
                                      {b} →
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    disabled={addingWordKey === `ch-${entry.id}`}
                                    onClick={() => addAdmissionWordToStudio(entry.word, `ch-${entry.id}`)}
                                  >
                                    {addingWordKey === `ch-${entry.id}` ? "..." : "+ Add"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </>
                  ) : (
                    <>
                      <thead>
                        <tr>
                          <th style={{ width: 64 }}>#</th>
                          <th>Appropriate Preposition</th>
                          <th>Meaning / Usage</th>
                          <th>University &amp; Session</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartEntries.map((entry) => {
                          const isHi = entry.id === highlightEntryId;
                          return (
                            <tr
                              key={entry.id}
                              ref={isHi ? highlightRowRef : undefined}
                              className={isHi ? styles.chartRowHighlight : undefined}
                            >
                              <td className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                                {entry.rowNumber}
                              </td>
                              <td>
                                <strong style={{ color: "var(--primary)", fontSize: "0.96rem" }}>
                                  {entry.word}
                                </strong>
                              </td>
                              <td>{entry.tipOrUsage || "—"}</td>
                              <td>
                                <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                                  {entry.examBadges.map((b) => (
                                    <button
                                      key={b}
                                      type="button"
                                      className={styles.chartBadgeBtn}
                                      onClick={() => openAdmissionForChartRow(entry)}
                                    >
                                      {b} →
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </>
                  )}
                </table>
              </div>
            </div>
          )}

          {!chartLoading && chartEntries.length > 0 && (
            <LoadMoreFooter
              autoLoadOnScroll
              buttonId="charts-load-more-btn"
              loadedCount={chartEntries.length}
              totalCount={chartTotal || chartEntries.length}
              hasMore={chartHasMore}
              loading={chartLoadingMore}
              onLoadMore={loadMoreCharts}
              showAllLabel={chartHasMore ? t("showAllBtn") : undefined}
              onShowAll={chartHasMore ? showAllCharts : undefined}
              buttonLabel={t("loadMoreEntries", {
                count: Math.min(
                  30,
                  Math.max(1, (chartTotal || chartEntries.length) - chartEntries.length)
                ),
              })}
              loadingLabel={t("loadingMore")}
              showingText={t("showingCountOf", {
                loaded: chartEntries.length,
                total: chartTotal || chartEntries.length,
              })}
              loadingSkeleton={<ChartRowsMoreSkeleton count={4} />}
            />
          )}
        </>
      ) : (
        <>
          {/* Focused Spotlight Card (from HSC Textbook Spelling / Syn-Ant jump) */}
          {focusQuestion && (
            <div
              ref={spotlightRef}
              className={`${styles.spotlightCard} ${
                focusQuestion.linkCategory === "SYN_ANT" ? styles.spotlightAmber : ""
              }`}
            >
              <div className={styles.spotlightBanner}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <span
                    className={`badge ${
                      focusQuestion.linkCategory === "SPELLING" ? "badge-blue" : "badge-amber"
                    }`}
                  >
                    {focusQuestion.linkCategory === "SPELLING"
                      ? t("admSpellingSpotlightTitle")
                      : t("admLinkedSpotlightTitle")}
                  </span>
                  {focusWord && <span className="badge badge-green">Word: {focusWord}</span>}
                  <span className="badge">{focusQuestion.sourceTag}</span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {fromSource === "book" && (
                    <Link href="/book" className="btn btn-secondary btn-sm">
                      {t("backToHscBook")}
                    </Link>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setFocusId("");
                      setFocusQuestion(null);
                    }}
                  >
                    ✕ Dismiss
                  </button>
                </div>
              </div>

              {relatedMatches.length > 1 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12, alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)", fontWeight: 600 }}>
                    Also asked in ({relatedMatches.length}):
                  </span>
                  {relatedMatches.map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      className={`${styles.topicPill} ${
                        rm.id === focusQuestion.id ? styles.topicPillActive : ""
                      }`}
                      onClick={() => setFocusId(rm.id)}
                    >
                      {rm.sourceTag}
                    </button>
                  ))}
                </div>
              )}

              {focusQuestion.passageText && (
                <div className={styles.passageBox} style={{ marginBottom: 12 }}>
                  <div className={styles.passageTitle}>{focusQuestion.passageTitle}</div>
                  <p className={styles.passageContent}>{focusQuestion.passageText}</p>
                </div>
              )}

              <div className={styles.mcqStem} style={{ marginBottom: 10 }}>
                Q{focusQuestion.questionNumber}. {focusQuestion.questionText}
              </div>

              <div className={styles.optionsGrid} style={{ marginBottom: 10 }}>
                {focusQuestion.options.map((opt) => (
                  <div
                    key={opt.letter}
                    className={`${styles.optionBtn} ${
                      opt.letter === focusQuestion.correctOption ? styles.optionCorrect : ""
                    }`}
                  >
                    <span className={styles.optionLetter}>({opt.letter})</span>
                    <span>{opt.text}</span>
                  </div>
                ))}
              </div>

              {focusQuestion.explanation && (
                <div className={styles.explanationBox}>
                  <div>
                    <strong>
                      Answer: ({focusQuestion.correctOption}) {focusQuestion.correctText}
                    </strong>{" "}
                    — {focusQuestion.explanation}
                  </div>
                  {getChartForQuestion(focusQuestion) && (
                    <div className={styles.explanationAction}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openChartFromQuestion(focusQuestion)}
                      >
                        {t("openFullChart")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {focusQuestion.targetWord && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={addingWordKey === `spot-${focusQuestion.id}`}
                    onClick={() =>
                      addAdmissionWordToStudio(focusQuestion.targetWord, `spot-${focusQuestion.id}`)
                    }
                  >
                    {addingWordKey === `spot-${focusQuestion.id}`
                      ? "Adding..."
                      : `${t("admAddTargetWord")} (${focusQuestion.targetWord})`}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Topic Quick Pills */}
          <div className={styles.topicPills}>
            <button
              type="button"
              className={`${styles.topicPill} ${admTopic === "ALL" ? styles.topicPillActive : ""}`}
              onClick={() => {
                setAdmTopic("ALL");
                setAdmPage(1);
              }}
            >
              {t("admAllTopics")} ({totalAdmissionAllTopics})
            </button>
            {admFacets.topics.map((tp) => (
              <button
                key={tp.slug}
                type="button"
                className={`${styles.topicPill} ${admTopic === tp.slug ? styles.topicPillActive : ""}`}
                onClick={() => {
                  setAdmTopic(tp.slug);
                  setAdmPage(1);
                }}
              >
                {SHORT_TOPIC_LABELS[tp.slug] || tp.name} ({tp.count})
              </button>
            ))}
          </div>

          {/* Search & Dropdown Filters */}
          <div className={styles.controlsRow}>
            <input
              className="input"
              style={{ flex: "1 1 240px", maxWidth: 340 }}
              value={admSearchInput}
              onChange={(e) => setAdmSearchInput(e.target.value)}
              placeholder={t("admSearchPlaceholder")}
            />
            <select
              className="select"
              style={{ maxWidth: 280 }}
              value={admTopic}
              onChange={(e) => {
                setAdmTopic(e.target.value);
                setAdmPage(1);
              }}
            >
              <option value="ALL">
                {t("admAllTopics")} ({totalAdmissionAllTopics})
              </option>
              {admFacets.topics.map((tp) => (
                <option key={tp.slug} value={tp.slug}>
                  {tp.name} ({tp.count})
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ maxWidth: 190 }}
              value={admUniversity}
              onChange={(e) => {
                setAdmUniversity(e.target.value);
                setAdmPage(1);
              }}
            >
              <option value="ALL">{t("admAllUniversities")}</option>
              {admFacets.universities.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.code} ({u.count})
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ maxWidth: 165 }}
              value={admSession}
              onChange={(e) => {
                setAdmSession(e.target.value);
                setAdmPage(1);
              }}
            >
              <option value="ALL">{t("admAllSessions")}</option>
              {admFacets.sessions.map((s) => (
                <option key={s.label} value={s.label}>
                  {s.label} ({s.count})
                </option>
              ))}
            </select>
          </div>

          {/* Interactive Practice vs Study Bar */}
          <div className={styles.quizBar}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className={`btn btn-sm ${!studyMode ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setStudyMode(false)}
              >
                {t("admModePractice")}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${studyMode ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setStudyMode(true)}
              >
                {t("admModeStudy")}
              </button>
              <span className="badge">Showing {admTotal} MCQs</span>
            </div>

            {!studyMode && quizStats.attempted > 0 && (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="badge badge-green">
                  Score: {quizStats.correct} / {quizStats.attempted}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedAnswers({})}
                >
                  Reset Answers
                </button>
              </div>
            )}
          </div>

          {admLoading ? (
            <AdmissionListSkeleton />
          ) : admQuestions.length === 0 ? (
            <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
              No Admission MCQs match your filter criteria.
            </div>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {admQuestions.map((q, idx) => {
                  const prevPassage = idx > 0 ? admQuestions[idx - 1].passageTitle : "";
                  const showPassage = Boolean(q.passageText && q.passageTitle !== prevPassage);
                  const chosenEntry = selectedAnswers[q.id];
                  const chosen = chosenEntry?.choice;
                  const reveal = studyMode || Boolean(chosen);
                  const chartTarget = getChartForQuestion(q);

                  return (
                    <React.Fragment key={q.id}>
                      {showPassage && (
                        <div className={styles.passageBox}>
                          <div className={styles.passageTitle}>{q.passageTitle}</div>
                          <p className={styles.passageContent}>{q.passageText}</p>
                        </div>
                      )}

                      <div className={`paper-card ${styles.mcqCard}`}>
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                            <span className="badge">Q{q.questionNumber}</span>
                            <span
                              className={`badge ${
                                q.linkCategory === "SPELLING"
                                  ? "badge-blue"
                                  : q.linkCategory === "SYN_ANT"
                                    ? "badge-amber"
                                    : "badge-green"
                              }`}
                            >
                              {q.sourceTag}
                            </span>
                            <span className="badge">
                              {q.subTopic || SHORT_TOPIC_LABELS[q.topicSlug] || q.topicName}
                            </span>
                          </div>

                          {(q.linkCategory === "SYN_ANT" || q.linkCategory === "SPELLING") &&
                            q.targetWord && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={addingWordKey === q.id}
                                onClick={() => addAdmissionWordToStudio(q.targetWord, q.id)}
                              >
                                {addingWordKey === q.id ? "Adding..." : `+ ${q.targetWord}`}
                              </button>
                            )}
                        </div>

                        <div className={styles.mcqStem}>{q.questionText}</div>

                        <div className={styles.optionsGrid}>
                          {q.options.map((opt) => {
                            const isCorrect = opt.letter === q.correctOption;
                            const isChosen = chosen === opt.letter;
                            let optClass = styles.optionBtn;
                            if (reveal) {
                              if (isCorrect) optClass = `${styles.optionBtn} ${styles.optionCorrect}`;
                              else if (isChosen && !isCorrect) {
                                optClass = `${styles.optionBtn} ${styles.optionWrong}`;
                              }
                            }

                            return (
                              <button
                                key={opt.letter}
                                type="button"
                                className={optClass}
                                disabled={studyMode}
                                onClick={() => handleOptionClick(q.id, opt.letter, q.correctOption)}
                              >
                                <span className={styles.optionLetter}>({opt.letter})</span>
                                <span>{opt.text}</span>
                              </button>
                            );
                          })}
                        </div>

                        {reveal && (
                          <div className={styles.explanationBox}>
                            <div>
                              <strong>
                                Answer: ({q.correctOption}) {q.correctText}
                              </strong>
                              {q.explanation ? ` — ${q.explanation}` : ""}
                            </div>
                            {chartTarget && (
                              <div className={styles.explanationAction}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => openChartFromQuestion(q)}
                                >
                                  {t("openFullChart")}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>

              <LoadMoreFooter
                autoLoadOnScroll
                buttonId="adm-load-more-btn"
                loadedCount={admQuestions.length}
                totalCount={admTotal}
                hasMore={admPage < admTotalPages}
                loading={admLoadingMore}
                onLoadMore={loadMoreAdmission}
                buttonLabel={t("loadMoreMcqs", {
                  count: Math.min(15, Math.max(1, admTotal - admQuestions.length)),
                })}
                loadingLabel={t("loadingMore")}
                showingText={t("showingCountOf", {
                  loaded: admQuestions.length,
                  total: admTotal,
                })}
                loadingSkeleton={<CardBatchSkeleton count={3} />}
              />
            </>
          )}
        </>
      )}

      <MasterChartPrintModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        activeChartType={chartType}
        activePart={chartPart}
        searchQuery={chartSearchInput}
        counts={chartCounts}
      />
    </div>
  );
}

export default function BoardQuestionsPage() {
  return (
    <Suspense fallback={<BoardQuestionsSkeleton />}>
      <BoardQuestionsContent />
    </Suspense>
  );
}
