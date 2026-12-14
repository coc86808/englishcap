"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { A4Preview } from "@/components/A4Preview";
import { ScrollReveal } from "@/components/HomeMotion";
import { LoadMoreFooter } from "@/components/ProgressiveLoad";
import { CardBatchSkeleton } from "@/components/Skeletons";
import {
  ExamBadgeChips,
  ExamQuestionModal,
  WordExamBundle,
} from "@/components/ExamQuestionModal";
import { computeNextBatchCount } from "@/lib/progressiveLoad";
import { normalizeBookWord } from "@/lib/bookLinkerPure";
import { ClientFlashcard } from "@/lib/types";
import { PrintLayout } from "@/lib/pdfLayout";
import {
  calculateOrderPrice,
  DEFAULT_PRICING_CONFIG,
  toPricingConfig,
} from "@/lib/pricing";
import styles from "@/app/page.module.css";

const STUDIO_INITIAL_CARDS = 8;
const STUDIO_BATCH_SIZE = 10;

export const QUICK_EXAM_WORDS = [
  "proper",
  "lasting",
  "decorous",
  "resilient",
  "acquaintance",
];

interface FlashcardStudioWorkbenchProps {
  singleInputRef?: React.RefObject<HTMLInputElement>;
  externalStatusMsg?: string;
  onDeckSaved?: () => void;
  sectionClassName?: string;
  sectionId?: string;
}

export function FlashcardStudioWorkbench({
  singleInputRef,
  externalStatusMsg,
  onDeckSaved,
  sectionClassName,
  sectionId = "studio-workbench",
}: FlashcardStudioWorkbenchProps) {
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
  const [examBadgesByWord, setExamBadgesByWord] = useState<
    Record<string, WordExamBundle>
  >({});
  const fetchedBadgeWordsRef = useRef<Set<string>>(new Set());
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = singleInputRef || localInputRef;
  const [modalExamWord, setModalExamWord] = useState<{
    word: string;
    bundle: WordExamBundle;
    card: ClientFlashcard;
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState(STUDIO_INITIAL_CARDS);
  const [loadingMoreCards, setLoadingMoreCards] = useState(false);
  const prevCardsLengthRef = useRef(studioCards.length);

  useEffect(() => {
    if (externalStatusMsg) {
      setStatusMsg(externalStatusMsg);
    }
  }, [externalStatusMsg]);

  useEffect(() => {
    const prevLen = prevCardsLengthRef.current;
    const nextLen = studioCards.length;
    prevCardsLengthRef.current = nextLen;

    if (nextLen === 0) {
      setVisibleCount(STUDIO_INITIAL_CARDS);
      return;
    }

    const delta = nextLen - prevLen;
    if (delta > 0 && delta <= 5 && prevLen > 0) {
      // Single lookup or quick sample additions remain immediately visible
      setVisibleCount((v) => Math.max(v, Math.min(nextLen, prevLen + delta)));
    } else if (delta > 5) {
      // Newly loaded large pack or bulk deck starts with fast initial batch
      setVisibleCount(STUDIO_INITIAL_CARDS);
    }
  }, [studioCards.length]);

  const visibleCards = useMemo(
    () => studioCards.slice(0, visibleCount),
    [studioCards, visibleCount]
  );

  useEffect(() => {
    const missing = Array.from(
      new Set(
        visibleCards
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
  }, [visibleCards]);

  const pricingConfig = useMemo(
    () => (settings ? toPricingConfig(settings) : DEFAULT_PRICING_CONFIG),
    [settings]
  );

  const livePrice = useMemo(
    () => calculateOrderPrice(studioCards.length, "INSIDE_DHAKA", pricingConfig),
    [studioCards.length, pricingConfig]
  );

  async function lookupSingleWord(rawWord: string) {
    const w = rawWord.trim();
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

  async function handleSingleLookup(e: React.FormEvent) {
    e.preventDefault();
    await lookupSingleWord(singleWord);
  }

  async function enrichBatchWords(rawList: string[], clearBulk: boolean) {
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
        if (clearBulk) setBulkText("");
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

  async function handleBulkLookup(e: React.FormEvent) {
    e.preventDefault();
    const rawList = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 60);
    await enrichBatchWords(rawList, true);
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
    setStudioCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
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
        setStatusMsg(
          lang === "bn" ? "ডেক সংরক্ষিত হয়েছে!" : "Deck saved to My Decks!"
        );
        onDeckSaved?.();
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
    <>
      <section
        id={sectionId || undefined}
        className={sectionClassName || styles.studioSection}
      >
        <ScrollReveal distance="sm">
          <div className={styles.sectionHeaderRow}>
            <div>
              <h2 className={styles.sectionTitle}>{t("homeStudioHeading")}</h2>
              <p className={styles.sectionLead}>{t("homeStudioSub")}</p>
            </div>
            <span key={studioCards.length} className={styles.studioCountChip}>
              {studioCards.length} {t("cardsCount")}
            </span>
          </div>
        </ScrollReveal>

        <div className={styles.studioGrid}>
          {/* Left column: Input + Editable Deck */}
          <div>
            <ScrollReveal distance="sm" delayMs={40}>
              <div className={`paper-card ${styles.inputCard}`}>
                <div className={styles.segmentedTrack}>
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      inputMode === "single" ? styles.segmentedBtnActive : ""
                    }`}
                    onClick={() => setInputMode("single")}
                  >
                    {t("singleWordTab")}
                  </button>
                  <button
                    type="button"
                    className={`${styles.segmentedBtn} ${
                      inputMode === "bulk" ? styles.segmentedBtnActive : ""
                    }`}
                    onClick={() => setInputMode("bulk")}
                  >
                    {t("bulkListTab")}
                  </button>
                </div>

                <div key={inputMode} className={styles.modePanel}>
                  {inputMode === "single" ? (
                    <form
                      className={styles.singleRow}
                      onSubmit={handleSingleLookup}
                    >
                      <input
                        ref={resolvedInputRef}
                        id="studio-single-input"
                        className="input"
                        value={singleWord}
                        onChange={(e) => setSingleWord(e.target.value)}
                        placeholder={t("singleWordPlaceholder")}
                        disabled={loadingWords}
                      />
                      <button
                        type="submit"
                        id="studio-add-btn"
                        className="btn btn-primary"
                        disabled={loadingWords || !singleWord.trim()}
                      >
                        {loadingWords ? t("enriching") : t("addWordBtn")}
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={handleBulkLookup}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <textarea
                        className="textarea"
                        value={bulkText}
                        onChange={(e) => setBulkText(e.target.value)}
                        placeholder={t("bulkPlaceholder")}
                        disabled={loadingWords}
                      />
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.8rem",
                            color: "var(--ink-muted)",
                          }}
                        >
                          {
                            bulkText
                              .split(/[\n,;]+/)
                              .filter((s) => s.trim()).length
                          }{" "}
                          / 60 words
                        </span>
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={loadingWords || !bulkText.trim()}
                        >
                          {loadingWords ? t("enriching") : t("enrichBulkBtn")}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className={styles.quickChipsRow}>
                  <span className={styles.quickChipsLabel}>
                    {t("homeTryWordsLabel")}
                  </span>
                  {QUICK_EXAM_WORDS.map((word) => (
                    <button
                      key={word}
                      type="button"
                      className={styles.quickChipBtn}
                      disabled={loadingWords}
                      onClick={() => lookupSingleWord(word)}
                    >
                      + {word}
                    </button>
                  ))}
                </div>

                {progressPct > 0 && (
                  <div className={styles.progressWrap}>
                    <span
                      style={{
                        fontSize: "0.8rem",
                        color: "var(--primary)",
                        fontWeight: 600,
                      }}
                    >
                      {t("enriching")}
                    </span>
                    <div className={styles.progressBar}>
                      <div
                        className={styles.progressFill}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {statusMsg && (
                  <div
                    className="alert alert-success"
                    style={{ marginTop: 12 }}
                  >
                    {statusMsg}
                  </div>
                )}
              </div>
            </ScrollReveal>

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
              <div className={`paper-card-dashed ${styles.emptyDeskCard}`}>
                <h3 style={{ fontSize: "1.12rem", marginBottom: 8 }}>
                  {t("emptyDeckTitle")}
                </h3>
                <p
                  style={{
                    color: "var(--ink-muted)",
                    fontSize: "0.92rem",
                    maxWidth: 460,
                    margin: "0 auto",
                  }}
                >
                  {t("emptyDeckDesc")}
                </p>
                <div className={styles.emptyDeskActions}>
                  <button
                    type="button"
                    id="studio-load-samples-btn"
                    className="btn btn-primary btn-sm"
                    disabled={loadingWords}
                    onClick={() => enrichBatchWords(QUICK_EXAM_WORDS, false)}
                  >
                    {t("homeLoadSamplesBtn")}
                  </button>
                  <Link href="/packs" className="btn btn-secondary btn-sm">
                    {t("browsePacksCta")}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className={styles.cardList}>
                {visibleCards.map((card, idx) => {
                  const isEditing = editingId === card.id;
                  return (
                    <article
                      key={card.id}
                      className={`paper-card ${styles.flashcardItem}`}
                    >
                      <div className={styles.cardHeader}>
                        <div className={styles.wordRow}>
                          <span className={styles.indexPill}>#{idx + 1}</span>
                          <span className={styles.wordHeading}>
                            {card.word}
                          </span>
                          <ExamBadgeChips
                            word={card.word}
                            bundle={
                              examBadgesByWord[normalizeBookWord(card.word)]
                            }
                            onOpen={(w, b) =>
                              setModalExamWord({ word: w, bundle: b, card })
                            }
                          />
                        </div>
                        <div className={styles.cardTools}>
                          <button
                            type="button"
                            className={`btn btn-secondary btn-sm ${styles.toolIconBtn}`}
                            onClick={() => playPronunciation(card)}
                            title={t("pronounce")}
                            aria-label={`${t("pronounce")} ${card.word}`}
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
                              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className={`btn btn-secondary btn-sm ${styles.toolIconBtn}`}
                            onClick={() => moveCard(idx, -1)}
                            disabled={idx === 0}
                            title="Move up"
                            aria-label={`Move ${card.word} up`}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m18 15-6-6-6 6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className={`btn btn-secondary btn-sm ${styles.toolIconBtn}`}
                            onClick={() => moveCard(idx, 1)}
                            disabled={idx === studioCards.length - 1}
                            title="Move down"
                            aria-label={`Move ${card.word} down`}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              setEditingId(isEditing ? null : card.id)
                            }
                          >
                            {isEditing ? t("doneEdit") : t("editCard")}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-danger btn-sm ${styles.toolIconBtn}`}
                            onClick={() => deleteCard(card.id)}
                            title={t("deleteCard")}
                            aria-label={`${t("deleteCard")} ${card.word}`}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M18 6 6 18" />
                              <path d="m6 6 12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {!isEditing ? (
                        <div>
                          <div className={styles.bnBig}>
                            {card.banglaMeaning || "—"}
                          </div>
                          {card.englishMeaning && (
                            <div className={styles.metaLine}>
                              {card.englishMeaning}
                            </div>
                          )}
                          {card.synonyms.length > 0 && (
                            <div className={styles.metaLine}>
                              <strong style={{ color: "var(--primary)" }}>
                                {t("synonymsLabel")}:
                              </strong>{" "}
                              {card.synonyms.join(", ")}
                            </div>
                          )}
                          {card.antonyms.length > 0 && (
                            <div className={styles.metaLine}>
                              <strong style={{ color: "var(--accent)" }}>
                                {t("antonymsLabel")}:
                              </strong>{" "}
                              {card.antonyms.join(", ")}
                            </div>
                          )}
                          {card.exampleSentence && (
                            <div
                              className={styles.metaLine}
                              style={{ fontStyle: "italic" }}
                            >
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
                              onChange={(e) =>
                                updateCardField(card.id, {
                                  word: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field-group">
                            <label className="field-label">
                              {t("banglaLabel")}
                            </label>
                            <input
                              className="input bn-text"
                              value={card.banglaMeaning}
                              onChange={(e) =>
                                updateCardField(card.id, {
                                  banglaMeaning: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field-group">
                            <label className="field-label">
                              {t("synonymsLabel")}
                            </label>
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
                            <label className="field-label">
                              {t("antonymsLabel")}
                            </label>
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
                            <label className="field-label">
                              {t("englishLabel")}
                            </label>
                            <input
                              className="input"
                              value={card.englishMeaning}
                              onChange={(e) =>
                                updateCardField(card.id, {
                                  englishMeaning: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className={`field-group ${styles.editFull}`}>
                            <label className="field-label">
                              {t("exampleLabel")}
                            </label>
                            <input
                              className="input"
                              value={card.exampleSentence}
                              onChange={(e) =>
                                updateCardField(card.id, {
                                  exampleSentence: e.target.value,
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
                </div>
                {studioCards.length > STUDIO_INITIAL_CARDS && (
                  <LoadMoreFooter
                    buttonId="studio-load-more-btn"
                    loadedCount={visibleCards.length}
                    totalCount={studioCards.length}
                    hasMore={visibleCards.length < studioCards.length}
                    loading={loadingMoreCards}
                    onLoadMore={() => {
                      setLoadingMoreCards(true);
                      requestAnimationFrame(() => {
                        setVisibleCount((v) =>
                          computeNextBatchCount(v, STUDIO_BATCH_SIZE, studioCards.length)
                        );
                        setLoadingMoreCards(false);
                      });
                    }}
                    showAllLabel={
                      visibleCards.length < studioCards.length ? t("showAllBtn") : undefined
                    }
                    onShowAll={() => setVisibleCount(studioCards.length)}
                    buttonLabel={t("loadMoreCards", {
                      count: Math.min(
                        STUDIO_BATCH_SIZE,
                        studioCards.length - visibleCards.length
                      ),
                    })}
                    loadingLabel={t("loadingMore")}
                    showingText={t("showingCountOf", {
                      loaded: visibleCards.length,
                      total: studioCards.length,
                    })}
                    loadingSkeleton={<CardBatchSkeleton count={2} />}
                  />
                )}
              </>
            )}
          </div>

          {/* Right column: Live A4 Preview & Actions */}
          <aside className={styles.previewSticky}>
            <ScrollReveal distance="sm" delayMs={100}>
              <div className="paper-card" style={{ padding: 18 }}>
                <h2
                  style={{
                    fontSize: "1.08rem",
                    marginBottom: 12,
                    color: "var(--primary)",
                  }}
                >
                  {t("previewTitle")}
                </h2>
                <A4Preview
                  cards={studioCards}
                  layout={layout}
                  onLayoutChange={setLayout}
                />

                <div className={styles.previewActionsFooter}>
                  <div>
                    <strong style={{ fontSize: "0.94rem" }}>
                      {studioDeckTitle || t("deckTitlePlaceholder")}
                    </strong>
                    <div
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--ink-muted)",
                      }}
                    >
                      {studioCards.length} {t("cardsCount")} ·{" "}
                      {livePrice.valid
                        ? `${t("estimatedFrom")} ৳${livePrice.cardsSubtotalBdt} + ৳${pricingConfig.deliveryInsideDhakaBdt} (${t("insideDhaka")})`
                        : t("minOrderWarning", {
                            min: pricingConfig.minOrderCards,
                          })}
                    </div>
                  </div>
                  <div className={styles.previewActionsBtns}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={studioCards.length === 0 || pdfDownloading}
                      onClick={() => triggerPdfDownload(layout)}
                    >
                      {pdfDownloading
                        ? "Generating PDF..."
                        : t("downloadPdfBtn")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      disabled={studioCards.length === 0}
                      onClick={handleOrderClick}
                    >
                      {t("orderPrintedBtn")}
                      {livePrice.valid
                        ? ` (৳${livePrice.cardsSubtotalBdt}+)`
                        : ""}
                    </button>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </aside>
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
    </>
  );
}
