"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { A4Preview } from "@/components/A4Preview";
import { ReadyPacksSection } from "@/components/ReadyPacksSection";
import {
  ExamBadgeChips,
  ExamQuestionModal,
  WordExamBundle,
} from "@/components/ExamQuestionModal";
import { normalizeBookWord } from "@/lib/bookLinkerPure";
import { ClientFlashcard } from "@/lib/types";
import { PrintLayout } from "@/lib/pdfLayout";
import { calculateOrderPrice, DEFAULT_PRICING_CONFIG, toPricingConfig } from "@/lib/pricing";

import styles from "./page.module.css";

export default function StudioHomePage() {
  const router = useRouter();
  const {
    lang,
    t,
    user,
    settings,
    studioDeckTitle,
    setStudioDeckTitle,
    studioCards,
    setStudioCards,
    addCardsToStudio,
    openAuthModal,
    triggerPdfDownload,
    pdfDownloading,
  } = useApp();

  const [inputMode, setInputMode] = useState<"single" | "bulk">("single");
  const [singleWord, setSingleWord] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [loadingWords, setLoadingWords] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [layout, setLayout] = useState<PrintLayout>("FOLD");
  const [savingDeck, setSavingDeck] = useState(false);
  const [examBadgesByWord, setExamBadgesByWord] = useState<Record<string, WordExamBundle>>({});
  const fetchedBadgeWordsRef = useRef<Set<string>>(new Set());
  const [modalExamWord, setModalExamWord] = useState<{
    word: string;
    bundle: WordExamBundle;
    card: ClientFlashcard;
  } | null>(null);

  useEffect(() => {
    const missing = Array.from(
      new Set(
        studioCards
          .map((c) => normalizeBookWord(c.word))
          .filter((w) => w.length >= 2 && !fetchedBadgeWordsRef.current.has(w))
      )
    );
    if (missing.length === 0) return;
    missing.forEach((w) => fetchedBadgeWordsRef.current.add(w));
    fetch("/api/words/exam-badges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ words: missing }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.badgesByWord) {
          setExamBadgesByWord((prev) => ({ ...prev, ...data.badgesByWord }));
        }
      })
      .catch(() => {});
  }, [studioCards]);

  const pricingConfig = useMemo(
    () => (settings ? toPricingConfig(settings) : DEFAULT_PRICING_CONFIG),
    [settings]
  );

  const livePrice = useMemo(
    () => calculateOrderPrice(studioCards.length, "INSIDE_DHAKA", pricingConfig),
    [studioCards.length, pricingConfig]
  );

  async function handleSingleLookup(e: React.FormEvent) {
    e.preventDefault();
    const w = singleWord.trim();
    if (!w) return;
    setLoadingWords(true);
    setProgressPct(35);
    setStatusMsg("");
    try {
      const res = await fetch(`/api/words/lookup?word=${encodeURIComponent(w)}`);
      const data = await res.json();
      setProgressPct(100);
      if (res.ok && data.word) {
        addCardsToStudio([data.word]);
        setSingleWord("");
      } else {
        setStatusMsg(data.error || "Could not look up word.");
      }
    } catch {
      setStatusMsg("Network error while fetching word.");
    } finally {
      setLoadingWords(false);
      setTimeout(() => setProgressPct(0), 400);
    }
  }

  async function handleBulkLookup(e: React.FormEvent) {
    e.preventDefault();
    const rawList = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 60);
    if (rawList.length === 0) return;

    setLoadingWords(true);
    setProgressPct(20);
    setStatusMsg("");

    try {
      const res = await fetch("/api/words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: rawList }),
      });
      setProgressPct(85);
      const data = await res.json();
      if (res.ok && Array.isArray(data.words)) {
        addCardsToStudio(data.words);
        setBulkText("");
        setProgressPct(100);
      } else {
        setStatusMsg(data.error || "Could not process word list.");
      }
    } catch {
      setStatusMsg("Network error while enriching bulk words.");
    } finally {
      setLoadingWords(false);
      setTimeout(() => setProgressPct(0), 500);
    }
  }

  function playPronunciation(card: ClientFlashcard) {
    if (card.audioUrl) {
      const audio = new Audio(card.audioUrl);
      audio.play().catch(() => speakFallback(card.word));
    } else {
      speakFallback(card.word);
    }
  }

  function speakFallback(word: string) {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = "en-US";
      window.speechSynthesis.speak(utter);
    }
  }

  function updateCardField(id: string, patch: Partial<ClientFlashcard>) {
    setStudioCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function moveCard(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= studioCards.length) return;
    setStudioCards((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  function deleteCard(id: string) {
    setStudioCards((prev) => prev.filter((c) => c.id !== id));
    if (editingId === id) setEditingId(null);
  }

  async function handleSaveDeck() {
    if (!user) {
      openAuthModal(null);
      return;
    }
    if (studioCards.length === 0) return;
    setSavingDeck(true);
    try {
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: studioDeckTitle || "HSC Vocabulary Deck",
          cards: studioCards,
        }),
      });
      if (res.ok) {
        setStatusMsg(lang === "bn" ? "ডেক সংরক্ষিত হয়েছে!" : "Deck saved to My Decks!");
      }
    } finally {
      setSavingDeck(false);
    }
  }

  function handleOrderClick() {
    if (!user) {
      openAuthModal({ type: "order" });
      return;
    }
    router.push("/order");
  }

  return (
    <div className="container page-shell">
      <section className={styles.hero}>
        <span className="badge badge-green">{t("heroBadge")}</span>
        <h1 className={styles.heroTitle}>{t("heroTitle")}</h1>
        <p className={styles.heroSub}>{t("heroSubtitle")}</p>
        <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/packs" className="btn btn-secondary btn-sm">
            {t("browsePacksCta")}
          </Link>
        </div>
      </section>

      <div className={styles.studioGrid}>
        {/* Left column: Input + Editable Deck */}
        <div>
          <div className={`paper-card ${styles.inputCard}`}>
            <div className={styles.modeRow}>
              <button
                type="button"
                className={`btn btn-sm ${inputMode === "single" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setInputMode("single")}
              >
                {t("singleWordTab")}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${inputMode === "bulk" ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setInputMode("bulk")}
              >
                {t("bulkListTab")}
              </button>
            </div>

            {inputMode === "single" ? (
              <form className={styles.singleRow} onSubmit={handleSingleLookup}>
                <input
                  className="input"
                  value={singleWord}
                  onChange={(e) => setSingleWord(e.target.value)}
                  placeholder={t("singleWordPlaceholder")}
                  disabled={loadingWords}
                />
                <button type="submit" className="btn btn-primary" disabled={loadingWords || !singleWord.trim()}>
                  {loadingWords ? t("enriching") : t("addWordBtn")}
                </button>
              </form>
            ) : (
              <form onSubmit={handleBulkLookup} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <textarea
                  className="textarea"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={t("bulkPlaceholder")}
                  disabled={loadingWords}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                    {bulkText.split(/[\n,;]+/).filter((s) => s.trim()).length} / 60 words
                  </span>
                  <button type="submit" className="btn btn-primary" disabled={loadingWords || !bulkText.trim()}>
                    {loadingWords ? t("enriching") : t("enrichBulkBtn")}
                  </button>
                </div>
              </form>
            )}

            {progressPct > 0 && (
              <div className={styles.progressWrap}>
                <span style={{ fontSize: "0.8rem", color: "var(--primary)", fontWeight: 600 }}>
                  {t("enriching")}
                </span>
                <div className={styles.progressBar}>
                  <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            {statusMsg && (
              <div className="alert alert-success" style={{ marginTop: 12 }}>
                {statusMsg}
              </div>
            )}
          </div>

          <div className={styles.deckBar}>
            <input
              className={`input ${styles.titleInput}`}
              value={studioDeckTitle}
              onChange={(e) => setStudioDeckTitle(e.target.value)}
              placeholder={t("deckTitlePlaceholder")}
            />
            <span className="badge badge-green mono">
              {studioCards.length} {t("cardsCount")}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveDeck}
              disabled={savingDeck || studioCards.length === 0}
            >
              {savingDeck ? "..." : t("saveDeckBtn")}
            </button>
            {studioCards.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setStudioCards([])}
              >
                {t("clearDeckBtn")}
              </button>
            )}
          </div>

          {studioCards.length === 0 ? (
            <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center" }}>
              <h3 style={{ fontSize: "1.1rem", marginBottom: 8 }}>{t("emptyDeckTitle")}</h3>
              <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem" }}>{t("emptyDeckDesc")}</p>
            </div>
          ) : (
            <div className={styles.cardList}>
              {studioCards.map((card, idx) => {
                const isEditing = editingId === card.id;
                return (
                  <article key={card.id} className={`paper-card ${styles.flashcardItem}`}>
                    <div className={styles.cardHeader}>
                      <div className={styles.wordRow}>
                        <span className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-subtle)" }}>
                          #{idx + 1}
                        </span>
                        <span className={styles.wordHeading}>{card.word}</span>
                        {card.phonetic && (
                          <span className="mono" style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                            {card.phonetic}
                          </span>
                        )}
                        {card.partOfSpeech && (
                          <span className="badge badge-green">{card.partOfSpeech}</span>
                        )}
                        <ExamBadgeChips
                          word={card.word}
                          bundle={examBadgesByWord[normalizeBookWord(card.word)]}
                          onOpen={(w, b) => setModalExamWord({ word: w, bundle: b, card })}
                        />
                      </div>
                      <div className={styles.cardTools}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => playPronunciation(card)}
                          title={t("pronounce")}
                        >
                          🔊
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => moveCard(idx, -1)}
                          disabled={idx === 0}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => moveCard(idx, 1)}
                          disabled={idx === studioCards.length - 1}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingId(isEditing ? null : card.id)}
                        >
                          {isEditing ? t("doneEdit") : t("editCard")}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteCard(card.id)}
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {!isEditing ? (
                      <div>
                        <div className={styles.bnBig}>{card.banglaMeaning || "—"}</div>
                        {card.englishMeaning && (
                          <div className={styles.metaLine}>{card.englishMeaning}</div>
                        )}
                        {card.synonyms.length > 0 && (
                          <div className={styles.metaLine}>
                            <strong style={{ color: "var(--primary)" }}>{t("synonymsLabel")}:</strong>{" "}
                            {card.synonyms.join(", ")}
                          </div>
                        )}
                        {card.antonyms.length > 0 && (
                          <div className={styles.metaLine}>
                            <strong style={{ color: "var(--accent)" }}>{t("antonymsLabel")}:</strong>{" "}
                            {card.antonyms.join(", ")}
                          </div>
                        )}
                        {card.exampleSentence && (
                          <div className={styles.metaLine} style={{ fontStyle: "italic" }}>
                            “{card.exampleSentence}”
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={styles.editGrid}>
                        <div className="field-group">
                          <label className="field-label">Word</label>
                          <input
                            className="input"
                            value={card.word}
                            onChange={(e) => updateCardField(card.id, { word: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">{t("banglaLabel")}</label>
                          <input
                            className="input bn-text"
                            value={card.banglaMeaning}
                            onChange={(e) => updateCardField(card.id, { banglaMeaning: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">{t("phoneticLabel")}</label>
                          <input
                            className="input mono"
                            value={card.phonetic}
                            onChange={(e) => updateCardField(card.id, { phonetic: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">{t("posLabel")}</label>
                          <input
                            className="input"
                            value={card.partOfSpeech}
                            onChange={(e) => updateCardField(card.id, { partOfSpeech: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">{t("synonymsLabel")}</label>
                          <input
                            className="input"
                            value={card.synonyms.join(", ")}
                            onChange={(e) =>
                              updateCardField(card.id, {
                                synonyms: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">{t("antonymsLabel")}</label>
                          <input
                            className="input"
                            value={card.antonyms.join(", ")}
                            onChange={(e) =>
                              updateCardField(card.id, {
                                antonyms: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                          />
                        </div>
                        <div className={`field-group ${styles.editFull}`}>
                          <label className="field-label">{t("englishLabel")}</label>
                          <input
                            className="input"
                            value={card.englishMeaning}
                            onChange={(e) => updateCardField(card.id, { englishMeaning: e.target.value })}
                          />
                        </div>
                        <div className={`field-group ${styles.editFull}`}>
                          <label className="field-label">{t("exampleLabel")}</label>
                          <input
                            className="input"
                            value={card.exampleSentence}
                            onChange={(e) => updateCardField(card.id, { exampleSentence: e.target.value })}
                          />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right column: Live A4 Preview */}
        <aside className={styles.previewSticky}>
          <div className="paper-card" style={{ padding: 18 }}>
            <h2 style={{ fontSize: "1.08rem", marginBottom: 12, color: "var(--primary)" }}>
              {t("previewTitle")}
            </h2>
            <A4Preview cards={studioCards} layout={layout} onLayoutChange={setLayout} />
          </div>
        </aside>
      </div>

      {/* Sticky Action Bar */}
      <div className={styles.stickyActionBar}>
        <div>
          <strong style={{ fontSize: "0.96rem" }}>
            {studioDeckTitle || t("deckTitlePlaceholder")}
          </strong>
          <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
            {studioCards.length} {t("cardsCount")} ·{" "}
            {livePrice.valid
              ? `${t("estimatedFrom")} ৳${livePrice.cardsSubtotalBdt} + ৳${pricingConfig.deliveryInsideDhakaBdt} (${t("insideDhaka")})`
              : t("minOrderWarning", { min: pricingConfig.minOrderCards })}
          </div>
        </div>
        <div className={styles.stickyBtns}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={studioCards.length === 0 || pdfDownloading}
            onClick={() => triggerPdfDownload(layout)}
          >
            {pdfDownloading ? "Generating PDF..." : t("downloadPdfBtn")}
          </button>
          <button
            type="button"
            className="btn btn-accent"
            disabled={studioCards.length === 0}
            onClick={handleOrderClick}
          >
            {t("orderPrintedBtn")}
            {livePrice.valid ? ` (৳${livePrice.cardsSubtotalBdt}+)` : ""}
          </button>
        </div>
      </div>

      {/* 1-Click Ready-Made HSC Packs */}
      <section className={styles.sectionBlock}>
        <ReadyPacksSection mode="featured" />
      </section>

      {/* How It Works */}
      <section className={styles.sectionBlock}>
        <h2 className={styles.sectionTitle}>{t("howItWorksTitle")}</h2>
        <div className={styles.stepsGrid}>
          <div className={`paper-card ${styles.stepCard}`}>
            <h3>{t("step1Title")}</h3>
            <p>{t("step1Desc")}</p>
          </div>
          <div className={`paper-card ${styles.stepCard}`}>
            <h3>{t("step2Title")}</h3>
            <p>{t("step2Desc")}</p>
          </div>
          <div className={`paper-card ${styles.stepCard}`}>
            <h3>{t("step3Title")}</h3>
            <p>{t("step3Desc")}</p>
          </div>
        </div>
      </section>

      {/* Live Transparent BDT Pricing Table */}
      <section className={styles.sectionBlock}>
        <h2 className={styles.sectionTitle}>{t("pricingTitle")}</h2>
        <p style={{ color: "var(--ink-muted)", marginBottom: 16 }}>{t("pricingSubtitle")}</p>
        <div className="paper-card table-wrap">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>{t("colPack")}</th>
                <th>{t("colCards")}</th>
                <th>{t("colPrice")}</th>
              </tr>
            </thead>
            <tbody>
              {pricingConfig.tiers.map((tier, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>{lang === "bn" ? tier.labelBn : tier.labelEn}</td>
                  <td className="mono">≤ {tier.maxCards}</td>
                  <td className="mono" style={{ fontWeight: 700, color: "var(--primary)" }}>
                    ৳{tier.priceBdt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: "0.85rem", color: "var(--ink-muted)", marginTop: 10 }}>
          {t("extraCardNote", {
            rate: pricingConfig.extraPerCardBdt,
            min: pricingConfig.minOrderCards,
          })}
        </p>
        <div className={styles.deliveryRow}>
          <div className={styles.deliveryPill}>
            <span>{t("deliveryInsideDhaka")}</span>
            <span className="mono" style={{ color: "var(--primary)" }}>
              ৳{pricingConfig.deliveryInsideDhakaBdt}
            </span>
          </div>
          <div className={styles.deliveryPill}>
            <span>{t("deliveryOutsideDhaka")}</span>
            <span className="mono" style={{ color: "var(--primary)" }}>
              ৳{pricingConfig.deliveryOutsideDhakaBdt}
            </span>
          </div>
        </div>
      </section>

      <ExamQuestionModal
        word={modalExamWord?.word || null}
        bundle={modalExamWord?.bundle || null}
        banglaMeaning={modalExamWord?.card.banglaMeaning}
        synonyms={modalExamWord?.card.synonyms}
        antonyms={modalExamWord?.card.antonyms}
        onClose={() => setModalExamWord(null)}
      />
    </div>
  );
}
