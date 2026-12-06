"use client";

import React, { useEffect, useState } from "react";
import { BoardQuestionRecord } from "@/lib/bookLinkerPure";

interface AdminUnit {
  id: string;
  unitNumber: number;
  titleEn: string;
  titleBn: string;
  lessons: Array<{
    id: string;
    lessonNumber: string;
    titleEn: string;
    titleBn: string;
    contentText: string;
    boardWords: string[];
  }>;
}

export default function AdminBookManagerPage() {
  const [bookPublished, setBookPublished] = useState(false);
  const [units, setUnits] = useState<AdminUnit[]>([]);
  const [questions, setQuestions] = useState<BoardQuestionRecord[]>([]);
  const [msg, setMsg] = useState("");

  // Unit Form
  const [unitNumber, setUnitNumber] = useState(1);
  const [unitTitleEn, setUnitTitleEn] = useState("");
  const [unitTitleBn, setUnitTitleBn] = useState("");

  // Lesson Form
  const [lessonUnitId, setLessonUnitId] = useState("");
  const [lessonNumber, setLessonNumber] = useState("1");
  const [lessonTitleEn, setLessonTitleEn] = useState("");
  const [lessonTitleBn, setLessonTitleBn] = useState("");
  const [lessonText, setLessonText] = useState("");

  // Board Question Form
  const [bqBoardCode, setBqBoardCode] = useState("DB");
  const [bqYear, setBqYear] = useState(2025);
  const [bqPassage, setBqPassage] = useState("");
  const [bqItemsText, setBqItemsText] = useState("resilient:SYNONYM:strong\nbanish:ANTONYM:welcome");

  async function loadAll() {
    const res = await fetch("/api/admin/book", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setBookPublished(Boolean(data.bookPublished));
      setUnits(data.units || []);
      setQuestions(data.boardQuestions || []);
      if (!lessonUnitId && data.units?.[0]?.id) {
        setLessonUnitId(data.units[0].id);
      }
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function togglePublish(nextVal: boolean) {
    const res = await fetch("/api/admin/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "togglePublish", bookPublished: nextVal }),
    });
    if (res.ok) {
      setBookPublished(nextVal);
      setMsg(nextVal ? "HSC Book is now visible to students." : "HSC Book is now hidden from students.");
    }
  }

  async function saveUnit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsertUnit",
        unitNumber: Number(unitNumber),
        titleEn: unitTitleEn,
        titleBn: unitTitleBn,
      }),
    });
    if (res.ok) {
      setUnitTitleEn("");
      setUnitTitleBn("");
      setMsg("Unit saved.");
      loadAll();
    }
  }

  async function saveLesson(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsertLesson",
        unitId: lessonUnitId,
        lessonNumber,
        titleEn: lessonTitleEn,
        titleBn: lessonTitleBn,
        contentText: lessonText,
      }),
    });
    if (res.ok) {
      setLessonTitleEn("");
      setLessonTitleBn("");
      setLessonText("");
      setMsg("Lesson saved and board-word links indexed.");
      loadAll();
    }
  }

  async function saveBoardQuestion(e: React.FormEvent) {
    e.preventDefault();
    const items = bqItemsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [word, askType, answer] = line.split(":").map((s) => s.trim());
        return {
          letter: String.fromCharCode(97 + idx),
          word: word || "",
          askType: (askType || "SYNONYM").toUpperCase() === "ANTONYM" ? "ANTONYM" : "SYNONYM",
          answer: answer || "",
        };
      })
      .filter((it) => it.word);

    const res = await fetch("/api/admin/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsertBoardQuestion",
        boardCode: bqBoardCode,
        year: Number(bqYear),
        passageText: bqPassage,
        items,
      }),
    });
    if (res.ok) {
      setBqPassage("");
      setMsg("Board Question saved and all lessons automatically re-indexed.");
      loadAll();
    }
  }

  async function deleteItem(type: "unit" | "lesson" | "question", id: string) {
    await fetch(`/api/admin/book?type=${type}&id=${id}`, { method: "DELETE" });
    loadAll();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="paper-card" style={{ padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: "1.45rem" }}>HSC Book &amp; Board Question Manager</h1>
          <p style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
            Import units, lessons, and HSC 2nd Paper Synonym/Antonym Board Questions. Red-word links update automatically.
          </p>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={bookPublished}
            onChange={(e) => togglePublish(e.target.checked)}
          />
          Show HSC Book to Students
        </label>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}

      {/* Add Unit */}
      <form onSubmit={saveUnit} className="paper-card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: "1.08rem", color: "var(--primary)", marginBottom: 12 }}>Add / Update Book Unit</h2>
        <div style={{ display: "grid", gridTemplateColumns: "110px 1fr 1fr auto", gap: 10 }}>
          <input
            className="input mono"
            type="number"
            value={unitNumber}
            onChange={(e) => setUnitNumber(Number(e.target.value))}
            placeholder="Unit #"
            required
          />
          <input
            className="input"
            value={unitTitleEn}
            onChange={(e) => setUnitTitleEn(e.target.value)}
            placeholder="Unit English Title"
            required
          />
          <input
            className="input bn-text"
            value={unitTitleBn}
            onChange={(e) => setUnitTitleBn(e.target.value)}
            placeholder="বাংলা শিরোনাম (ঐচ্ছিক)"
          />
          <button type="submit" className="btn btn-primary">Save Unit</button>
        </div>
      </form>

      {/* Add Lesson */}
      <form onSubmit={saveLesson} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ fontSize: "1.08rem", color: "var(--primary)" }}>Add Textbook Lesson</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px 1fr 1fr", gap: 10 }}>
          <select
            className="select"
            value={lessonUnitId}
            onChange={(e) => setLessonUnitId(e.target.value)}
            required
          >
            <option value="">Select Unit...</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>Unit {u.unitNumber}: {u.titleEn}</option>
            ))}
          </select>
          <input
            className="input"
            value={lessonNumber}
            onChange={(e) => setLessonNumber(e.target.value)}
            placeholder="Lesson #"
            required
          />
          <input
            className="input"
            value={lessonTitleEn}
            onChange={(e) => setLessonTitleEn(e.target.value)}
            placeholder="Lesson Title (EN)"
            required
          />
          <input
            className="input bn-text"
            value={lessonTitleBn}
            onChange={(e) => setLessonTitleBn(e.target.value)}
            placeholder="বাংলা শিরোনাম"
          />
        </div>
        <textarea
          className="textarea"
          style={{ minHeight: 130 }}
          value={lessonText}
          onChange={(e) => setLessonText(e.target.value)}
          placeholder="Paste lesson passage text here..."
          required
        />
        <div>
          <button type="submit" className="btn btn-primary" disabled={!lessonUnitId}>
            Save Lesson &amp; Index Board Words
          </button>
        </div>
      </form>

      {/* Add Board Question */}
      <form onSubmit={saveBoardQuestion} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ fontSize: "1.08rem", color: "var(--primary)" }}>Add HSC 2nd Paper Board Question</h2>
        <div style={{ display: "grid", gridTemplateColumns: "160px 120px", gap: 10 }}>
          <input
            className="input"
            value={bqBoardCode}
            onChange={(e) => setBqBoardCode(e.target.value)}
            placeholder="Board (DB, JB, CB...)"
            required
          />
          <input
            className="input mono"
            type="number"
            value={bqYear}
            onChange={(e) => setBqYear(Number(e.target.value))}
            required
          />
        </div>
        <textarea
          className="textarea"
          value={bqPassage}
          onChange={(e) => setBqPassage(e.target.value)}
          placeholder="Full board exam passage..."
          required
        />
        <div className="field-group">
          <label className="field-label">Word Items (one per line: word:SYNONYM|ANTONYM:optionalAnswer)</label>
          <textarea
            className="textarea mono"
            value={bqItemsText}
            onChange={(e) => setBqItemsText(e.target.value)}
            required
          />
        </div>
        <div>
          <button type="submit" className="btn btn-accent">Save Board Question &amp; Re-Index</button>
        </div>
      </form>

      {/* Existing Units & Questions Summary */}
      <div className="paper-card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: "1.05rem", marginBottom: 10 }}>
          Imported Content ({units.length} Units · {questions.length} Board Questions)
        </h2>
        {units.map((u) => (
          <div key={u.id} style={{ padding: "8px 0", borderBottom: "1px dashed var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Unit {u.unitNumber}: {u.titleEn}</strong>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteItem("unit", u.id)}>
                Delete Unit
              </button>
            </div>
            {u.lessons.map((l) => (
              <div key={l.id} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0 4px 16px", fontSize: "0.86rem" }}>
                <span>Lesson {l.lessonNumber}: {l.titleEn} ({l.boardWords.length} board words)</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => deleteItem("lesson", l.id)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        ))}
        {questions.length > 0 && (
          <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {questions.map((q) => (
              <span key={q.id} className="badge badge-danger" style={{ gap: 8 }}>
                {q.boardLabel} ({q.items.length} words)
                <button
                  type="button"
                  style={{ border: "none", background: "transparent", cursor: "pointer", color: "inherit" }}
                  onClick={() => deleteItem("question", q.id)}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
