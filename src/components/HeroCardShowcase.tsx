"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { ClientFlashcard } from "@/lib/types";
import {
  HERO_FREE_LIMIT,
  HERO_SAMPLE_CARDS,
  getNextHeroStep,
  getPrevHeroStep,
} from "@/lib/heroDeck";
import { BrandLogo } from "./BrandLogo";
import styles from "./HeroCardShowcase.module.css";

interface HeroCardShowcaseProps {
  onAddWord: (card: Omit<ClientFlashcard, "id">) => void;
}

export function HeroCardShowcase({ onAddWord }: HeroCardShowcaseProps) {
  const { t, user, openAuthModal } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showAuthGate, setShowAuthGate] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [addedWord, setAddedWord] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const current = HERO_SAMPLE_CARDS[activeIdx];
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
    if (hasInteracted || isHovered || flipped || showAuthGate || reducedMotion) return;
    const freeTotal = Math.min(HERO_FREE_LIMIT, HERO_SAMPLE_CARDS.length);
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % freeTotal);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [hasInteracted, isHovered, flipped, showAuthGate, reducedMotion]);

  useEffect(() => {
    if ((flipped || showAuthGate) && stageRef.current) {
      stageRef.current.style.setProperty("--tilt-x", "0deg");
      stageRef.current.style.setProperty("--tilt-y", "0deg");
      stageRef.current.style.setProperty("--sheen-x", "50%");
      stageRef.current.style.setProperty("--sheen-y", "50%");
    }
  }, [flipped, showAuthGate]);

  useEffect(() => {
    if (user && showAuthGate) {
      setShowAuthGate(false);
      setFlipped(false);
      setActiveIdx(Math.min(HERO_FREE_LIMIT, HERO_SAMPLE_CARDS.length - 1));
    }
  }, [user, showAuthGate]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || reducedMotion || flipped || showAuthGate || !stageRef.current) return;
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

  function handleNext() {
    setHasInteracted(true);
    setFlipped(false);
    const step = getNextHeroStep(activeIdx, Boolean(user), HERO_SAMPLE_CARDS.length);
    setActiveIdx(step.nextIdx);
    setShowAuthGate(step.showAuthGate);
  }

  function handlePrev() {
    setHasInteracted(true);
    setFlipped(false);
    const step = getPrevHeroStep(activeIdx, showAuthGate);
    setActiveIdx(step.nextIdx);
    setShowAuthGate(step.showAuthGate);
  }

  function handleAddCurrent() {
    setHasInteracted(true);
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
      <div className={`${styles.stackShell} ${flipped || isHovered || showAuthGate ? styles.stackPaused : ""}`}>
        <div className={styles.backLayer} aria-hidden="true" />
        <div className={styles.midLayer} aria-hidden="true" />
        <div
          ref={stageRef}
          className={styles.stage}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {showAuthGate ? (
            <div key="auth-gate" className={`${styles.cardDealWrap} ${styles.gateCard}`} role="region" aria-label={t("homeCardGateTitle")}>
              <div className={styles.faceTop}>
                <span className={styles.deckStamp}>
                  <BrandLogo size={18} />
                  <span>EnglishCap</span>
                </span>
                <span className={styles.tagBoard}>{t("homeCardGateBadge")}</span>
              </div>

              <div className={styles.gateCenter}>
                <span className={styles.gateIconWrap} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <h3 className={styles.gateTitle}>{t("homeCardGateTitle")}</h3>
                <p className={styles.gateDesc}>{t("homeCardGateDesc")}</p>
                <div className={styles.gateActions}>
                  <button
                    type="button"
                    id="hero-gate-signin-btn"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openAuthModal(null, "login")}
                  >
                    {t("homeCardGateSignIn")}
                  </button>
                  <button
                    type="button"
                    id="hero-gate-signup-btn"
                    className="btn btn-primary btn-sm"
                    onClick={() => openAuthModal(null, "register")}
                  >
                    {t("homeCardGateSignUp")}
                  </button>
                </div>
              </div>

              <div className={styles.faceBottom}>
                <button
                  type="button"
                  id="hero-gate-back-btn"
                  className={styles.gateBackBtn}
                  onClick={handlePrev}
                >
                  ← {t("homeCardGateBack")}
                </button>
                <span>HSC &amp; Admission Card</span>
              </div>
            </div>
          ) : (
            <div className={styles.tiltPlane}>
              <div key={activeIdx} className={styles.cardDealWrap}>
                <button
                  type="button"
                  id="hero-flip-card"
                  className={styles.cardButton}
                  onClick={() => {
                    setHasInteracted(true);
                    setFlipped((f) => !f);
                  }}
                  aria-label={`${current.card.word} flashcard — ${flipped ? t("homeCardFrontHint") : t("homeCardFlipHint")}`}
                >
                  <div className={`${styles.cardInner} ${flipped ? styles.cardFlipped : ""}`}>
                    {/* Front Face */}
                    <div className={styles.face}>
                      <span className={styles.faceSheen} aria-hidden="true" />
                      <div className={styles.faceTop}>
                        <span className={styles.deckStamp}>
                          <BrandLogo size={18} />
                          <span>EnglishCap</span>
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
                        <span>HSC &amp; Admission Card</span>
                        <span className={styles.flipCue}>{t("homeCardFrontHint")} ↺</span>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={styles.controlsRow}>
        <div className={styles.navGroup}>
          <button
            type="button"
            id="hero-prev-card-btn"
            className={styles.navBtn}
            onClick={handlePrev}
            disabled={!showAuthGate && activeIdx === 0}
          >
            ← {t("homeCardPrevBtn")}
          </button>
          <button
            type="button"
            id="hero-next-card-btn"
            className={styles.navBtn}
            onClick={handleNext}
            disabled={showAuthGate}
          >
            {t("homeCardNextBtn")} →
          </button>
        </div>

        {!showAuthGate && (
          <button
            type="button"
            id="hero-add-sample-btn"
            className="btn btn-primary btn-sm"
            onClick={handleAddCurrent}
          >
            {addedWord === current.card.word ? `✓ ${t("homeCardAddedMsg")}` : t("homeCardAddBtn")}
          </button>
        )}
      </div>
    </div>
  );
}
