"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { ClientDeck } from "@/lib/types";
import { DecksGridSkeleton } from "@/components/Skeletons";

export default function DecksPage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    openAuthModal,
    setStudioDeckTitle,
    setStudioCards,
    triggerPdfDownload,
    pdfDownloading,
    t,
  } = useApp();

  const [decks, setDecks] = useState<ClientDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  async function loadDecks() {
    setLoading(true);
    try {
      const res = await fetch("/api/decks", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setDecks(data.decks || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      loadDecks();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user]);

  function openInStudio(deck: ClientDeck) {
    setStudioDeckTitle(deck.title);
    setStudioCards(deck.cards);
    router.push("/");
  }

  function orderDeck(deck: ClientDeck) {
    setStudioDeckTitle(deck.title);
    setStudioCards(deck.cards);
    router.push("/order");
  }

  function studyDeck(deck: ClientDeck) {
    setStudioDeckTitle(deck.title);
    setStudioCards(deck.cards);
    router.push("/study?mode=flashcards&source=studio");
  }

  async function saveRename(deckId: string) {
    if (!renameText.trim()) return;
    const res = await fetch(`/api/decks/${deckId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: renameText.trim() }),
    });
    if (res.ok) {
      setDecks((prev) =>
        prev.map((d) => (d.id === deckId ? { ...d, title: renameText.trim() } : d))
      );
      setRenamingId(null);
    }
  }

  async function deleteDeck(deckId: string) {
    const res = await fetch(`/api/decks/${deckId}`, { method: "DELETE" });
    if (res.ok) {
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="container page-shell" style={{ maxWidth: 560, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 32 }}>
          <h1 style={{ fontSize: "1.35rem", marginBottom: 10 }}>{t("myDecksTitle")}</h1>
          <p style={{ color: "var(--ink-muted)", marginBottom: 18 }}>
            Sign in to view, rename, download, and order your saved flashcard decks.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openAuthModal(null)}>
            {t("navSignIn")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22, flexWrap: "wrap", gap: 12 }}>
        <h1 style={{ fontSize: "1.6rem" }}>{t("myDecksTitle")}</h1>
        <button type="button" className="btn btn-primary" onClick={() => router.push("/")}>
          + {t("navStudio")}
        </button>
      </div>

      {loading ? (
        <DecksGridSkeleton />
      ) : decks.length === 0 ? (
        <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center" }}>
          <p style={{ color: "var(--ink-muted)", marginBottom: 14 }}>
            No saved decks yet. Build a deck in Flashcard Studio and click Save Deck.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => router.push("/")}>
            {t("navStudio")}
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
          {decks.map((deck) => (
            <div key={deck.id} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              {renamingId === deck.id ? (
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    className="input"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => saveRename(deck.id)}>
                    Save
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <h2 style={{ fontSize: "1.12rem", color: "var(--primary)" }}>{deck.title}</h2>
                  <span className="badge badge-green mono">
                    {deck.cards.length} {t("cardsCount")}
                  </span>
                </div>
              )}

              <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                {deck.cards
                  .slice(0, 6)
                  .map((c) => c.word)
                  .join(", ")}
                {deck.cards.length > 6 ? ` +${deck.cards.length - 6} more` : ""}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "auto" }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openInStudio(deck)}>
                  {t("openInStudio")}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => studyDeck(deck)}>
                  {t("studyDeck3d")}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pdfDownloading || deck.cards.length === 0}
                  onClick={() => triggerPdfDownload("FOLD", deck.cards, deck.title)}
                >
                  PDF (Fold)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pdfDownloading || deck.cards.length === 0}
                  onClick={() => triggerPdfDownload("DUPLEX", deck.cards, deck.title)}
                >
                  PDF (Duplex)
                </button>
                <button type="button" className="btn btn-accent btn-sm" onClick={() => orderDeck(deck)}>
                  {t("navOrder")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setRenamingId(deck.id);
                    setRenameText(deck.title);
                  }}
                >
                  Rename
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteDeck(deck.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
