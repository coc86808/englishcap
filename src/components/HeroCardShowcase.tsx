"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { ClientFlashcard } from "@/lib/types";
import { BrandLogo } from "./BrandLogo";
import styles from "./HeroCardShowcase.module.css";

interface SampleCardItem {
  card: Omit<ClientFlashcard, "id">;
  examTag: string;
  tagTone: "vocab" | "board" | "spell";
}

const SAMPLE_CARDS: SampleCardItem[] = [
  {
    card: {
      word: "decorous",
      phonetic: "/ˈdek.ər.əs/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "শালীন, যথাযথ, মার্জিত",
      englishMeaning: "In keeping with good taste and propriety; polite and restrained.",
      synonyms: ["proper", "appropriate", "seemly", "decent"],
      antonyms: ["unsuitable", "indecorous", "improper"],
      exampleSentence: "Students are expected to maintain decorous conduct during the seminar.",
    },
    examTag: "DU C 01-02 · Syn/Ant",
    tagTone: "vocab",
  },
  {
    card: {
      word: "proper",
      phonetic: "/ˈprɒp.ər/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "যথাযথ, সঠিক, উপযুক্ত",
      englishMeaning: "Truly what something is said or regarded to be; right and suitable.",
      synonyms: ["appropriate", "becoming", "decorous", "correct"],
      antonyms: ["improper", "wrong", "unsuitable"],
      exampleSentence: "The first thing needed was a proper cage for the royal bird.",
    },
    examTag: "HSC Unit 1 · DU C",
    tagTone: "board",
  },
  {
    card: {
      word: "acquaintance",
      phonetic: "/əˈkweɪn.təns/",
      audioUrl: "",
      partOfSpeech: "noun",
      banglaMeaning: "পরিচিতি, আলাপ, জানাশোনা",
      englishMeaning: "Knowledge or experience of something; a person one knows slightly.",
      synonyms: ["familiarity", "contact", "associate"],
      antonyms: ["stranger", "ignorance"],
      exampleSentence: "He made the acquaintance of several scholars at the university.",
    },
    examTag: "Admission · Spelling",
    tagTone: "spell",
  },
];

interface HeroCardShowcaseProps {
  onAddWord: (card: Omit<ClientFlashcard, "id">) => void;
}

export function HeroCardShowcase({ onAddWord }: HeroCardShowcaseProps) {
  const { t } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [addedWord, setAddedWord] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const current = SAMPLE_CARDS[activeIdx];
  const tagClass =
    current.tagTone === "spell"
      ? styles.tagSpell
      : current.tagTone === "board"
        ? styles.tagBoard
        : styles.tagVocab;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (isHovered || flipped || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SAMPLE_CARDS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isHovered, flipped, reducedMotion]);

  useEffect(() => {
    if (flipped && stageRef.current) {
      stageRef.current.style.setProperty("--tilt-x", "0deg");
      stageRef.current.style.setProperty("--tilt-y", "0deg");
      stageRef.current.style.setProperty("--sheen-x", "50%");
      stageRef.current.style.setProperty("--sheen-y", "50%");
    }
  }, [flipped]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || reducedMotion || flipped || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const rx = ((0.5 - py) * 9).toFixed(2);
    const ry = ((px - 0.5) * 9).toFixed(2);
    stageRef.current.style.setProperty("--tilt-x", `${rx}deg`);
    stageRef.current.style.setProperty("--tilt-y", `${ry}deg`);
    stageRef.current.style.setProperty("--sheen-x", `${(px * 100).toFixed(1)}%`);
    stageRef.current.style.setProperty("--sheen-y", `${(py * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty("--tilt-x", "0deg");
    stageRef.current.style.setProperty("--tilt-y", "0deg");
    stageRef.current.style.setProperty("--sheen-x", "50%");
    stageRef.current.style.setProperty("--sheen-y", "50%");
  }

  function selectCard(idx: number) {
    setActiveIdx(idx);
    setFlipped(false);
  }

  function handleAddCurrent() {
    onAddWord(current.card);
    setAddedWord(current.card.word);
    setTimeout(() => {
      setAddedWord((prev) => (prev === current.card.word ? null : prev));
    }, 1800);
  }

  return (
    <div
      className={styles.wrap}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`${styles.stackShell} ${flipped || isHovered ? styles.stackPaused : ""}`}>
        <div className={styles.backLayer} aria-hidden="true" />
        <div className={styles.midLayer} aria-hidden="true" />
        <div
          ref={stageRef}
          className={styles.stage}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <div className={styles.tiltPlane}>
            <div key={activeIdx} className={styles.cardDealWrap}>
              <button
                type="button"
                id="hero-flip-card"
                className={styles.cardButton}
                onClick={() => setFlipped((f) => !f)}
                aria-label={`${current.card.word} flashcard — ${flipped ? t("homeCardFrontHint") : t("homeCardFlipHint")}`}
              >
                <div className={`${styles.cardInner} ${flipped ? styles.cardFlipped : ""}`}>
                  {/* Front Face */}
                  <div className={styles.face}>
                    <span className={styles.faceSheen} aria-hidden="true" />
                    <div className={styles.faceTop}>
                      <span className={styles.deckStamp}>
                        <BrandLogo size={18} />
                        <span>EnglishCap · 0{activeIdx + 1}/0{SAMPLE_CARDS.length}</span>
                      </span>
                      <span className={tagClass}>{current.examTag}</span>
                    </div>

                    <div className={styles.frontCenter}>
                      <div className={styles.wordMain}>{current.card.word}</div>
                    </div>

                    <div className={styles.faceBottom}>
                      <span>HSC &amp; Admission Card</span>
                      <span className={styles.flipCue}>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                          <path d="M16 16h5v5" />
                        </svg>
                        {t("homeCardFlipHint")}
                      </span>
                    </div>
                  </div>

                  {/* Back Face */}
                  <div className={`${styles.face} ${styles.faceBack}`}>
                    <div className={styles.faceTop}>
                      <span className={styles.deckStamp}>
                        <BrandLogo size={18} />
                        <span>EnglishCap · {current.card.word}</span>
                      </span>
                      <span className={tagClass}>{current.examTag}</span>
                    </div>

                    <div className={styles.backBody}>
                      <div className={styles.bnMeaning}>{current.card.banglaMeaning}</div>
                      <div className={styles.enMeaning}>{current.card.englishMeaning}</div>
                      <div className={styles.synAntGroup}>
                        <div>
                          <span className={styles.synLabel}>Syn: </span>
                          <span>{current.card.synonyms.join(", ")}</span>
                        </div>
                        <div>
                          <span className={styles.antLabel}>Ant: </span>
                          <span>{current.card.antonyms.join(", ")}</span>
                        </div>
                      </div>
                      <div className={styles.exampleLine}>
                        “{current.card.exampleSentence}”
                      </div>
                    </div>

                    <div className={styles.faceBottom}>
                      <span className="mono" style={{ fontSize: "0.72rem" }}>
                        0{activeIdx + 1} / 0{SAMPLE_CARDS.length}
                      </span>
                      <span className={styles.flipCue}>{t("homeCardFrontHint")} ↺</span>
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.controlsRow}>
        <div className={styles.tabs} role="tablist" aria-label="Sample exam flashcards">
          {SAMPLE_CARDS.map((item, idx) => {
            const isActive = activeIdx === idx;
            return (
              <button
                key={item.card.word}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ""}`}
                onClick={() => selectCard(idx)}
              >
                <span>{item.card.word}</span>
                {isActive && !reducedMotion && (
                  <span
                    key={activeIdx}
                    className={`${styles.tabProgress} ${
                      isHovered || flipped ? styles.tabProgressPaused : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          id="hero-add-sample-btn"
          className="btn btn-primary btn-sm"
          onClick={handleAddCurrent}
        >
          {addedWord === current.card.word ? `✓ ${t("homeCardAddedMsg")}` : t("homeCardAddBtn")}
        </button>
      </div>
    </div>
  );
}
