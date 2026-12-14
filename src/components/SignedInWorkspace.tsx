"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { ClientDeck } from "@/lib/types";
import {
  formatAcademicLine,
  formatOrderStatusMeta,
  formatShortRelativeDate,
  getFirstName,
  getTimeGreetingKey,
} from "@/lib/signedInWorkspace";
import { ReadyPacksSection } from "@/components/ReadyPacksSection";
import { UserProgressGraph } from "@/components/UserProgressGraph";
import { LazySection } from "@/components/ProgressiveLoad";
import { PackCardSkeleton, StudioSectionSkeleton } from "@/components/Skeletons";
import styles from "./SignedInWorkspace.module.css";

const FlashcardStudioWorkbench = dynamic(
  () =>
    import("@/components/FlashcardStudioWorkbench").then(
      (m) => m.FlashcardStudioWorkbench
    ),
  {
    ssr: false,
    loading: () => <StudioSectionSkeleton />,
  }
);

interface WorkspaceProfileSummary {
  profile: {
    college?: string;
    hscBatch?: string;
    group?: string;
    bio?: string;
  };
  stats: {
    deckCount: number;
    cardCount: number;
    orderCount: number;
  };
  recentOrders: Array<{
    id: string;
    orderCode: string;
    deckTitle: string;
    cardCount: number;
    totalBdt: number;
    status: string;
    createdAt: string;
  }>;
}

export function SignedInWorkspace() {
  const router = useRouter();
  const {
    lang,
    t,
    user,
    settings,
    studioCards,
    studioDeckTitle,
    setStudioDeckTitle,
    setStudioCards,
    triggerPdfDownload,
    pdfDownloading,
  } = useApp();

  const [decks, setDecks] = useState<ClientDeck[]>([]);
  const [summary, setSummary] = useState<WorkspaceProfileSummary | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [studioStatusMsg, setStudioStatusMsg] = useState("");
  const [studioForceMount, setStudioForceMount] = useState(false);
  const [progressRefreshKey, setProgressRefreshKey] = useState(0);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    try {
      const [decksRes, profileRes] = await Promise.all([
        fetch("/api/decks", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);
      if (decksRes.ok) {
        const dData = await decksRes.json();
        setDecks(Array.isArray(dData.decks) ? dData.decks : []);
      }
      if (profileRes.ok) {
        const pData = await profileRes.json();
        setSummary({
          profile: pData.profile || {},
          stats: pData.stats || { deckCount: 0, cardCount: 0, orderCount: 0 },
          recentOrders: Array.isArray(pData.recentOrders) ? pData.recentOrders : [],
        });
      }
    } catch {
      // keep resilient if offline
    } finally {
      setLoadingWorkspace(false);
    }
  }, [user]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const firstName = getFirstName(user?.name);
  const greetingKey = useMemo(() => {
    const hour = typeof window !== "undefined" ? new Date().getHours() : 10;
    return getTimeGreetingKey(hour);
  }, []);

  const academicLine = formatAcademicLine(summary?.profile);
  const showBookAndQBank = Boolean(settings?.bookPublished || user?.role === "ADMIN");

  const deckCount = summary?.stats.deckCount ?? decks.length;
  const totalSavedCards =
    summary?.stats.cardCount ?? decks.reduce((sum, d) => sum + d.cards.length, 0);
  const orderCount = summary?.stats.orderCount ?? 0;
  const latestOrder = summary?.recentOrders?.[0] || null;

  function scrollToStudio(focusInput = true) {
    setStudioForceMount(true);
    const el = document.getElementById("studio-workbench");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (focusInput) {
        setTimeout(() => singleInputRef.current?.focus(), 420);
      }
    }
  }

  function handleOpenDeckInStudio(deck: ClientDeck) {
    setStudioDeckTitle(deck.title);
    setStudioCards(deck.cards);
    setStudioStatusMsg(
      lang === "bn"
        ? `“${deck.title}” (${deck.cards.length}টি কার্ড) স্টুডিওতে লোড হয়েছে।`
        : `Loaded "${deck.title}" (${deck.cards.length} cards) into Studio.`
    );
    scrollToStudio(false);
  }

  function handleStudyDeck3D(deck: ClientDeck) {
    setStudioDeckTitle(deck.title);
    setStudioCards(deck.cards);
    router.push("/study?mode=flashcards&source=studio");
  }

  const orderStatusBadgeClass = (tone: string) => {
    if (tone === "green") return "badge badge-green";
    if (tone === "amber") return "badge badge-amber";
    if (tone === "blue") return "badge badge-blue";
    if (tone === "danger") return "badge badge-danger";
    return "badge";
  };

  return (
    <>
      {/* Band 1: Personal Study Desk Header */}
      <section className={styles.deskBand} id="signed-in-workspace">
        <div className="container">
          <div className={styles.deskTopRow}>
            <div className={styles.deskIdentity}>
              <div className={styles.deskEyebrow}>
                <span className={styles.eyebrowRule} aria-hidden="true" />
                <span>
                  {user?.role === "ADMIN" ? t("wsAdminEyebrow") : t("wsEyebrow")}
                </span>
              </div>

              <h1 className={styles.deskGreeting}>
                {t(greetingKey)},{" "}
                <span className={styles.deskNameAccent}>{firstName}</span>
              </h1>

              <div className={styles.deskSubMeta}>
                {academicLine ? (
                  <>
                    <span>{academicLine}</span>
                    <Link href="/profile" className={styles.profilePromptLink}>
                      {t("editCard")}
                    </Link>
                  </>
                ) : (
                  <Link href="/profile" className={styles.profilePromptLink}>
                    {t("wsCompleteProfileLink")}
                  </Link>
                )}
              </div>
            </div>

            <div className={styles.deskStats} aria-label="Account summary">
              <Link href="/decks" className={styles.deskStatItem}>
                <span className={styles.deskStatVal}>{deckCount}</span>
                <span className={styles.deskStatLabel}>{t("wsStatDecks")}</span>
              </Link>
              <Link href="/decks" className={styles.deskStatItem}>
                <span className={styles.deskStatVal}>{totalSavedCards}</span>
                <span className={styles.deskStatLabel}>{t("wsStatCards")}</span>
              </Link>
              <Link href="/orders" className={styles.deskStatItem}>
                <span className={styles.deskStatVal}>{orderCount}</span>
                <span className={styles.deskStatLabel}>{t("wsStatOrders")}</span>
              </Link>
            </div>
          </div>

          <div className={styles.launchStrip}>
            <button
              type="button"
              id="ws-new-words-btn"
              className={`${styles.launchPill} ${styles.launchPillPrimary}`}
              onClick={() => scrollToStudio(true)}
            >
              {t("wsNewWordsBtn")} ↓
            </button>
            {showBookAndQBank && (
              <>
                <Link href="/book" className={styles.launchPill}>
                  {t("navBook")}
                </Link>
                <Link href="/board-questions" className={styles.launchPill}>
                  {t("navBoardQ")}
                </Link>
                <Link
                  href="/board-questions?tab=charts"
                  className={styles.launchPill}
                >
                  {t("tabMasterCharts")}
                </Link>
              </>
            )}
            <Link href="/study" className={styles.launchPill}>
              {t("navStudy")}
            </Link>
            <Link href="/packs" className={styles.launchPill}>
              {t("navPacks")}
            </Link>
            {user?.role === "ADMIN" && (
              <Link href="/admin" className={styles.launchPill}>
                {t("navAdmin")} →
              </Link>
            )}

            {studioCards.length > 0 && (
              <button
                type="button"
                className={styles.draftPill}
                onClick={() => scrollToStudio(false)}
                title={studioDeckTitle || t("deckTitlePlaceholder")}
              >
                {t("wsDraftBanner")} · {studioCards.length} {t("cardsCount")} ↓
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="container page-shell">
        {/* Band 2A: Learning Progress Graph */}
        <UserProgressGraph refreshKey={progressRefreshKey} />

        {/* Band 2B: Saved Decks & Quick Study Continuity */}
        <section className={styles.continuityGrid} aria-label="Workspace overview">
          {/* Left: My Saved Decks */}
          <div className={`paper-card ${styles.panelCard}`}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{t("wsMyDecksTitle")}</h2>
              <Link href="/decks" className={styles.panelMoreLink}>
                {t("wsViewAllDecks")}
              </Link>
            </div>

            {loadingWorkspace ? (
              <div>
                <div className={`skeleton-block ${styles.skeletonRow}`} />
                <div className={`skeleton-block ${styles.skeletonRow}`} />
              </div>
            ) : decks.length === 0 ? (
              <div className={styles.emptyDecksBox}>
                <div className={styles.emptyDecksTitle}>{t("wsNoDecksTitle")}</div>
                <p className={styles.emptyDecksDesc}>{t("wsNoDecksDesc")}</p>
                <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => scrollToStudio(true)}
                  >
                    {t("wsNewWordsBtn")}
                  </button>
                  <Link href="/packs" className="btn btn-secondary btn-sm">
                    {t("browsePacksCta")}
                  </Link>
                </div>
              </div>
            ) : (
              <div className={styles.decksList}>
                {decks.slice(0, 4).map((deck) => (
                  <div key={deck.id} className={styles.deckRow}>
                    <div className={styles.deckRowInfo}>
                      <div className={styles.deckRowTitleLine}>
                        <span className={styles.deckRowTitle}>{deck.title}</span>
                        <span className="badge badge-green mono">
                          {deck.cards.length} {t("cardsCount")}
                        </span>
                        <span className={styles.deckRowMeta}>
                          {formatShortRelativeDate(deck.updatedAt, lang)}
                        </span>
                      </div>
                      {deck.cards.length > 0 && (
                        <div className={styles.deckWordPreview}>
                          {deck.cards.slice(0, 5).map((c) => (
                            <span key={c.id} className={styles.deckWordChip}>
                              {c.word}
                            </span>
                          ))}
                          {deck.cards.length > 5 && (
                            <span className={styles.deckWordChip}>
                              +{deck.cards.length - 5}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className={styles.deckRowActions}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleOpenDeckInStudio(deck)}
                      >
                        {t("openInStudio")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={deck.cards.length === 0}
                        onClick={() => handleStudyDeck3D(deck)}
                      >
                        {t("studyDeck3d")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={deck.cards.length === 0 || pdfDownloading}
                        onClick={() =>
                          triggerPdfDownload("FOLD", deck.cards, deck.title)
                        }
                      >
                        {t("wsOpenDeckPdf")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Quick Study Shortcuts & Latest Order */}
          <div className={styles.sideStack}>
            <div className={`paper-card ${styles.panelCard}`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>{t("wsQuickStudyTitle")}</h2>
              </div>
              <div className={styles.shortcutList}>
                {showBookAndQBank && (
                  <>
                    <Link href="/book" className={styles.shortcutRow}>
                      <div>
                        <div className={styles.shortcutTitle}>
                          {t("wsShortcutBookTitle")}
                        </div>
                        <div className={styles.shortcutMeta}>
                          {t("wsShortcutBookMeta")}
                        </div>
                      </div>
                      <span className={styles.shortcutArrow} aria-hidden="true">
                        →
                      </span>
                    </Link>

                    <Link
                      href="/board-questions?tab=charts"
                      className={styles.shortcutRow}
                    >
                      <div>
                        <div className={styles.shortcutTitle}>
                          {t("wsShortcutChartsTitle")}
                        </div>
                        <div className={styles.shortcutMeta}>
                          {t("wsShortcutChartsMeta")}
                        </div>
                      </div>
                      <span className={styles.shortcutArrow} aria-hidden="true">
                        →
                      </span>
                    </Link>

                    <Link
                      href="/board-questions?tab=admission"
                      className={styles.shortcutRow}
                    >
                      <div>
                        <div className={styles.shortcutTitle}>
                          {t("wsShortcutAdmTitle")}
                        </div>
                        <div className={styles.shortcutMeta}>
                          {t("wsShortcutAdmMeta")}
                        </div>
                      </div>
                      <span className={styles.shortcutArrow} aria-hidden="true">
                        →
                      </span>
                    </Link>

                    <Link
                      href="/board-questions?tab=hsc"
                      className={styles.shortcutRow}
                    >
                      <div>
                        <div className={styles.shortcutTitle}>
                          {t("wsShortcutHscTitle")}
                        </div>
                        <div className={styles.shortcutMeta}>
                          {t("wsShortcutHscMeta")}
                        </div>
                      </div>
                      <span className={styles.shortcutArrow} aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </>
                )}

                <Link href="/study" className={styles.shortcutRow}>
                  <div>
                    <div className={styles.shortcutTitle}>
                      {t("wsShortcutMcqTitle")}
                    </div>
                    <div className={styles.shortcutMeta}>
                      {t("wsShortcutMcqMeta")}
                    </div>
                  </div>
                  <span className={styles.shortcutArrow} aria-hidden="true">
                    →
                  </span>
                </Link>
              </div>
            </div>

            <div className={`paper-card ${styles.orderCard}`}>
              {latestOrder ? (
                <>
                  <div className={styles.panelHeader} style={{ marginBottom: 8 }}>
                    <h2 className={styles.panelTitle}>
                      {t("wsRecentOrderTitle")}
                    </h2>
                    <Link href="/orders" className={styles.panelMoreLink}>
                      {t("wsTrackOrders")}
                    </Link>
                  </div>
                  <div className={styles.orderSummaryRow}>
                    <strong className="mono" style={{ fontSize: "0.9rem" }}>
                      {latestOrder.orderCode}
                    </strong>
                    <span
                      className={orderStatusBadgeClass(
                        formatOrderStatusMeta(latestOrder.status).tone
                      )}
                    >
                      {formatOrderStatusMeta(latestOrder.status).label}
                    </span>
                  </div>
                  <div className={styles.orderMetaLine}>
                    {latestOrder.deckTitle} · {latestOrder.cardCount}{" "}
                    {t("cardsCount")} · ৳{latestOrder.totalBdt}
                  </div>
                </>
              ) : (
                <div className={styles.orderEmptyRow}>
                  <span style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                    {t("wsOrderCtaHint")}
                  </span>
                  <Link href="/order" className="btn btn-secondary btn-sm">
                    {t("wsOrderCtaBtn")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Band 3: Flashcard Studio & Live A4 Workbench */}
        <LazySection
          id="studio-workbench"
          forceMount={studioForceMount}
          rootMargin="280px 0px"
          fallback={<StudioSectionSkeleton />}
        >
          <FlashcardStudioWorkbench
            sectionId=""
            singleInputRef={singleInputRef}
            externalStatusMsg={studioStatusMsg}
            onDeckSaved={() => {
              loadWorkspaceData();
              setProgressRefreshKey((k) => k + 1);
            }}
            sectionClassName={styles.studioWrap}
          />
        </LazySection>

        {/* Band 4: 1-Click Ready-Made HSC Packs */}
        <section className={styles.packsWrap}>
          <LazySection
            rootMargin="240px 0px"
            fallback={
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
                  gap: 18,
                }}
              >
                {[0, 1, 2, 3].map((i) => (
                  <PackCardSkeleton key={i} />
                ))}
              </div>
            }
          >
            <ReadyPacksSection mode="featured" />
          </LazySection>
        </section>
      </div>
    </>
  );
}
