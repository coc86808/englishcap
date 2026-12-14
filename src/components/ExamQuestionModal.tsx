"use client";

import React, { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  AdmissionWordMatch,
  BoardWordMatch,
  normalizeBookWord,
} from "@/lib/bookLinkerPure";
import {
  buildConnectionSummary,
  collectConnectedTermsForDrawer,
  splitHighlightedText,
} from "@/lib/connectionHighlight";
import styles from "./ExamQuestionModal.module.css";

export interface WordExamBundle {
  boardMatches: BoardWordMatch[];
  admissionSynAntMatches: AdmissionWordMatch[];
  admissionSpellingMatches: AdmissionWordMatch[];
}

export function HighlightedText({
  text,
  terms,
  primaryWord,
}: {
  text: string;
  terms: string[];
  primaryWord?: string;
}) {
  const segments = useMemo(
    () => splitHighlightedText(text, terms, primaryWord),
    [text, terms, primaryWord]
  );

  return (
    <>
      {segments.map((seg, i) =>
        seg.highlighted ? (
          <mark
            key={i}
            className={seg.kind === "primary" ? "mark-exam-blue" : "mark-exam-amber"}
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

export function ExamBadgeChips({
  word,
  bundle,
  onOpen,
  maxShow = 3,
}: {
  word: string;
  bundle?: WordExamBundle;
  onOpen: (word: string, bundle: WordExamBundle) => void;
  maxShow?: number;
}) {
  if (!bundle) return null;
  const totalCount =
    bundle.boardMatches.length +
    bundle.admissionSynAntMatches.length +
    bundle.admissionSpellingMatches.length;
  if (totalCount === 0) return null;

  const pills: Array<{
    key: string;
    label: string;
    cls: string;
    title: string;
  }> = [];

  for (const m of bundle.admissionSpellingMatches) {
    pills.push({
      key: `sp-${m.questionId}`,
      label: `${m.sourceTag} · Spell`,
      cls: styles.chipSpell,
      title: `Admission Spelling (${m.sourceTag}) — Click to open question`,
    });
  }
  for (const m of bundle.boardMatches) {
    pills.push({
      key: `bd-${m.questionId}-${m.letter}`,
      label: m.boardLabel,
      cls: styles.chipBoard,
      title: `HSC Board (${m.boardLabel}) — Click to open question`,
    });
  }
  for (const m of bundle.admissionSynAntMatches) {
    pills.push({
      key: `adm-${m.questionId}`,
      label: m.sourceTag,
      cls: styles.chipSyn,
      title: `Admission MCQ (${m.sourceTag}) — Click to open question`,
    });
  }

  const shown = pills.slice(0, maxShow);
  const extra = pills.length - shown.length;

  return (
    <span className={styles.chipRow}>
      {shown.map((p) => (
        <button
          key={p.key}
          type="button"
          className={`${styles.examChip} ${p.cls}`}
          title={p.title}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(word, bundle);
          }}
        >
          {p.label}
        </button>
      ))}
      {extra > 0 && (
        <button
          type="button"
          className={`${styles.examChip} ${styles.chipMore}`}
          title={`View all ${pills.length} exam appearances`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(word, bundle);
          }}
        >
          +{extra}
        </button>
      )}
    </span>
  );
}

export function ExamQuestionModal({
  word,
  bundle,
  banglaMeaning,
  synonyms = [],
  antonyms = [],
  onClose,
}: {
  word: string | null;
  bundle: WordExamBundle | null;
  banglaMeaning?: string;
  synonyms?: string[];
  antonyms?: string[];
  onClose: () => void;
}) {
  const { t } = useApp();

  useEffect(() => {
    if (!word) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [word, onClose]);

  const connectedMap = useMemo(() => {
    if (!word || !bundle) return new Map<string, string[]>();
    return collectConnectedTermsForDrawer(
      word,
      bundle.boardMatches,
      bundle.admissionSynAntMatches,
      bundle.admissionSpellingMatches
    );
  }, [word, bundle]);

  if (!word || !bundle) return null;

  const modalContent = (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <h3 style={{ fontSize: "1.35rem", color: "var(--primary)" }}>{word}</h3>
              <span className="badge badge-green">{t("examModalTitle")}</span>
            </div>
            {banglaMeaning && (
              <div className="bn-text" style={{ fontSize: "1.05rem", fontWeight: 700, marginTop: 4 }}>
                {banglaMeaning}
              </div>
            )}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        {(synonyms.length > 0 || antonyms.length > 0) && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {synonyms.length > 0 && (
              <div className={styles.synAntWrap}>
                <strong>Synonyms:</strong>
                {synonyms.map((s, i) => {
                  const tags = connectedMap.get(normalizeBookWord(s));
                  return (
                    <span key={`${s}-${i}`} style={{ display: "inline-flex", alignItems: "center" }}>
                      {tags ? (
                        <mark
                          className="mark-exam-blue"
                          title={`Linked in ${tags.join(", ")}`}
                        >
                          {s}
                        </mark>
                      ) : (
                        <span>{s}</span>
                      )}
                      {i < synonyms.length - 1 ? "," : ""}
                    </span>
                  );
                })}
              </div>
            )}
            {antonyms.length > 0 && (
              <div className={styles.synAntWrap}>
                <strong style={{ color: "var(--accent)" }}>Antonyms:</strong>
                {antonyms.map((a, i) => {
                  const tags = connectedMap.get(normalizeBookWord(a));
                  return (
                    <span key={`${a}-${i}`} style={{ display: "inline-flex", alignItems: "center" }}>
                      {tags ? (
                        <mark
                          className="mark-exam-blue"
                          title={`Linked in ${tags.join(", ")}`}
                        >
                          {a}
                        </mark>
                      ) : (
                        <span>{a}</span>
                      )}
                      {i < antonyms.length - 1 ? "," : ""}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Admission Spelling Matches */}
        {bundle.admissionSpellingMatches.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h4 style={{ fontSize: "0.95rem", color: "var(--adm-spell)" }}>
              {t("drawerAdmSpellingTitle")} ({bundle.admissionSpellingMatches.length})
            </h4>
            {bundle.admissionSpellingMatches.map((m, idx) => {
              const info = buildConnectionSummary(word, m, synonyms, antonyms);
              return (
                <div key={`${m.questionId}-${idx}`} className={`${styles.cardBlock} ${styles.cardBlockSpell}`}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="badge badge-blue">{m.sourceTag}</span>
                    <span className="badge">Q{m.questionNumber}</span>
                  </div>
                  <div className={styles.connectionBanner}>{info.summaryText}</div>
                  <p style={{ fontSize: "0.9rem", fontWeight: 600 }}>
                    <HighlightedText text={m.questionText} terms={info.cardHighlightTerms} primaryWord={word} />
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
                        <HighlightedText text={opt.text} terms={info.cardHighlightTerms} primaryWord={word} />
                      </div>
                    ))}
                  </div>
                  {m.explanation && (
                    <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", lineHeight: 1.5 }}>
                      <HighlightedText text={m.explanation} terms={info.cardHighlightTerms} primaryWord={word} />
                    </p>
                  )}
                  <div className={styles.actionRow}>
                    <Link
                      href={`/board-questions?tab=admission&topic=spelling&q=${encodeURIComponent(m.questionId)}&word=${encodeURIComponent(word)}`}
                      className="btn btn-primary btn-sm"
                    >
                      {t("jumpToSpellingQuestion")}
                    </Link>
                    <Link
                      href={`/board-questions?tab=charts&chart=spelling&highlight=${encodeURIComponent(m.targetWord || word)}`}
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

        {/* HSC Board Matches */}
        {bundle.boardMatches.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h4 style={{ fontSize: "0.95rem", color: "var(--danger)" }}>
              Matching HSC Board Questions ({bundle.boardMatches.length})
            </h4>
            {bundle.boardMatches.map((m, idx) => {
              const hscHref = `/board-questions?tab=hsc&hscQ=${encodeURIComponent(
                m.questionId
              )}&word=${encodeURIComponent(m.targetWord || word)}&letter=${encodeURIComponent(
                m.letter
              )}`;
              return (
                <div key={`${m.questionId}-${idx}`} className={`${styles.cardBlock} ${styles.cardBlockBoard}`}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <Link
                      href={hscHref}
                      onClick={onClose}
                      className="badge badge-danger"
                      style={{ cursor: "pointer", textDecoration: "none" }}
                      title={`Open ${m.boardLabel} in HSC Board Questions`}
                    >
                      {m.boardLabel} ↗
                    </Link>
                    <span className="badge badge-accent">
                      ({m.letter}) Asked: {m.askType}
                    </span>
                    {m.answer && <span className="badge badge-green">Ans: {m.answer}</span>}
                  </div>
                  <p style={{ fontSize: "0.86rem", color: "var(--ink-muted)", lineHeight: 1.6 }}>
                    <HighlightedText
                      text={m.passageText}
                      terms={[m.targetWord, ...(m.answer ? m.answer.split(/[,;/]/).map((s) => s.trim()) : [])]}
                      primaryWord={word}
                    />
                  </p>
                  <div className={styles.actionRow}>
                    <Link href={hscHref} onClick={onClose} className="btn btn-secondary btn-sm">
                      {t("openInQuestionBank")}
                    </Link>
                    <Link
                      href={`/board-questions?tab=charts&chart=syn-ant&highlight=${encodeURIComponent(
                        m.targetWord || word
                      )}`}
                      onClick={onClose}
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

        {/* University Admission Syn/Ant Matches */}
        {bundle.admissionSynAntMatches.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h4 style={{ fontSize: "0.95rem", color: "var(--adm-vocab)" }}>
              {t("drawerAdmSynAntTitle")} ({bundle.admissionSynAntMatches.length})
            </h4>
            {bundle.admissionSynAntMatches.map((m, idx) => {
              const info = buildConnectionSummary(word, m, synonyms, antonyms);
              return (
                <div key={`${m.questionId}-${idx}`} className={`${styles.cardBlock} ${styles.cardBlockSyn}`}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="badge badge-amber">{m.sourceTag}</span>
                    <span className="badge">Q{m.questionNumber}</span>
                  </div>
                  <div className={styles.connectionBanner}>{info.summaryText}</div>
                  <p style={{ fontSize: "0.9rem", fontWeight: 600, lineHeight: 1.5 }}>
                    <HighlightedText text={m.questionText} terms={info.cardHighlightTerms} primaryWord={word} />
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
                        <HighlightedText text={opt.text} terms={info.cardHighlightTerms} primaryWord={word} />
                      </div>
                    ))}
                  </div>
                  {m.explanation && (
                    <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", lineHeight: 1.5 }}>
                      <HighlightedText text={m.explanation} terms={info.cardHighlightTerms} primaryWord={word} />
                    </p>
                  )}
                  <div className={styles.actionRow}>
                    <Link
                      href={`/board-questions?tab=admission&topic=vocabulary&q=${encodeURIComponent(m.questionId)}&word=${encodeURIComponent(word)}`}
                      className="btn btn-secondary btn-sm"
                    >
                      {t("openInQuestionBank")}
                    </Link>
                    <Link
                      href={`/board-questions?tab=charts&chart=syn-ant&highlight=${encodeURIComponent(m.targetWord || word)}`}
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
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
