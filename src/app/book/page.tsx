"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  BoardQuestionRecord,
  BoardWordMatch,
  buildBoardWordIndex,
  tokenizeLessonWithBoardIndex,
} from "@/lib/bookLinkerPure";
import type { EnrichedWord } from "@/lib/wordLookup";
import styles from "./page.module.css";

interface BookLessonDto {
  id: string;
  unitId: string;
  lessonNumber: string;
  titleEn: string;
  titleBn: string;
  contentText: string;
  boardWords: string[];
}

interface BookUnitDto {
  id: string;
  unitNumber: number;
  titleEn: string;
  titleBn: string;
  lessons: BookLessonDto[];
}

export default function InteractiveBookPage() {
  const { t, addCardsToStudio } = useApp();
  const [loading, setLoading] = useState(true);
  const [bookPublished, setBookPublished] = useState(false);
  const [units, setUnits] = useState<BookUnitDto[]>([]);
  const [boardQuestions, setBoardQuestions] = useState<BoardQuestionRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  // Word drawer state
  const [drawerWord, setDrawerWord] = useState<string | null>(null);
  const [drawerMatches, setDrawerMatches] = useState<BoardWordMatch[]>([]);
  const [drawerLookup, setDrawerLookup] = useState<EnrichedWord | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [addedToast, setAddedToast] = useState("");
  const [addingAll, setAddingAll] = useState(false);

  useEffect(() => {
    fetch("/api/book", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setBookPublished(Boolean(data.bookPublished));
        const fetchedUnits: BookUnitDto[] = data.units || [];
        setUnits(fetchedUnits);
        setBoardQuestions(data.boardQuestions || []);
        const firstLesson = fetchedUnits.flatMap((u) => u.lessons)[0];
        if (firstLesson) setSelectedLessonId(firstLesson.id);
      })
      .finally(() => setLoading(false));
  }, []);

  const boardIndex = useMemo(() => buildBoardWordIndex(boardQuestions), [boardQuestions]);

  const filteredUnits = useMemo(() => {
    if (!search.trim()) return units;
    const q = search.toLowerCase();
    return units
      .map((u) => ({
        ...u,
        lessons: u.lessons.filter(
          (l) =>
            l.titleEn.toLowerCase().includes(q) ||
            l.titleBn.toLowerCase().includes(q) ||
            l.contentText.toLowerCase().includes(q)
        ),
      }))
      .filter((u) => u.lessons.length > 0 || u.titleEn.toLowerCase().includes(q));
  }, [units, search]);

  const activeLesson = useMemo(() => {
    for (const u of units) {
      const found = u.lessons.find((l) => l.id === selectedLessonId);
      if (found) return found;
    }
    return null;
  }, [units, selectedLessonId]);

  const tokens = useMemo(() => {
    if (!activeLesson) return [];
    return tokenizeLessonWithBoardIndex(activeLesson.contentText, boardIndex);
  }, [activeLesson, boardIndex]);

  const lessonBoardWords = useMemo(() => {
    const set = new Set<string>();
    for (const tk of tokens) {
      if (tk.type === "boardWord" && tk.normalized) set.add(tk.normalized);
    }
    return Array.from(set);
  }, [tokens]);

  async function inspectWord(word: string, matches: BoardWordMatch[] = []) {
    setDrawerWord(word);
    setDrawerMatches(matches);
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

  function handleAddSingleWord() {
    if (!drawerLookup) return;
    addCardsToStudio([drawerLookup]);
    setAddedToast(t("addedToFlashcards"));
  }

  async function handleAddAllLessonWords() {
    if (lessonBoardWords.length === 0) return;
    setAddingAll(true);
    try {
      const res = await fetch("/api/words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: lessonBoardWords }),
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
    return (
      <div className="container page-shell">
        <div className="paper-card" style={{ padding: 24 }}>Loading HSC Textbook...</div>
      </div>
    );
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
        <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem" }}>
          Click any <span className={styles.boardWord}>highlighted red exam word</span> to inspect its Bangla meaning and past HSC Board Questions, or click any word to add it to your flashcards.
        </p>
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
        <div className={styles.layout}>
          <aside className={`paper-card ${styles.sidebar}`}>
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
                    onClick={() => setSelectedLessonId(lesson.id)}
                  >
                    Lesson {lesson.lessonNumber}: {lesson.titleEn}
                  </button>
                ))}
              </div>
            ))}
          </aside>

          <article className={`paper-card ${styles.readerCard}`}>
            {activeLesson ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                  <div>
                    <span className="badge badge-green">Lesson {activeLesson.lessonNumber}</span>
                    <h2 style={{ fontSize: "1.4rem", marginTop: 6 }}>{activeLesson.titleEn}</h2>
                    {activeLesson.titleBn && (
                      <div className="bn-text" style={{ color: "var(--ink-muted)" }}>
                        {activeLesson.titleBn}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <Link
                      href={`/study?unitId=${encodeURIComponent(activeLesson.unitId)}&lessonId=${encodeURIComponent(activeLesson.id)}`}
                      className="btn btn-primary btn-sm"
                    >
                      {t("practiceLessonMcq")}
                    </Link>
                    {lessonBoardWords.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-accent btn-sm"
                        disabled={addingAll}
                        onClick={handleAddAllLessonWords}
                      >
                        {addingAll
                          ? "Adding..."
                          : `${t("addAllBoardWords")} (${lessonBoardWords.length})`}
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.passageBody}>
                  {tokens.map((tok, i) => {
                    if (tok.type === "boardWord") {
                      return (
                        <span
                          key={i}
                          className={styles.boardWord}
                          onClick={() => inspectWord(tok.normalized || tok.text, tok.matches || [])}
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
                          onClick={() => inspectWord(tok.normalized || tok.text, [])}
                        >
                          {tok.text}
                        </span>
                      );
                    }
                    return <React.Fragment key={i}>{tok.text}</React.Fragment>;
                  })}
                </div>
              </>
            ) : (
              <p style={{ color: "var(--ink-muted)" }}>Select a lesson from the sidebar.</p>
            )}
          </article>
        </div>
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
              <p style={{ color: "var(--ink-muted)" }}>Fetching Bangla meaning &amp; synonyms...</p>
            ) : drawerLookup ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {drawerLookup.phonetic && (
                  <div className="mono" style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                    {drawerLookup.phonetic}{" "}
                    {drawerLookup.partOfSpeech && `· ${drawerLookup.partOfSpeech}`}
                  </div>
                )}
                <div className="bn-text" style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--primary)" }}>
                  {drawerLookup.banglaMeaning || "—"}
                </div>
                {drawerLookup.englishMeaning && (
                  <p style={{ fontSize: "0.9rem" }}>{drawerLookup.englishMeaning}</p>
                )}
                {drawerLookup.synonyms.length > 0 && (
                  <p style={{ fontSize: "0.88rem" }}>
                    <strong>Synonyms:</strong> {drawerLookup.synonyms.join(", ")}
                  </p>
                )}
                {drawerLookup.antonyms.length > 0 && (
                  <p style={{ fontSize: "0.88rem" }}>
                    <strong style={{ color: "var(--accent)" }}>Antonyms:</strong>{" "}
                    {drawerLookup.antonyms.join(", ")}
                  </p>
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

            {drawerMatches.length > 0 && (
              <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
                <h4 style={{ fontSize: "0.95rem", color: "var(--danger)" }}>
                  Matching HSC Board Questions ({drawerMatches.length})
                </h4>
                {drawerMatches.map((m, idx) => (
                  <div key={idx} className={styles.bqCard}>
                    <div style={{ display: "flex", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <span className="badge badge-danger">{m.boardLabel}</span>
                      <span className="badge badge-accent">
                        ({m.letter}) Asked: {m.askType}
                      </span>
                      {m.answer && <span className="badge badge-green">Ans: {m.answer}</span>}
                    </div>
                    <p style={{ fontSize: "0.85rem", color: "var(--ink-muted)", lineHeight: 1.55 }}>
                      {m.passageText}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
