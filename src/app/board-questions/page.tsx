"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { BoardQuestionRecord } from "@/lib/bookLinkerPure";

export default function BoardQuestionsPage() {
  const { t, addCardsToStudio } = useApp();
  const [loading, setLoading] = useState(true);
  const [bookPublished, setBookPublished] = useState(false);
  const [questions, setQuestions] = useState<BoardQuestionRecord[]>([]);
  const [boardFilter, setBoardFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetch("/api/book", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setBookPublished(Boolean(data.bookPublished));
        setQuestions(data.boardQuestions || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const boards = useMemo(() => {
    const s = new Set(questions.map((q) => q.boardCode));
    return ["ALL", ...Array.from(s)];
  }, [questions]);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (boardFilter !== "ALL" && q.boardCode !== boardFilter) return false;
      if (search.trim()) {
        const lq = search.toLowerCase();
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
  }, [questions, boardFilter, search]);

  async function addQuestionWords(q: BoardQuestionRecord) {
    setAddingId(q.id);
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
      setAddingId(null);
    }
  }

  if (loading) {
    return (
      <div className="container page-shell">
        <div className="paper-card" style={{ padding: 24 }}>Loading Board Questions...</div>
      </div>
    );
  }

  if (!bookPublished && questions.length === 0) {
    return (
      <div className="container page-shell" style={{ maxWidth: 640, textAlign: "center" }}>
        <div className="paper-card-dashed" style={{ padding: 36 }}>
          <h1 style={{ fontSize: "1.4rem", marginBottom: 10 }}>{t("boardQTitle")}</h1>
          <p style={{ color: "var(--ink-muted)" }}>{t("bookNotPublished")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <h1 style={{ fontSize: "1.65rem", marginBottom: 14 }}>{t("boardQTitle")}</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
        <input
          className="input"
          style={{ maxWidth: 320 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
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

      {toast && <div className="alert alert-success" style={{ marginBottom: 16 }}>{toast}</div>}

      {filtered.length === 0 ? (
        <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
          No board questions match your filter.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {filtered.map((q) => (
            <div key={q.id} className="paper-card" style={{ padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="badge badge-danger">{q.boardLabel}</span>
                  <span className="badge">{q.items.length} words</span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={addingId === q.id}
                  onClick={() => addQuestionWords(q)}
                >
                  {addingId === q.id ? "Adding..." : `+ Add All ${q.items.length} Words to Flashcards`}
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
    </div>
  );
}
