"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { ReadyPacksSection } from "@/components/ReadyPacksSection";
import { HeroCardShowcase } from "@/components/HeroCardShowcase";
import { ScrollReveal, AnimatedStatNumber } from "@/components/HomeMotion";
import { SignedInWorkspace } from "@/components/SignedInWorkspace";
import { LazySection } from "@/components/ProgressiveLoad";
import {
  EditorialSectionSkeleton,
  PackCardSkeleton,
  StudioSectionSkeleton,
} from "@/components/Skeletons";
import { ClientFlashcard } from "@/lib/types";
import { DEFAULT_PRICING_CONFIG, toPricingConfig } from "@/lib/pricing";

import styles from "./page.module.css";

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

function HomeAuthLoadingShell() {
  return (
    <div className="container page-shell">
      <div
        className="paper-card"
        style={{ padding: 28, display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div className="skeleton-block" style={{ width: 190, height: 14 }} />
        <div className="skeleton-block" style={{ width: "48%", height: 34 }} />
        <div className="skeleton-block" style={{ width: "68%", height: 18 }} />
        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <div className="skeleton-block skeleton-pill" style={{ width: 140, height: 36 }} />
          <div className="skeleton-block skeleton-pill" style={{ width: 120, height: 36 }} />
          <div className="skeleton-block skeleton-pill" style={{ width: 120, height: 36 }} />
        </div>
      </div>
    </div>
  );
}

export default function StudioHomePage() {
  const {
    lang,
    t,
    user,
    authLoading,
    hasAuthHint,
    settings,
    addCardsToStudio,
  } = useApp();

  const [heroStatusMsg, setHeroStatusMsg] = useState("");
  const [studioForceMount, setStudioForceMount] = useState(false);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  const pricingConfig = useMemo(
    () => (settings ? toPricingConfig(settings) : DEFAULT_PRICING_CONFIG),
    [settings]
  );

  const showBookAndQBank = Boolean(settings?.bookPublished || user?.role === "ADMIN");

  const ecosystemItems = useMemo(() => {
    const all = [
      ...(showBookAndQBank
        ? [
            {
              num: "01",
              href: "/book",
              meta: t("homeEco1Meta"),
              title: t("homeEco1Title"),
              desc: t("homeEco1Desc"),
              cta: t("homeEco1Cta"),
            },
            {
              num: "02",
              href: "/board-questions",
              meta: t("homeEco2Meta"),
              title: t("homeEco2Title"),
              desc: t("homeEco2Desc"),
              cta: t("homeEco2Cta"),
            },
          ]
        : []),
      {
        num: showBookAndQBank ? "03" : "01",
        href: "/study",
        meta: t("homeEco3Meta"),
        title: t("homeEco3Title"),
        desc: t("homeEco3Desc"),
        cta: t("homeEco3Cta"),
      },
      {
        num: showBookAndQBank ? "04" : "02",
        href: "/packs",
        meta: t("homeEco4Meta"),
        title: t("homeEco4Title"),
        desc: t("homeEco4Desc"),
        cta: t("homeEco4Cta"),
      },
    ];
    return all;
  }, [showBookAndQBank, t]);

  // Dedicated separate UI for signed-in users
  if (user) {
    return <SignedInWorkspace />;
  }

  // Only show full-page auth shell when an auth session hint exists
  if (authLoading && hasAuthHint) {
    return <HomeAuthLoadingShell />;
  }

  function scrollToStudio() {
    setStudioForceMount(true);
    const el = document.getElementById("studio-workbench");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => singleInputRef.current?.focus(), 420);
    }
  }

  function handleHeroAddCard(card: Omit<ClientFlashcard, "id">) {
    setStudioForceMount(true);
    addCardsToStudio([card]);
    setHeroStatusMsg(
      lang === "bn"
        ? `“${card.word}” ফ্ল্যাশকার্ড স্টুডিওতে যুক্ত হয়েছে!`
        : `Added "${card.word}" to Flashcard Studio!`
    );
    const el = document.getElementById("studio-workbench");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <>
      {/* Band 1: Full-Bleed Editorial Split Hero (Guest View) */}
      <section className={styles.heroBand}>
        <div className="container">
          <div className={styles.heroGrid}>
            <div className={styles.heroLeft}>
              <div className={styles.heroEyebrow}>
                <span className={styles.eyebrowRule} aria-hidden="true" />
                <span>{t("homeEyebrow")}</span>
              </div>

              <h1 className={styles.heroTitle}>
                {t("homeHeroHeadlinePrefix")}
                <span className={styles.heroAccentWord}>{t("homeHeroHeadlineAccent")}</span>
              </h1>

              <p className={styles.heroSub}>{t("homeHeroSubtitle")}</p>

              <div className={styles.heroCtas}>
                <button
                  type="button"
                  id="hero-start-studio-btn"
                  className="btn btn-primary btn-lg"
                  onClick={scrollToStudio}
                >
                  {t("homeHeroPrimaryCta")}{" "}
                  <span className={styles.ctaDownArrow} aria-hidden="true">↓</span>
                </button>
                <Link
                  href="/packs"
                  id="hero-browse-packs-btn"
                  className="btn btn-secondary btn-lg"
                >
                  {t("homeHeroSecondaryCta")}
                </Link>
                {showBookAndQBank && (
                  <Link
                    href="/book"
                    id="hero-explore-book-link"
                    className={styles.heroTextLink}
                  >
                    {t("homeHeroBookLink")}{" "}
                    <span className={styles.ctaRightArrow} aria-hidden="true">→</span>
                  </Link>
                )}
              </div>

              <div className={styles.heroStatsRow}>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>
                    <AnimatedStatNumber text={t("homeStatMcqVal")} delayMs={360} />
                  </span>
                  <span className={styles.statLabel}>{t("homeStatMcqLabel")}</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>
                    <AnimatedStatNumber text={t("homeStatChartsVal")} delayMs={430} />
                  </span>
                  <span className={styles.statLabel}>{t("homeStatChartsLabel")}</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>
                    <AnimatedStatNumber text={t("homeStatBookVal")} delayMs={500} />
                  </span>
                  <span className={styles.statLabel}>{t("homeStatBookLabel")}</span>
                </div>
                <div className={styles.statCell}>
                  <span className={styles.statVal}>
                    <AnimatedStatNumber text={t("homeStatDeliveryVal")} delayMs={570} />
                  </span>
                  <span className={styles.statLabel}>{t("homeStatDeliveryLabel")}</span>
                </div>
              </div>
            </div>

            <HeroCardShowcase onAddWord={handleHeroAddCard} />
          </div>
        </div>
      </section>

      <div className="container page-shell">
        {/* Band 2: Editorial Study Ecosystem Strip */}
        <section className={styles.ecosystemSection}>
          <ScrollReveal distance="sm">
            <div className={styles.sectionHeaderRow}>
              <h2 className={styles.sectionTitle}>{t("homeEcosystemHeading")}</h2>
            </div>
          </ScrollReveal>

          <div
            className={`${styles.ecosystemGrid} ${
              ecosystemItems.length <= 2 ? styles.ecosystemGridTwo : ""
            }`}
          >
            {ecosystemItems.map((item, idx) => (
              <ScrollReveal
                key={item.href}
                delayMs={idx * 75}
                distance="md"
                className={styles.gridRevealItem}
              >
                <Link href={item.href} className={styles.ecoCard}>
                  <div className={styles.ecoTop}>
                    <span className={styles.ecoNum}>{item.num}</span>
                    <span className={styles.ecoMeta}>{item.meta}</span>
                  </div>
                  <h3 className={styles.ecoTitle}>{item.title}</h3>
                  <p className={styles.ecoDesc}>{item.desc}</p>
                  <span className={styles.ecoCta}>
                    {item.cta} <span className={styles.ecoArrow} aria-hidden="true">→</span>
                  </span>
                </Link>
              </ScrollReveal>
            ))}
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
            externalStatusMsg={heroStatusMsg}
          />
        </LazySection>

        {/* Band 4: 1-Click Ready-Made HSC Packs */}
        <section className={styles.sectionBlock}>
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
            <ScrollReveal distance="sm">
              <ReadyPacksSection mode="featured" />
            </ScrollReveal>
          </LazySection>
        </section>

        {/* Band 5: How It Works & Transparent Printed Pricing */}
        <LazySection
          rootMargin="220px 0px"
          fallback={<EditorialSectionSkeleton />}
        >
          <>
            {/* Band 5A: How EnglishCap Works */}
            <section id="how-it-works" className={styles.sectionBlock}>
              <ScrollReveal distance="sm">
                <div className={styles.sectionHeaderRow}>
                  <div>
                    <h2 className={styles.sectionTitle}>{t("howItWorksTitle")}</h2>
                    <p className={styles.sectionLead}>{t("homeHowSub")}</p>
                  </div>
                </div>
              </ScrollReveal>
              <div className={styles.stepsGrid}>
                <ScrollReveal delayMs={0} distance="md" className={styles.gridRevealItem}>
                  <div className={`paper-card ${styles.stepCard}`}>
                    <span className={styles.stepNum}>01</span>
                    <h3>{t("step1Title")}</h3>
                    <p>{t("step1Desc")}</p>
                  </div>
                </ScrollReveal>
                <ScrollReveal delayMs={95} distance="md" className={styles.gridRevealItem}>
                  <div className={`paper-card ${styles.stepCard}`}>
                    <span className={styles.stepNum}>02</span>
                    <h3>{t("step2Title")}</h3>
                    <p>{t("step2Desc")}</p>
                  </div>
                </ScrollReveal>
                <ScrollReveal delayMs={190} distance="md" className={styles.gridRevealItem}>
                  <div className={`paper-card ${styles.stepCard}`}>
                    <span className={styles.stepNum}>03</span>
                    <h3>{t("step3Title")}</h3>
                    <p>{t("step3Desc")}</p>
                  </div>
                </ScrollReveal>
              </div>
            </section>

            {/* Band 5B: Transparent Printed Pricing + Print-Shop Quality Card */}
            <section id="pricing" className={styles.sectionBlock}>
              <ScrollReveal distance="sm">
                <div className={styles.sectionHeaderRow}>
                  <div>
                    <h2 className={styles.sectionTitle}>{t("pricingTitle")}</h2>
                    <p className={styles.sectionLead}>{t("pricingSubtitle")}</p>
                  </div>
                </div>
              </ScrollReveal>

              <div className={styles.pricingGrid}>
                <ScrollReveal distance="md" delayMs={0}>
                  <div>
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
                    <p style={{ fontSize: "0.84rem", color: "var(--ink-muted)", marginTop: 10 }}>
                      {t("extraCardNote", {
                        rate: pricingConfig.extraPerCardBdt,
                        min: pricingConfig.minOrderCards,
                      })}
                    </p>
                  </div>
                </ScrollReveal>

                <ScrollReveal distance="md" delayMs={110} className={styles.gridRevealItem}>
                  <div className={`paper-card ${styles.craftCard}`}>
                    <h3 className={styles.craftTitle}>{t("homeCraftHeading")}</h3>
                    <ul className={styles.craftList}>
                      {[t("homeCraftPoint1"), t("homeCraftPoint2"), t("homeCraftPoint3")].map((pt, i) => (
                        <li key={i} className={styles.craftItem}>
                          <svg className={styles.craftCheck} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>

                    <div className={styles.deliveryStack}>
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

                    <Link href="/order" className="btn btn-accent" style={{ width: "100%" }}>
                      {t("homeCraftCta")}{" "}
                      <span className={styles.ctaRightArrow} aria-hidden="true">→</span>
                    </Link>
                  </div>
                </ScrollReveal>
              </div>
            </section>
          </>
        </LazySection>
      </div>
    </>
  );
}
