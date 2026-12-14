"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import {
  AdmissionQuestionLinkRecord,
  AdmissionWordMatch,
  BoardQuestionRecord,
  BoardWordMatch,
  buildAdmissionWordIndexes,
  buildBoardWordIndex,
  normalizeBookWord,
  tokenizeLessonEnriched,
} from "@/lib/bookLinkerPure";
import {
  buildConnectionSummary,
  collectConnectedTermsForDrawer,
} from "@/lib/connectionHighlight";
import type { EnrichedWord } from "@/lib/wordLookup";
import {
  BookPageSkeleton,
  LessonPassageSkeleton,
  WordDrawerSkeleton,
} from "@/components/Skeletons";
import { HighlightedText } from "@/components/ExamQuestionModal";
import styles from "./page.module.css";

interface BookLessonDto {
  id: string;
  unitId: string;
  lessonNumber: string;
  titleEn: string;
  titleBn: string;
  contentText: string;
  boardWords: string[];
  contentLoaded?: boolean;
}

interface BookUnitDto {
  id: string;
  unitNumber: number;
  titleEn: string;
  titleBn: string;
  lessons: BookLessonDto[];
}

function formatAdmissionMatchRole(m: AdmissionWordMatch): string {
  switch (m.matchRole) {
    case "HEADWORD":
      return "Asked Word (Headword)";
    case "ANSWER":
      return "Direct Answer Word";
    case "SYNONYM":
      return m.targetWord ? `Synonym of '${m.targetWord}'` : "Synonym Match";
    case "ANTONYM":
      return m.targetWord ? `Antonym of '${m.targetWord}'` : "Antonym Match";
    case "RELATED":
      return m.viaWord ? `Syn/Ant via '${m.viaWord}'` : "Related Syn/Ant";
    case "SPELLING":
      return "Exact Spelling Target";
    case "SPELLING_OPTION":
      return "Spelling MCQ Word";
    default:
      return m.matchRole;
  }
}

export default function InteractiveBookPage() {
  const router = useRouter();
  const { t, addCardsToStudio } = useApp();
  const [loading, setLoading] = useState(true);
  const [bookPublished, setBookPublished] = useState(false);
  const [units, setUnits] = useState<BookUnitDto[]>([]);
  const [boardQuestions, setBoardQuestions] = useState<BoardQuestionRecord[]>([]);
  const [admissionQuestions, setAdmissionQuestions] = useState<AdmissionQuestionLinkRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [lessonCache, setLessonCache] = useState<
    Record<string, { contentText: string; boardWords: string[] }>
  >({});
  const [lessonLoading, setLessonLoading] = useState(false);
  const [mobileLessonsOpen, setMobileLessonsOpen] = useState(false);

  // Word drawer state
  const [drawerWord, setDrawerWord] = useState<string | null>(null);
  const [drawerBoardMatches, setDrawerBoardMatches] = useState<BoardWordMatch[]>([]);
  const [drawerAdmSynAnt, setDrawerAdmSynAnt] = useState<AdmissionWordMatch[]>([]);
  const [drawerAdmSpelling, setDrawerAdmSpelling] = useState<AdmissionWordMatch[]>([]);
  const [drawerLookup, setDrawerLookup] = useState<EnrichedWord | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [addedToast, setAddedToast] = useState("");
  const [addingAll, setAddingAll] = useState(false);

  useEffect(() => {
    if (!mobileLessonsOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileLessonsOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileLessonsOpen]);

  useEffect(() => {
    fetch("/api/book?scope=shell")
      .then((r) => r.json())
      .then((data) => {
        setBookPublished(Boolean(data.bookPublished));
        const fetchedUnits: BookUnitDto[] = data.units || [];
        setUnits(fetchedUnits);
        setBoardQuestions(data.boardQuestions || []);
        setAdmissionQuestions(data.admissionQuestions || []);

        const initialCache: Record<string, { contentText: string; boardWords: string[] }> = {};
        for (const u of fetchedUnits) {
          for (const l of u.lessons) {
            if (l.contentLoaded || l.contentText) {
              initialCache[l.id] = {
                contentText: l.contentText || "",
                boardWords: l.boardWords || [],
              };
            }
          }
        }
        setLessonCache(initialCache);

        const firstLesson = fetchedUnits.flatMap((u) => u.lessons)[0];
        if (firstLesson) setSelectedLessonId(firstLesson.id);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedLessonId || lessonCache[selectedLessonId]) return;
    let active = true;
    setLessonLoading(true);
    fetch(`/api/book?lessonId=${encodeURIComponent(selectedLessonId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.lesson?.id) {
          setLessonCache((prev) => ({
            ...prev,
            [data.lesson.id]: {
              contentText: data.lesson.contentText || "",
              boardWords: data.lesson.boardWords || [],
            },
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLessonLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedLessonId, lessonCache]);

  const boardIndex = useMemo(() => buildBoardWordIndex(boardQuestions), [boardQuestions]);
  const { synAntIndex, spellingIndex } = useMemo(
    () => buildAdmissionWordIndexes(admissionQuestions),
    [admissionQuestions]
  );

  const filteredUnits = useMemo(() => {
    if (!search.trim()) return units;
    const q = search.toLowerCase();
    return units
      .map((u) => ({
        ...u,
        lessons: u.lessons.filter((l) => {
          const cachedText = lessonCache[l.id]?.contentText ?? l.contentText ?? "";
          return (
            l.titleEn.toLowerCase().includes(q) ||
            l.titleBn.toLowerCase().includes(q) ||
            cachedText.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((u) => u.lessons.length > 0 || u.titleEn.toLowerCase().includes(q));
  }, [units, search, lessonCache]);

  const activeLesson = useMemo(() => {
    for (const u of units) {
      const found = u.lessons.find((l) => l.id === selectedLessonId);
      if (found) {
        const cached = lessonCache[found.id];
        if (cached) {
          return {
            ...found,
            contentText: cached.contentText,
            boardWords: cached.boardWords,
            contentLoaded: true,
          };
        }
        return {
          ...found,
          contentLoaded: Boolean(found.contentLoaded || found.contentText),
        };
      }
    }
    return null;
  }, [units, selectedLessonId, lessonCache]);

  const tokens = useMemo(() => {
    if (!activeLesson || !activeLesson.contentLoaded) return [];
    return tokenizeLessonEnriched(
      activeLesson.contentText,
      boardIndex,
      synAntIndex,
      spellingIndex
    );
  }, [activeLesson, boardIndex, synAntIndex, spellingIndex]);

  const lessonCounts = useMemo(() => {
    const boardSet = new Set<string>();
    const admSynSet = new Set<string>();
    const admSpellSet = new Set<string>();
    for (const tk of tokens) {
      if (tk.type !== "highlight" || !tk.normalized) continue;
      if (tk.boardMatches?.length) boardSet.add(tk.normalized);
      if (tk.admissionSynAntMatches?.length) admSynSet.add(tk.normalized);
      if (tk.admissionSpellingMatches?.length) admSpellSet.add(tk.normalized);
    }
    return {
      boardWords: Array.from(boardSet),
      admSynWordsCount: admSynSet.size,
      admSpellWordsCount: admSpellSet.size,
    };
  }, [tokens]);

  const connectedTermsMap = useMemo(() => {
    if (!drawerWord) return new Map<string, string[]>();
    return collectConnectedTermsForDrawer(
      drawerWord,
      drawerBoardMatches,
      drawerAdmSynAnt,
      drawerAdmSpelling
    );
  }, [drawerWord, drawerBoardMatches, drawerAdmSynAnt, drawerAdmSpelling]);

  async function inspectWord(
    word: string,
    bMatches: BoardWordMatch[] = [],
    admSynMatches: AdmissionWordMatch[] = [],
    admSpellMatches: AdmissionWordMatch[] = []
  ) {
    setDrawerWord(word);
    setDrawerBoardMatches(bMatches);
    setDrawerAdmSynAnt(admSynMatches);
    setDrawerAdmSpelling(admSpellMatches);
    setDrawerLookup(null);
    setDrawerLoading(true);
    setAddedToast("");
    try {
      const res = await fetch(`/api/words/lookup?word=${encodeURIComponent(word)}`);
      const data = await res.json();
      if (res.ok && data.word) {
        setDrawerLookup(data.word);
      }
    } finally {
      setDrawerLoading(false);
    }
  }

  function handleHighlightClick(
    normWord: string,
    bMatches: BoardWordMatch[] = [],
    admSynMatches: AdmissionWordMatch[] = [],
    admSpellMatches: AdmissionWordMatch[] = []
  ) {
    const hasBoard = bMatches.length > 0;
    const hasSynAnt = admSynMatches.length > 0;
    const hasSpelling = admSpellMatches.length > 0;

    // Pure Spelling word -> jump straight to the exact Admission Spelling MCQ
    if (hasSpelling && !hasBoard && !hasSynAnt) {
      const firstSpell = admSpellMatches[0];
      const href = `/board-questions?tab=admission&topic=spelling&q=${encodeURIComponent(
        firstSpell.questionId
      )}&word=${encodeURIComponent(normWord)}&from=book`;
      router.push(href);
      return;
    }

    inspectWord(normWord, bMatches, admSynMatches, admSpellMatches);
  }

  function handleAddSingleWord() {
    if (!drawerLookup) return;
    addCardsToStudio([drawerLookup]);
    setAddedToast(t("addedToFlashcards"));
  }

  async function handleAddAllLessonWords() {
    if (lessonCounts.boardWords.length === 0) return;
    setAddingAll(true);
    try {
      const res = await fetch("/api/words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: lessonCounts.boardWords }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.words)) {
        addCardsToStudio(data.words);
        setAddedToast(`${data.words.length} board words added to Flashcard Studio!`);
      }
    } finally {
      setAddingAll(false);
    }
  }

  if (loading) {
    return <BookPageSkeleton />;
  }

  if (!bookPublished && units.length === 0) {
    return (
      <div className="container page-shell" style={{ maxWidth: 640, textAlign: "center" }}>
        <div className="paper-card-dashed" style={{ padding: 36 }}>
          <h1 style={{ fontSize: "1.4rem", marginBottom: 10 }}>{t("bookTitle")}</h1>
          <p style={{ color: "var(--ink-muted)" }}>{t("bookNotPublished")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.65rem" }}>{t("bookTitle")}</h1>
        <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem", marginTop: 4 }}>
          Click any highlighted exam word to inspect Bangla meaning, past HSC Board Questions, or University Admission Syn/Ant &amp; Spelling MCQs.
        </p>

        <div className={styles.legendBar}>
          <span className={styles.legendItem}>
            <span className={styles.legendSwatchRed} />
            {t("legendHscBoard")}
          </span>
          <span className={styles.legendItem}>
            <span className={styles.legendSwatchAmber} />
            {t("legendAdmSynAnt")}
          </span>
          <span className={styles.legendItem}>
            <span className={styles.legendSwatchBlue} />
            {t("legendAdmSpelling")}
          </span>
        </div>
      </div>

      {addedToast && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {addedToast}
        </div>
      )}

      {units.length === 0 ? (
        <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
          No textbook units have been imported yet. Use /admin/book to add units and lessons.
        </div>
      ) : (
        <>
          <div className={styles.mobileLessonBar}>
            <button
              type="button"
              id="mobile-lesson-picker-btn"
              className={styles.mobileLessonTrigger}
              onClick={() => setMobileLessonsOpen(true)}
            >
              <span className={styles.mobileLessonCurrent}>
                {activeLesson
                  ? `Lesson ${activeLesson.lessonNumber}: ${activeLesson.titleEn}`
                  : t("bookLessonsTitle")}
              </span>
              <span className="badge badge-green" style={{ flexShrink: 0 }}>
                {t("bookChangeLesson")} ▾
              </span>
            </button>
          </div>

          <div className={styles.layout}>
            <div
              className={`${styles.sidebarBackdrop} ${
                mobileLessonsOpen ? styles.sidebarBackdropOpen : ""
              }`}
              onClick={() => setMobileLessonsOpen(false)}
            >
              <aside
                className={`paper-card ${styles.sidebar}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className={styles.mobileSheetHeader}>
                  <strong style={{ fontSize: "1rem", color: "var(--ink)" }}>
                    {t("bookLessonsTitle")}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setMobileLessonsOpen(false)}
                    aria-label="Close lessons list"
                  >
                    ✕
                  </button>
                </div>
                <input
                  className="input"
                  style={{ marginBottom: 14 }}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search units or lessons..."
                />
                {filteredUnits.map((unit) => (
                  <div key={unit.id} className={styles.unitBlock}>
                    <div className={styles.unitTitle}>
                      Unit {unit.unitNumber}: {unit.titleEn}
                    </div>
                    {unit.lessons.map((lesson) => (
                      <button
                        key={lesson.id}
                        type="button"
                        className={`${styles.lessonBtn} ${
                          selectedLessonId === lesson.id ? styles.lessonBtnActive : ""
                        }`}
                        onClick={() => {
                          setSelectedLessonId(lesson.id);
                          setMobileLessonsOpen(false);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Lesson {lesson.lessonNumber}: {lesson.titleEn}
                      </button>
                    ))}
                  </div>
                ))}
              </aside>
            </div>

          <article className={`paper-card ${styles.readerCard}`}>
            {activeLesson ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
                  <div>
                    <span className="badge badge-green">Lesson {activeLesson.lessonNumber}</span>
                    <h2 style={{ fontSize: "1.4rem", marginTop: 6 }}>{activeLesson.titleEn}</h2>
                    {activeLesson.titleBn && (
                      <div className="bn-text" style={{ color: "var(--ink-muted)" }}>
                        {activeLesson.titleBn}
                      </div>
                    )}
                    <div className={styles.lessonStatsRow}>
                      {lessonCounts.boardWords.length > 0 && (
                        <span className="badge badge-danger">
                          HSC Board ({lessonCounts.boardWords.length})
                        </span>
                      )}
                      {lessonCounts.admSynWordsCount > 0 && (
                        <span className="badge badge-amber">
                          Admission Syn/Ant ({lessonCounts.admSynWordsCount})
                        </span>
                      )}
                      {lessonCounts.admSpellWordsCount > 0 && (
                        <span className="badge badge-blue">
                          Admission Spelling ({lessonCounts.admSpellWordsCount})
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <Link
                      href={`/study?unitId=${encodeURIComponent(activeLesson.unitId)}&lessonId=${encodeURIComponent(activeLesson.id)}`}
                      className="btn btn-primary btn-sm"
                    >
                      {t("practiceLessonMcq")}
                    </Link>
                    {lessonCounts.boardWords.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-accent btn-sm"
                        disabled={addingAll}
                        onClick={handleAddAllLessonWords}
                      >
                        {addingAll
                          ? "Adding..."
                          : `${t("addAllBoardWords")} (${lessonCounts.boardWords.length})`}
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.passageBody}>
                  {lessonLoading || !activeLesson.contentLoaded ? (
                    <LessonPassageSkeleton />
                  ) : (
                    tokens.map((tok, i) => {
                      if (tok.type === "highlight") {
                        const bMatches = tok.boardMatches || [];
                        const sMatches = tok.admissionSynAntMatches || [];
                        const spMatches = tok.admissionSpellingMatches || [];
                        const hasBoard = bMatches.length > 0;
                        const hasSyn = sMatches.length > 0;
                        const hasSpell = spMatches.length > 0;

                        let className = styles.admissionSynAntWord;
                        if (hasSpell && (hasBoard || hasSyn)) {
                          className = styles.multiSpellingWord;
                        } else if (hasSpell) {
                          className = styles.admissionSpellingWord;
                        } else if (hasBoard) {
                          className = hasSyn
                            ? `${styles.boardWord} ${styles.boardPlusAdmission}`
                            : styles.boardWord;
                        }

                        const tooltipParts: string[] = [];
                        if (hasBoard) tooltipParts.push(`HSC Board (${bMatches.map((m) => m.boardLabel).slice(0, 2).join(", ")})`);
                        if (hasSyn) tooltipParts.push(`Admission Syn/Ant (${sMatches.map((m) => m.sourceTag).slice(0, 2).join(", ")})`);
                        if (hasSpell) {
                          tooltipParts.push(
                            `Admission Spelling (${spMatches.map((m) => m.sourceTag).join(", ")}) — Click to jump →`
                          );
                        }

                        return (
                          <span
                            key={i}
                            role="button"
                            tabIndex={0}
                            className={className}
                            title={tooltipParts.join(" · ")}
                            onClick={() =>
                              handleHighlightClick(
                                tok.normalized || tok.text,
                                bMatches,
                                sMatches,
                                spMatches
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleHighlightClick(
                                  tok.normalized || tok.text,
                                  bMatches,
                                  sMatches,
                                  spMatches
                                );
                              }
                            }}
                          >
                            {tok.text}
                          </span>
                        );
                      }
                      if (tok.type === "word") {
                        return (
                          <span
                            key={i}
                            className={styles.normalWord}
                            onClick={() => inspectWord(tok.normalized || tok.text)}
                          >
                            {tok.text}
                          </span>
                        );
                      }
                      return <React.Fragment key={i}>{tok.text}</React.Fragment>;
                    })
                  )}
                </div>
              </>
            ) : (
              <p style={{ color: "var(--ink-muted)" }}>Select a lesson from the sidebar.</p>
            )}
          </article>
        </div>
        </>
      )}

      {/* Non-disruptive Side Drawer / Bottom Sheet */}
      {drawerWord && (
        <div className={styles.drawerBackdrop} onClick={() => setDrawerWord(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1.35rem", color: "var(--primary)" }}>{drawerWord}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setDrawerWord(null)}
              >
                ✕
              </button>
            </div>

            {drawerLoading ? (
              <WordDrawerSkeleton />
            ) : drawerLookup ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="bn-text" style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--primary)" }}>
                  {drawerLookup.banglaMeaning || "—"}
                </div>
                {drawerLookup.englishMeaning && (
                  <p style={{ fontSize: "0.9rem" }}>{drawerLookup.englishMeaning}</p>
                )}
                {drawerLookup.synonyms.length > 0 && (
                  <div className={styles.synListWrap}>
                    <strong>Synonyms:</strong>
                    {drawerLookup.synonyms.map((syn, idx) => {
                      const tags = connectedTermsMap.get(normalizeBookWord(syn));
                      return (
                        <span key={`${syn}-${idx}`} style={{ display: "inline-flex", alignItems: "center" }}>
                          {tags ? (
                            <mark
                              className="mark-exam-blue"
                              title={`Connected in ${tags.join(", ")}`}
                            >
                              {syn}
                            </mark>
                          ) : (
                            <span>{syn}</span>
                          )}
                          {idx < drawerLookup.synonyms.length - 1 ? "," : ""}
                        </span>
                      );
                    })}
                  </div>
                )}
                {drawerLookup.antonyms.length > 0 && (
                  <div className={styles.synListWrap}>
                    <strong style={{ color: "var(--accent)" }}>Antonyms:</strong>
                    {drawerLookup.antonyms.map((ant, idx) => {
                      const tags = connectedTermsMap.get(normalizeBookWord(ant));
                      return (
                        <span key={`${ant}-${idx}`} style={{ display: "inline-flex", alignItems: "center" }}>
                          {tags ? (
                            <mark
                              className="mark-exam-blue"
                              title={`Connected in ${tags.join(", ")}`}
                            >
                              {ant}
                            </mark>
                          ) : (
                            <span>{ant}</span>
                          )}
                          {idx < drawerLookup.antonyms.length - 1 ? "," : ""}
                        </span>
                      );
                    })}
                  </div>
                )}
                {drawerLookup.exampleSentence && (
                  <p style={{ fontSize: "0.86rem", fontStyle: "italic", color: "var(--ink-muted)" }}>
                    “{drawerLookup.exampleSentence}”
                  </p>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 6 }}
                  onClick={handleAddSingleWord}
                >
                  {t("addToFlashcards")}
                </button>
              </div>
            ) : null}

            {/* Matching Admission Spelling Section */}
            {drawerAdmSpelling.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
                <h4 style={{ fontSize: "0.95rem", color: "var(--adm-spell)" }}>
                  {t("drawerAdmSpellingTitle")} ({drawerAdmSpelling.length})
                </h4>
                {drawerAdmSpelling.map((m, idx) => {
                  const connInfo = buildConnectionSummary(
                    drawerWord,
                    m,
                    drawerLookup?.synonyms || [],
                    drawerLookup?.antonyms || []
                  );
                  return (
                    <div key={`${m.questionId}-${idx}`} className={styles.admSpellCard}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <span className="badge badge-blue">{m.sourceTag}</span>
                        <span className="badge">{formatAdmissionMatchRole(m)}</span>
                      </div>
                      <div className={styles.connectionNote}>{connInfo.summaryText}</div>
                      <p style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                        <HighlightedText
                          text={m.questionText}
                          terms={connInfo.cardHighlightTerms}
                          primaryWord={drawerWord}
                        />
                      </p>
                      <div className={styles.miniOpts}>
                        {m.options.map((opt) => (
                          <div
                            key={opt.letter}
                            className={`${styles.miniOpt} ${
                              opt.letter === m.correctOption ? styles.miniOptCorrect : ""
                            }`}
                          >
                            ({opt.letter}){" "}
                            <HighlightedText
                              text={opt.text}
                              terms={connInfo.cardHighlightTerms}
                              primaryWord={drawerWord}
                            />
                          </div>
                        ))}
                      </div>
                      {m.explanation && (
                        <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", lineHeight: 1.5 }}>
                          <HighlightedText
                            text={m.explanation}
                            terms={connInfo.cardHighlightTerms}
                            primaryWord={drawerWord}
                          />
                        </p>
                      )}
                      <div className={styles.drawerActions}>
                        <Link
                          href={`/board-questions?tab=admission&topic=spelling&q=${encodeURIComponent(
                            m.questionId
                          )}&word=${encodeURIComponent(drawerWord)}&from=book`}
                          className="btn btn-primary btn-sm"
                        >
                          {t("jumpToSpellingQuestion")}
                        </Link>
                        <Link
                          href={`/board-questions?tab=charts&chart=spelling&highlight=${encodeURIComponent(
                            m.targetWord || drawerWord
                          )}&from=book`}
                          className="btn btn-secondary btn-sm"
                        >
                          {t("openFullList")}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Matching HSC Board Questions */}
            {drawerBoardMatches.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
                <h4 style={{ fontSize: "0.95rem", color: "var(--danger)" }}>
                  Matching HSC Board Questions ({drawerBoardMatches.length})
                </h4>
                {drawerBoardMatches.map((m, idx) => {
                  const hscHref = `/board-questions?tab=hsc&hscQ=${encodeURIComponent(
                    m.questionId
                  )}&word=${encodeURIComponent(m.targetWord || drawerWord)}&letter=${encodeURIComponent(
                    m.letter
                  )}&from=book`;
                  return (
                    <div key={idx} className={styles.bqCard}>
                      <div style={{ display: "flex", gap: 8, marginBottom: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <Link
                          href={hscHref}
                          className={`badge badge-danger ${styles.badgeLink}`}
                          title={`Open ${m.boardLabel} in HSC Board Questions`}
                        >
                          {m.boardLabel} ↗
                        </Link>
                        <span className="badge badge-accent">
                          ({m.letter}) Asked: {m.askType}
                        </span>
                        {m.answer && <span className="badge badge-green">Ans: {m.answer}</span>}
                      </div>
                      <p style={{ fontSize: "0.85rem", color: "var(--ink-muted)", lineHeight: 1.55 }}>
                        <HighlightedText
                          text={m.passageText}
                          terms={[
                            m.targetWord,
                            ...(m.answer ? m.answer.split(/[,;/]/).map((s) => s.trim()) : []),
                          ]}
                          primaryWord={drawerWord}
                        />
                      </p>
                      <div className={styles.drawerActions} style={{ marginTop: 8 }}>
                        <Link href={hscHref} className="btn btn-secondary btn-sm">
                          {t("openInQuestionBank")}
                        </Link>
                        <Link
                          href={`/board-questions?tab=charts&chart=syn-ant&highlight=${encodeURIComponent(
                            m.targetWord || drawerWord
                          )}&from=book`}
                          className="btn btn-secondary btn-sm"
                        >
                          {t("openFullList")}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Matching University Admission Syn/Ant Questions */}
            {drawerAdmSynAnt.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
                <h4 style={{ fontSize: "0.95rem", color: "var(--adm-vocab)" }}>
                  {t("drawerAdmSynAntTitle")} ({drawerAdmSynAnt.length})
                </h4>
                {drawerAdmSynAnt.map((m, idx) => {
                  const connInfo = buildConnectionSummary(
                    drawerWord,
                    m,
                    drawerLookup?.synonyms || [],
                    drawerLookup?.antonyms || []
                  );
                  return (
                    <div key={`${m.questionId}-${idx}`} className={styles.admCard}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <span className="badge badge-amber">{m.sourceTag}</span>
                        <span className="badge">{formatAdmissionMatchRole(m)}</span>
                      </div>
                      <div className={styles.connectionNote}>{connInfo.summaryText}</div>
                      <p style={{ fontSize: "0.88rem", fontWeight: 600, lineHeight: 1.5 }}>
                        <HighlightedText
                          text={m.questionText}
                          terms={connInfo.cardHighlightTerms}
                          primaryWord={drawerWord}
                        />
                      </p>
                      <div className={styles.miniOpts}>
                        {m.options.map((opt) => (
                          <div
                            key={opt.letter}
                            className={`${styles.miniOpt} ${
                              opt.letter === m.correctOption ? styles.miniOptCorrect : ""
                            }`}
                          >
                            ({opt.letter}){" "}
                            <HighlightedText
                              text={opt.text}
                              terms={connInfo.cardHighlightTerms}
                              primaryWord={drawerWord}
                            />
                          </div>
                        ))}
                      </div>
                      {m.explanation && (
                        <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", lineHeight: 1.5 }}>
                          <HighlightedText
                            text={m.explanation}
                            terms={connInfo.cardHighlightTerms}
                            primaryWord={drawerWord}
                          />
                        </p>
                      )}
                      <div className={styles.drawerActions}>
                        <Link
                          href={`/board-questions?tab=admission&topic=vocabulary&q=${encodeURIComponent(
                            m.questionId
                          )}&word=${encodeURIComponent(drawerWord)}&from=book`}
                          className="btn btn-secondary btn-sm"
                        >
                          {t("openInQuestionBank")}
                        </Link>
                        <Link
                          href={`/board-questions?tab=charts&chart=syn-ant&highlight=${encodeURIComponent(
                            m.targetWord || drawerWord
                          )}&from=book`}
                          className="btn btn-secondary btn-sm"
                        >
                          {t("openFullList")}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

