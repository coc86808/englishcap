"use client";

import React, { useMemo, useState } from "react";
import { ClientFlashcard } from "@/lib/types";
import { paginateDuplexSheets, paginateFoldCards, PrintLayout } from "@/lib/pdfLayout";
import { useApp } from "@/context/AppContext";
import styles from "./A4Preview.module.css";

interface A4PreviewProps {
  cards: ClientFlashcard[];
  layout: PrintLayout;
  onLayoutChange: (layout: PrintLayout) => void;
}

export function A4Preview({ cards, layout, onLayoutChange }: A4PreviewProps) {
  const { t } = useApp();
  const [pageIdx, setPageIdx] = useState(0);
  const [duplexSide, setDuplexSide] = useState<"front" | "back">("front");

  const foldPages = useMemo(() => paginateFoldCards(cards), [cards]);
  const duplexSheets = useMemo(() => paginateDuplexSheets(cards), [cards]);

  const totalPages = layout === "FOLD" ? foldPages.length : duplexSheets.length;
  const safeIdx = Math.min(pageIdx, Math.max(0, totalPages - 1));

  if (cards.length === 0) {
    return (
      <div className="paper-card-dashed" style={{ padding: 28, textAlign: "center", color: "var(--ink-muted)" }}>
        {t("emptyDeckDesc")}
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.controls}>
        <div className={styles.layoutTabs}>
          <button
            type="button"
            className={`${styles.layoutTab} ${layout === "FOLD" ? styles.layoutTabActive : ""}`}
            onClick={() => {
              onLayoutChange("FOLD");
              setPageIdx(0);
            }}
          >
            {t("layoutFold")}
          </button>
          <button
            type="button"
            className={`${styles.layoutTab} ${layout === "DUPLEX" ? styles.layoutTabActive : ""}`}
            onClick={() => {
              onLayoutChange("DUPLEX");
              setPageIdx(0);
            }}
          >
            {t("layoutDuplex")}
          </button>
        </div>

        <span className="badge badge-accent mono">
          {totalPages} {layout === "FOLD" ? t("pagesLabel") : t("sheetsLabel")}
        </span>
      </div>

      <p className={styles.hint}>
        {layout === "FOLD" ? t("layoutFoldHint") : t("layoutDuplexHint")}
      </p>

      {layout === "DUPLEX" && (
        <div className={styles.duplexSideToggle}>
          <button
            type="button"
            className={`btn btn-sm ${duplexSide === "front" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setDuplexSide("front")}
          >
            Odd Page (Front · 1|2)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${duplexSide === "back" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setDuplexSide("back")}
          >
            Even Page (Back Mirrored · 2|1)
          </button>
        </div>
      )}

      <div className={styles.sheetFrame}>
        <div className={styles.sheetMeta}>
          <span>
            {layout === "FOLD"
              ? `A4 Cut-and-Fold · Page ${safeIdx + 1}/${totalPages}`
              : `A4 Duplex Sheet ${safeIdx + 1}/${totalPages} · ${duplexSide === "front" ? "ODD FRONT" : "EVEN BACK (MIRRORED)"}`}
          </span>
          <span>210mm × 297mm · 100%</span>
        </div>

        {layout === "FOLD" ? (
          <div className={styles.foldStack}>
            {(foldPages[safeIdx] || []).map(({ card, index }) => (
              <div key={index} className={styles.foldStrip}>
                <div className={styles.foldFront}>
                  <div className={styles.cardTop}>
                    <span>EnglishCap</span>
                    <span className="mono">#{String(index).padStart(2, "0")}</span>
                  </div>
                  <div>
                    <div className={styles.cardWord}>{card.word}</div>
                    {card.phonetic && <div className={styles.cardIpa}>{card.phonetic}</div>}
                  </div>
                  <div style={{ textAlign: "center" }}>
                    {card.partOfSpeech && <span className="badge badge-green">{card.partOfSpeech}</span>}
                  </div>
                </div>
                <div className={styles.foldCrease} title="FOLD HERE / এখানে ভাঁজ করুন" />
                <div className={styles.foldBack}>
                  <div className={styles.cardTop}>
                    <span>{card.word}</span>
                    <span className="mono">#{String(index).padStart(2, "0")}</span>
                  </div>
                  <div className={styles.cardBn}>{card.banglaMeaning || "—"}</div>
                  {card.synonyms && card.synonyms.length > 0 && (
                    <div className={styles.cardSmall}>
                      <strong>Syn:</strong> {card.synonyms.slice(0, 5).join(", ")}
                    </div>
                  )}
                  {card.antonyms && card.antonyms.length > 0 && (
                    <div className={styles.cardSmall}>
                      <strong style={{ color: "var(--accent)" }}>Ant:</strong> {card.antonyms.slice(0, 5).join(", ")}
                    </div>
                  )}
                  {card.exampleSentence && (
                    <div className={styles.cardSmall} style={{ fontStyle: "italic" }}>
                      “{card.exampleSentence}”
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.duplexGrid}>
            {(duplexSide === "front"
              ? duplexSheets[safeIdx]?.frontSlots || []
              : duplexSheets[safeIdx]?.backSlots || []
            ).map((slot, sIdx) =>
              slot ? (
                <div
                  key={sIdx}
                  className={`${styles.duplexCard} ${
                    duplexSide === "front" ? styles.duplexFront : styles.duplexBack
                  }`}
                >
                  {duplexSide === "front" ? (
                    <>
                      <div className={styles.cardTop}>
                        <span>EnglishCap</span>
                        <span className="mono">#{String(slot.index).padStart(2, "0")}</span>
                      </div>
                      <div>
                        <div className={styles.cardWord}>{slot.card.word}</div>
                        {slot.card.phonetic && <div className={styles.cardIpa}>{slot.card.phonetic}</div>}
                      </div>
                      <div style={{ textAlign: "center" }}>
                        {slot.card.partOfSpeech && (
                          <span className="badge badge-green">{slot.card.partOfSpeech}</span>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={styles.cardTop}>
                        <span>{slot.card.word}</span>
                        <span className="mono">#{String(slot.index).padStart(2, "0")}</span>
                      </div>
                      <div className={styles.cardBn}>{slot.card.banglaMeaning || "—"}</div>
                      {slot.card.synonyms && slot.card.synonyms.length > 0 && (
                        <div className={styles.cardSmall}>
                          <strong>Syn:</strong> {slot.card.synonyms.slice(0, 4).join(", ")}
                        </div>
                      )}
                      {slot.card.antonyms && slot.card.antonyms.length > 0 && (
                        <div className={styles.cardSmall}>
                          <strong style={{ color: "var(--accent)" }}>Ant:</strong>{" "}
                          {slot.card.antonyms.slice(0, 4).join(", ")}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div key={sIdx} className={`${styles.duplexCard} ${styles.duplexEmpty}`}>
                  Empty Alignment Slot
                </div>
              )
            )}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className={styles.pager}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safeIdx <= 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
          >
            ← Prev
          </button>
          <span>
            {safeIdx + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safeIdx >= totalPages - 1}
            onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
