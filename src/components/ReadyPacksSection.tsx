"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { PackCategory, ReadyPackWithPricing } from "@/lib/readyPacks";
import { ClientFlashcard } from "@/lib/types";
import { PackCardSkeleton } from "@/components/Skeletons";
import styles from "./ReadyPacksSection.module.css";

interface ReadyPacksSectionProps {
  mode: "full" | "featured";
}

type ActiveAction = "order" | "studio" | "pdf";

export function ReadyPacksSection({ mode }: ReadyPacksSectionProps) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    lang,
    t,
    user,
    loadPackIntoStudio,
    openAuthModal,
    triggerPdfDownload,
    pdfDownloading,
  } = useApp();

  const [packs, setPacks] = useState<ReadyPackWithPricing[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<PackCategory>("ALL");
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState("");
  const [errorBanner, setErrorBanner] = useState("");

  const [previewPack, setPreviewPack] = useState<ReadyPackWithPricing | null>(null);
  const [wordQuery, setWordQuery] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/packs", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data?.packs)) {
          setPacks(data.packs);
        }
      })
      .catch(() => {
        if (active) setErrorBanner("Could not load ready-made packs right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!previewPack) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPreviewPack(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewPack]);

  const visiblePacks = useMemo(() => {
    if (mode === "featured") {
      return packs.filter((p) => p.featured);
    }
    if (category === "ALL") return packs;
    return packs.filter((p) => p.category === category);
  }, [packs, mode, category]);

  const previewFilteredWords = useMemo(() => {
    if (!previewPack) return [];
    const q = wordQuery.trim().toLowerCase();
    const numbered = previewPack.words.map((w, idx) => ({ num: idx + 1, word: w }));
    if (!q) return numbered;
    return numbered.filter((item) => item.word.toLowerCase().includes(q));
  }, [previewPack, wordQuery]);

  async function handlePackAction(pack: ReadyPackWithPricing, action: ActiveAction) {
    setErrorBanner("");
    setStatusBanner("");
    setLoadingKey(`${pack.slug}:${action}`);

    try {
      const res = await fetch(`/api/packs/${encodeURIComponent(pack.slug)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.cards)) {
        setErrorBanner(data?.error || "Could not load flashcard pack.");
        return;
      }

      const deckTitle = pack.titleEn;
      const loadedCards: ClientFlashcard[] = loadPackIntoStudio(deckTitle, data.cards);
      setPreviewPack(null);

      if (action === "order") {
        if (!user) {
          openAuthModal({ type: "order" });
          return;
        }
        router.push("/order");
        return;
      }

      if (action === "pdf") {
        await triggerPdfDownload("FOLD", loadedCards, deckTitle);
        return;
      }

      if (action === "studio") {
        if (pathname === "/") {
          setStatusBanner(
            lang === "bn"
              ? `“${pack.titleBn}” (${loadedCards.length}টি কার্ড) স্টুডিওতে লোড হয়েছে!`
              : `Loaded "${pack.titleEn}" (${loadedCards.length} cards) into Flashcard Studio!`
          );
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          router.push("/");
        }
      }
    } catch {
      setErrorBanner("Network error while loading flashcard pack.");
    } finally {
      setLoadingKey(null);
    }
  }

  const categories: Array<{ id: PackCategory; label: string }> = [
    { id: "ALL", label: t("packFilterAll") },
    { id: "BOARD_EXAM", label: t("packFilterBoard") },
    { id: "TEXTBOOK", label: t("packFilterTextbook") },
    { id: "QUICK", label: t("packFilterQuick") },
  ];

  return (
    <div>
      {mode === "featured" && (
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>{t("packsHomeTitle")}</h2>
            <p className={styles.sectionSub}>{t("packsHomeSubtitle")}</p>
          </div>
          <Link href="/packs" className="btn btn-secondary btn-sm">
            {t("viewAllPacks")}
          </Link>
        </div>
      )}

      {mode === "full" && (
        <div className={styles.filterRow} role="tablist" aria-label="Pack Categories">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`btn btn-sm ${category === cat.id ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {statusBanner && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {statusBanner}
        </div>
      )}

      {errorBanner && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {errorBanner}
        </div>
      )}

      {loading ? (
        <div className={mode === "featured" ? styles.gridFeatured : styles.gridFull}>
          {(mode === "featured" ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5]).map((i) => (
            <PackCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className={mode === "featured" ? styles.gridFeatured : styles.gridFull}>
          {visiblePacks.map((pack, idx) => {
            const isPackBusy = loadingKey?.startsWith(`${pack.slug}:`) ?? false;
            const badgeClass =
              pack.category === "BOARD_EXAM"
                ? "badge badge-green"
                : pack.category === "TEXTBOOK"
                ? "badge badge-accent"
                : "badge";
            const remainingCount = Math.max(0, pack.cardCount - pack.sampleWords.length);

            return (
              <article
                key={pack.slug}
                className={`paper-card ${styles.packCard}`}
                id={`pack-${pack.slug}`}
                style={{ "--pack-idx": Math.min(idx, 5) } as React.CSSProperties}
              >
                <div className={styles.packTop}>
                  <span className={badgeClass}>
                    {lang === "bn" ? pack.badgeBn : pack.badgeEn}
                  </span>
                  <div className={styles.priceBox}>
                    <div className={styles.priceValue}>৳{pack.priceBdt}</div>
                    <div className={styles.priceDelivery}>
                      +৳{pack.deliveryInsideDhakaBdt} {lang === "bn" ? "ঢাকা" : "Dhaka"}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className={`${styles.packTitle} ${lang === "bn" ? "bn-text" : ""}`}>
                    {lang === "bn" ? pack.titleBn : pack.titleEn}
                  </h3>
                  <p className={`${styles.packSub} ${lang === "bn" ? "bn-text" : ""}`}>
                    {lang === "bn" ? pack.subtitleBn : pack.subtitleEn}
                  </p>
                </div>

                <div className={styles.statsRow}>
                  <span className="mono">{pack.cardCount} {t("cardsCount")}</span>
                  <span>·</span>
                  <span>
                    {pack.duplexSheets} {t("sheetsLabel")}
                  </span>
                  <span>·</span>
                  <span>
                    {pack.foldPages} {t("pagesLabel")}
                  </span>
                </div>

                <div className={styles.samplesWrap}>
                  {pack.sampleWords.map((w) => (
                    <span key={w} className={styles.wordChip}>
                      {w}
                    </span>
                  ))}
                  {remainingCount > 0 && (
                    <button
                      type="button"
                      className={styles.moreChipBtn}
                      onClick={() => {
                        setWordQuery("");
                        setPreviewPack(pack);
                      }}
                    >
                      +{remainingCount} {lang === "bn" ? "আরও" : "more"}
                    </button>
                  )}
                </div>

                <div className={styles.sourceNote}>
                  {lang === "bn" ? pack.sourceNoteBn : pack.sourceNoteEn}
                </div>

                <div className={styles.actionsBlock}>
                  <button
                    type="button"
                    id={`order-pack-${pack.slug}`}
                    className="btn btn-accent"
                    disabled={isPackBusy || pdfDownloading}
                    onClick={() => handlePackAction(pack, "order")}
                  >
                    {loadingKey === `${pack.slug}:order`
                      ? t("packLoadingBtn")
                      : `${t("packOrderBtn")} · ৳${pack.priceBdt}`}
                  </button>

                  <div className={styles.secondaryActions}>
                    <button
                      type="button"
                      id={`studio-pack-${pack.slug}`}
                      className="btn btn-primary btn-sm"
                      disabled={isPackBusy || pdfDownloading}
                      onClick={() => handlePackAction(pack, "studio")}
                    >
                      {loadingKey === `${pack.slug}:studio` ? "..." : t("packOpenStudioBtn")}
                    </button>

                    <button
                      type="button"
                      id={`pdf-pack-${pack.slug}`}
                      className="btn btn-secondary btn-sm"
                      disabled={isPackBusy || pdfDownloading}
                      onClick={() => handlePackAction(pack, "pdf")}
                    >
                      {loadingKey === `${pack.slug}:pdf` ? "..." : t("packPdfBtn")}
                    </button>

                    <button
                      type="button"
                      id={`preview-pack-${pack.slug}`}
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setWordQuery("");
                        setPreviewPack(pack);
                      }}
                    >
                      {t("packPreviewWords")}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preview Words Modal */}
      {previewPack && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={previewPack.titleEn}
          onClick={() => setPreviewPack(null)}
        >
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
                  <span className="badge badge-green">
                    {lang === "bn" ? previewPack.badgeBn : previewPack.badgeEn}
                  </span>
                  <span className="badge mono">
                    {previewPack.cardCount} {t("cardsCount")} · ৳{previewPack.priceBdt}
                  </span>
                </div>
                <h3 style={{ fontSize: "1.18rem", fontWeight: 800 }}>
                  {lang === "bn" ? previewPack.titleBn : previewPack.titleEn}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Close preview"
                onClick={() => setPreviewPack(null)}
              >
                ✕
              </button>
            </div>

            <div className={styles.modalBody}>
              <input
                className="input"
                value={wordQuery}
                onChange={(e) => setWordQuery(e.target.value)}
                placeholder={
                  lang === "bn"
                    ? `${previewPack.cardCount}টি শব্দের মধ্যে খুঁজুন...`
                    : `Filter ${previewPack.cardCount} words in this pack...`
                }
              />

              <div className={styles.modalWordsGrid}>
                {previewFilteredWords.map((item) => (
                  <div key={item.word} className={styles.modalWordItem}>
                    <span className="mono" style={{ color: "var(--ink-subtle)", fontSize: "0.76rem" }}>
                      {item.num}.
                    </span>
                    <span>{item.word}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.modalFoot}>
              <span style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                {previewFilteredWords.length} / {previewPack.cardCount} {t("cardsCount")}
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={loadingKey !== null}
                  onClick={() => handlePackAction(previewPack, "studio")}
                >
                  {t("packOpenStudioBtn")}
                </button>
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  disabled={loadingKey !== null}
                  onClick={() => handlePackAction(previewPack, "order")}
                >
                  {t("packOrderBtn")} · ৳{previewPack.priceBdt}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
