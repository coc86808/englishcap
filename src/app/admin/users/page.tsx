"use client";

import React, { useEffect, useState } from "react";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  deckCount: number;
  orderCount: number;
  createdAt: string;
}

interface WordCacheRow {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  englishMeaning: string;
  banglaMeaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  isAdminOverride: boolean;
}

export default function AdminUsersAndCachePage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [words, setWords] = useState<WordCacheRow[]>([]);
  const [wordQuery, setWordQuery] = useState("");
  const [editWord, setEditWord] = useState({
    word: "",
    phonetic: "",
    partOfSpeech: "",
    banglaMeaning: "",
    englishMeaning: "",
    synonyms: "",
    antonyms: "",
    exampleSentence: "",
  });
  const [msg, setMsg] = useState("");

  async function loadUsers() {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }

  async function loadCache(q = "") {
    const res = await fetch(`/api/admin/word-cache?q=${encodeURIComponent(q)}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setWords(data.words || []);
    }
  }

  useEffect(() => {
    loadUsers();
    loadCache();
  }, []);

  async function saveWordOverride(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/word-cache", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editWord),
    });
    if (res.ok) {
      setMsg(`Permanent override saved for "${editWord.word}".`);
      loadCache(wordQuery);
    }
  }

  function pickForEdit(w: WordCacheRow) {
    setEditWord({
      word: w.word,
      phonetic: w.phonetic,
      partOfSpeech: w.partOfSpeech,
      banglaMeaning: w.banglaMeaning,
      englishMeaning: w.englishMeaning,
      synonyms: w.synonyms.join(", "),
      antonyms: w.antonyms.join(", "),
      exampleSentence: w.exampleSentence,
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ fontSize: "1.55rem", marginBottom: 14 }}>Registered Students ({users.length})</h1>
        <div className="paper-card table-wrap">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Decks</th>
                <th>Orders</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td>{u.email}</td>
                  <td className="mono">{u.phone}</td>
                  <td><span className={`badge ${u.role === "ADMIN" ? "badge-accent" : "badge-green"}`}>{u.role}</span></td>
                  <td className="mono">{u.deckCount}</td>
                  <td className="mono">{u.orderCount}</td>
                  <td className="mono">{u.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* WordCache Manager */}
      <div className="paper-card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: "1.25rem", color: "var(--primary)", marginBottom: 12 }}>
          Global WordCache &amp; Bangla Override Manager
        </h2>
        {msg && <div className="alert alert-success" style={{ marginBottom: 12 }}>{msg}</div>}

        <form onSubmit={saveWordOverride} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
          <input
            className="input"
            placeholder="English Word (e.g., resilient)"
            value={editWord.word}
            onChange={(e) => setEditWord({ ...editWord, word: e.target.value })}
            required
          />
          <input
            className="input bn-text"
            placeholder="বাংলা অর্থ (Bangla Meaning)"
            value={editWord.banglaMeaning}
            onChange={(e) => setEditWord({ ...editWord, banglaMeaning: e.target.value })}
            required
          />
          <input
            className="input mono"
            placeholder="IPA Phonetic"
            value={editWord.phonetic}
            onChange={(e) => setEditWord({ ...editWord, phonetic: e.target.value })}
          />
          <input
            className="input"
            placeholder="Part of Speech"
            value={editWord.partOfSpeech}
            onChange={(e) => setEditWord({ ...editWord, partOfSpeech: e.target.value })}
          />
          <input
            className="input"
            placeholder="Synonyms (comma separated)"
            value={editWord.synonyms}
            onChange={(e) => setEditWord({ ...editWord, synonyms: e.target.value })}
          />
          <input
            className="input"
            placeholder="Antonyms (comma separated)"
            value={editWord.antonyms}
            onChange={(e) => setEditWord({ ...editWord, antonyms: e.target.value })}
          />
          <input
            className="input"
            style={{ gridColumn: "1 / -1" }}
            placeholder="Example Sentence"
            value={editWord.exampleSentence}
            onChange={(e) => setEditWord({ ...editWord, exampleSentence: e.target.value })}
          />
          <div style={{ gridColumn: "1 / -1" }}>
            <button type="submit" className="btn btn-primary">Save Permanent Word Override</button>
          </div>
        </form>

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            value={wordQuery}
            onChange={(e) => {
              setWordQuery(e.target.value);
              loadCache(e.target.value);
            }}
            placeholder="Search cached words..."
          />
        </div>

        <div className="table-wrap">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Word</th>
                <th>Bangla Meaning</th>
                <th>Synonyms</th>
                <th>Source</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {words.map((w) => (
                <tr key={w.id}>
                  <td style={{ fontWeight: 700 }}>{w.word}</td>
                  <td className="bn-text">{w.banglaMeaning || "—"}</td>
                  <td style={{ fontSize: "0.84rem" }}>{w.synonyms.join(", ")}</td>
                  <td>
                    <span className={`badge ${w.isAdminOverride ? "badge-accent" : ""}`}>
                      {w.isAdminOverride ? "Admin Override" : "Auto Cache"}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => pickForEdit(w)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
