"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { AdmissionOption, BoardQuestionRecord } from "@/lib/bookLinkerPure";
import { AdmissionListSkeleton, BoardQuestionsSkeleton } from "@/components/Skeletons";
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

function BoardQuestionsContent() {
  const { t, addCardsToStudio } = useApp();
  const searchParams = useSearchParams();

  const initialTab =
    searchParams.get("tab") === "admission" || Boolean(searchParams.get("q"))
      ? "admission"
      : "hsc";
  const initialTopic = searchParams.get("topic") || "ALL";
  const initialFocusId = searchParams.get("q") || "";
  const initialWord = searchParams.get("word") || "";
  const initialFrom = searchParams.get("from") || "";

  const [activeTab, setActiveTab] = useState<"hsc" | "admission">(initialTab);
  const [loading, setLoading] = useState(true);
  const [bookPublished, setBookPublished] = useState(false);

  // HSC Board State
  const [hscQuestions, setHscQuestions] = useState<BoardQuestionRecord[]>([]);
  const [boardFilter, setBoardFilter] = useState("ALL");
  const [hscSearch, setHscSearch] = useState("");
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

  // Interactive Quiz / Study Mode state
  const [studyMode, setStudyMode] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [addingWordKey, setAddingWordKey] = useState<string | null>(null);

  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const topListRef = useRef<HTMLDivElement | null>(null);

  // Keep URL param changes synced if user navigates while already on /board-questions
  useEffect(() => {
    const paramTab = searchParams.get("tab");
    const paramQ = searchParams.get("q") || "";
    const paramTopic = searchParams.get("topic") || "ALL";
    const paramWord = searchParams.get("word") || "";
    const paramFrom = searchParams.get("from") || "";
    if (paramTab === "admission" || paramQ) {
      setActiveTab("admission");
    } else if (paramTab === "hsc") {
      setActiveTab("hsc");
    }
    if (paramQ) {
      setFocusId(paramQ);
      setFocusWord(paramWord);
      setFromSource(paramFrom);
    }
    if (searchParams.get("topic")) {
      setAdmTopic(paramTopic);
      setAdmPage(1);
    }
  }, [searchParams]);

  // Initial HSC Board Questions load
  useEffect(() => {
    fetch("/api/book", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setBookPublished(Boolean(data.bookPublished));
        setHscQuestions(data.boardQuestions || []);
      })
      .finally(() => setLoading(false));
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setAdmSearch(admSearchInput.trim());
      setAdmPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [admSearchInput]);

  // Fetch Admission MCQs when on Admission tab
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
      params.set("page", String(admPage));
      params.set("limit", "25");

      const res = await fetch(`/api/admission-questions?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setAdmQuestions(data.questions || []);
        setAdmTotal(data.total ?? 0);
        setAdmTotalPages(data.totalPages ?? 1);
        setAdmFacets(data.facets || { topics: [], universities: [], sessions: [] });
        setFocusQuestion(data.focusQuestion || null);
        setRelatedMatches(data.relatedWordMatches || []);
      }
    } finally {
      setAdmLoading(false);
    }
  }, [admTopic, admUniversity, admSession, admSearch, admPage, focusId, focusWord]);

  useEffect(() => {
    if (activeTab === "admission") {
      fetchAdmission();
    }
  }, [activeTab, fetchAdmission]);

  // Auto-scroll spotlight into view when jumped from HSC Book
  useEffect(() => {
    if (focusQuestion && spotlightRef.current) {
      spotlightRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [focusQuestion]);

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

  const quizStats = useMemo(() => {
    const attempted = Object.keys(selectedAnswers).length;
    if (attempted === 0) return { attempted: 0, correct: 0 };
    const correctMap = new Map<string, string>();
    if (focusQuestion) correctMap.set(focusQuestion.id, focusQuestion.correctOption);
    for (const q of admQuestions) correctMap.set(q.id, q.correctOption);
    let correct = 0;
    for (const [qid, chosen] of Object.entries(selectedAnswers)) {
      if (correctMap.get(qid) === chosen) correct++;
    }
    return { attempted, correct };
  }, [selectedAnswers, admQuestions, focusQuestion]);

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

  async function addAdmissionWordToStudio(word: string, questionId: string) {
    const clean = word.trim();
    if (!clean) return;
    setAddingWordKey(questionId);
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

  function handleOptionClick(questionId: string, letter: string) {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: letter,
    }));
  }

  if (loading) {
    return <BoardQuestionsSkeleton />;
  }

  if (!bookPublished && hscQuestions.length === 0 && activeTab === "hsc") {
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

      {/* Mode Switcher Tabs */}
      <div className={styles.modeTabs} role="tablist" aria-label="Question bank mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "hsc"}
          className={`${styles.modeTabBtn} ${activeTab === "hsc" ? styles.modeTabActive : ""}`}
          onClick={() => setActiveTab("hsc")}
        >
          <span>{t("tabHscBoard")}</span>
          <span className="badge badge-danger">{hscQuestions.length}</span>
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
      </div>

      {toast && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {toast}
        </div>
      )}

      {activeTab === "hsc" ? (
        <>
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

          {filteredHsc.length === 0 ? (
            <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
              No board questions match your filter.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {filteredHsc.map((q) => (
                <div key={q.id} className="paper-card" style={{ padding: 22 }}>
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

                  <p style={{ fontSize: "0.96rem", lineHeight: 1.75, marginBottom: 14 }}>{q.passageText}</p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {q.items.map((it, idx) => (
                      <span key={idx} className="badge badge-accent">
                        ({it.letter}) {it.word} · {it.askType}
                        {it.answer ? ` → ${it.answer}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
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
                  <strong>
                    Answer: ({focusQuestion.correctOption}) {focusQuestion.correctText}
                  </strong>{" "}
                  — {focusQuestion.explanation}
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
              style={{ maxWidth: 220 }}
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
              <span className="badge">
                Showing {admTotal} MCQs
              </span>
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
                  const chosen = selectedAnswers[q.id];
                  const reveal = studyMode || Boolean(chosen);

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
                            <span className="badge">{q.subTopic || SHORT_TOPIC_LABELS[q.topicSlug] || q.topicName}</span>
                          </div>

                          {(q.linkCategory === "SYN_ANT" || q.linkCategory === "SPELLING") &&
                            q.targetWord && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={addingWordKey === q.id}
                                onClick={() => addAdmissionWordToStudio(q.targetWord, q.id)}
                              >
                                {addingWordKey === q.id
                                  ? "Adding..."
                                  : `+ ${q.targetWord}`}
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
                                onClick={() => handleOptionClick(q.id, opt.letter)}
                              >
                                <span className={styles.optionLetter}>({opt.letter})</span>
                                <span>{opt.text}</span>
                              </button>
                            );
                          })}
                        </div>

                        {reveal && (
                          <div className={styles.explanationBox}>
                            <strong>
                              Answer: ({q.correctOption}) {q.correctText}
                            </strong>
                            {q.explanation ? ` — ${q.explanation}` : ""}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>

              <div className={styles.paginationRow}>
                <span style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                  Page {admPage} of {admTotalPages} · {admTotal} total MCQs
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={admPage <= 1}
                    onClick={() => {
                      setAdmPage((p) => Math.max(1, p - 1));
                      topListRef.current?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={admPage >= admTotalPages}
                    onClick={() => {
                      setAdmPage((p) => Math.min(admTotalPages, p + 1));
                      topListRef.current?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    Next →
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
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
