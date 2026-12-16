"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { MasterChartType } from "@/lib/masterChartEnricher";
import {
  buildMasterChartFilename,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
} from "@/lib/pdfLayout";
import {
  ADMISSION_SESSION_OPTIONS,
  ADMISSION_UNIVERSITY_OPTIONS,
  DEFAULT_PRINT_STYLE_OPTIONS,
  derivePaperToneFromHex,
  HSC_BOARD_OPTIONS,
  HSC_BOARD_YEAR_OPTIONS,
  LETTER_RANGE_OPTIONS,
  MasterChartFontScale,
  MasterChartHighlightStyle,
  MasterChartMarginPreset,
  MasterChartPracticeMode,
  MasterChartPrintTheme,
  MasterChartRowDensity,
  PRINT_ACCENT_PRESETS,
  PRINT_THEME_OPTIONS,
  RECENT_10_SESSIONS,
  RECENT_5_SESSIONS,
} from "@/lib/masterChartPrintConfig";
import styles from "./MasterChartPrintModal.module.css";

interface MasterChartCountsLike {
  SYN_ANT_A: number;
  SYN_ANT_B: number;
  SYN_ANT_BOARD: number;
  SYN_ANT_TOTAL: number;
  SPELLING_A: number;
  SPELLING_B: number;
  PREPOSITION_A: number;
  total: number;
}

interface MasterChartPrintModalProps {
  open: boolean;
  onClose: () => void;
  activeChartType: MasterChartType;
  activePart: "ALL" | "A" | "B" | "BOARD";
  searchQuery: string;
  counts: MasterChartCountsLike;
}

type AdvancedTab = "exam" | "range" | "layout";

function toggleInList(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

export function MasterChartPrintModal({
  open,
  onClose,
  activeChartType,
  activePart,
  searchQuery,
  counts,
}: MasterChartPrintModalProps) {
  const { t, lang } = useApp();
  const isBn = lang === "bn";

  // Default (quick) controls
  const [scope, setScope] = useState<MasterChartPrintScope>(activeChartType);
  const [part, setPart] = useState<"ALL" | "A" | "B" | "BOARD">(activePart);
  const [orientation, setOrientation] = useState<MasterChartPrintOrientation>(
    activeChartType === "SYN_ANT" ? "landscape" : "portrait"
  );
  const [theme, setTheme] = useState<MasterChartPrintTheme>(
    DEFAULT_PRINT_STYLE_OPTIONS.theme
  );
  const [accentColor, setAccentColor] = useState<string>("");
  const [useSearchFilter, setUseSearchFilter] = useState(
    Boolean(searchQuery.trim())
  );

  // Advanced panel toggle & active sub-tab
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [advTab, setAdvTab] = useState<AdvancedTab>("exam");

  // Advanced exam & session filters
  const [universities, setUniversities] = useState<string[]>([]);
  const [sessions, setSessions] = useState<string[]>([]);
  const [boards, setBoards] = useState<string[]>([]);
  const [boardYears, setBoardYears] = useState<string[]>([]);

  // Advanced range & quantity filters
  const [letterRange, setLetterRange] = useState<string>("");
  const [fromRow, setFromRow] = useState<string>("");
  const [toRow, setToRow] = useState<string>("");
  const [customTitle, setCustomTitle] = useState<string>("");

  // Advanced print layout & paper grading controls
  const [highlightStyle, setHighlightStyle] =
    useState<MasterChartHighlightStyle>(
      DEFAULT_PRINT_STYLE_OPTIONS.highlightStyle
    );
  const [fontScale, setFontScale] = useState<MasterChartFontScale>(
    DEFAULT_PRINT_STYLE_OPTIONS.fontScale
  );
  const [density, setDensity] = useState<MasterChartRowDensity>(
    DEFAULT_PRINT_STYLE_OPTIONS.density
  );
  const [marginPreset, setMarginPreset] = useState<MasterChartMarginPreset>(
    DEFAULT_PRINT_STYLE_OPTIONS.marginPreset
  );
  const [showRowNum, setShowRowNum] = useState(
    DEFAULT_PRINT_STYLE_OPTIONS.showRowNum
  );
  const [showSynonyms, setShowSynonyms] = useState(true);
  const [showAntonyms, setShowAntonyms] = useState(true);
  const [showBangla, setShowBangla] = useState(true);
  const [showInlineBadges, setShowInlineBadges] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [zebraRows, setZebraRows] = useState(true);
  const [practiceMode, setPracticeMode] =
    useState<MasterChartPracticeMode>("none");

  // Live count / download state
  const [liveMeta, setLiveMeta] = useState<{
    totalCount: number;
    estimatedPages: number;
  } | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setScope(activeChartType);
    setPart(activeChartType === "PREPOSITION" ? "ALL" : activePart);
    setOrientation(activeChartType === "SYN_ANT" ? "landscape" : "portrait");
    setUseSearchFilter(Boolean(searchQuery.trim()));
    setErrorMsg("");
  }, [open, activeChartType, activePart, searchQuery]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  function handleScopeSelect(nextScope: MasterChartPrintScope) {
    setScope(nextScope);
    setErrorMsg("");
    if (nextScope === "ALL" || nextScope === "PREPOSITION") {
      setPart("ALL");
    } else if (nextScope !== "SYN_ANT" && part === "BOARD") {
      setPart("ALL");
    }
    setOrientation(
      nextScope === "SYN_ANT" || nextScope === "ALL" ? "landscape" : "portrait"
    );
  }

  function resetAdvanced() {
    setUniversities([]);
    setSessions([]);
    setBoards([]);
    setBoardYears([]);
    setLetterRange("");
    setFromRow("");
    setToRow("");
    setCustomTitle("");
    setHighlightStyle(DEFAULT_PRINT_STYLE_OPTIONS.highlightStyle);
    setFontScale(DEFAULT_PRINT_STYLE_OPTIONS.fontScale);
    setDensity(DEFAULT_PRINT_STYLE_OPTIONS.density);
    setMarginPreset(DEFAULT_PRINT_STYLE_OPTIONS.marginPreset);
    setShowRowNum(theme !== "study_cards");
    setShowSynonyms(true);
    setShowAntonyms(true);
    setShowBangla(true);
    setShowInlineBadges(true);
    setShowLegend(true);
    setZebraRows(true);
    setPracticeMode("none");
    setAccentColor("");
    setErrorMsg("");
  }

  const defaultRowNumForTheme = theme !== "study_cards";

  const activeAdvancedCount = useMemo(() => {
    let n = 0;
    if (universities.length > 0) n += 1;
    if (sessions.length > 0) n += 1;
    if (boards.length > 0) n += 1;
    if (boardYears.length > 0) n += 1;
    if (letterRange) n += 1;
    if (fromRow.trim() || toRow.trim()) n += 1;
    if (customTitle.trim()) n += 1;
    if (highlightStyle !== DEFAULT_PRINT_STYLE_OPTIONS.highlightStyle) n += 1;
    if (fontScale !== DEFAULT_PRINT_STYLE_OPTIONS.fontScale) n += 1;
    if (density !== DEFAULT_PRINT_STYLE_OPTIONS.density) n += 1;
    if (marginPreset !== DEFAULT_PRINT_STYLE_OPTIONS.marginPreset) n += 1;
    if (
      showRowNum !== defaultRowNumForTheme ||
      !showSynonyms ||
      !showAntonyms ||
      !showBangla
    ) {
      n += 1;
    }
    if (!showInlineBadges || !showLegend || !zebraRows) n += 1;
    if (practiceMode !== "none") n += 1;
    return n;
  }, [
    universities,
    sessions,
    boards,
    boardYears,
    letterRange,
    fromRow,
    toRow,
    customTitle,
    highlightStyle,
    fontScale,
    density,
    marginPreset,
    showRowNum,
    defaultRowNumForTheme,
    showSynonyms,
    showAntonyms,
    showBangla,
    showInlineBadges,
    showLegend,
    zebraRows,
    practiceMode,
  ]);

  const fallbackRows = useMemo(() => {
    if (scope === "ALL") return counts.total || 757;
    if (scope === "SYN_ANT") {
      if (part === "A") return counts.SYN_ANT_A;
      if (part === "B") return counts.SYN_ANT_B;
      if (part === "BOARD") return counts.SYN_ANT_BOARD;
      return counts.SYN_ANT_TOTAL || counts.SYN_ANT_A + counts.SYN_ANT_B;
    }
    if (scope === "SPELLING") {
      if (part === "A") return counts.SPELLING_A;
      if (part === "B") return counts.SPELLING_B;
      return counts.SPELLING_A + counts.SPELLING_B;
    }
    return counts.PREPOSITION_A;
  }, [scope, part, counts]);

  const queryParamsString = useMemo(() => {
    const params = new URLSearchParams();
    params.set("chart", scope);
    if (scope !== "ALL" && scope !== "PREPOSITION" && part !== "ALL") {
      params.set("part", part);
    }
    if (useSearchFilter && searchQuery.trim()) {
      params.set("q", searchQuery.trim().slice(0, 60));
    }
    params.set("orientation", orientation);
    params.set("theme", theme);
    if (accentColor && theme !== "bw") {
      params.set("accent", accentColor.replace(/^#/, ""));
    }
    if (highlightStyle !== "subtle") params.set("highlight", highlightStyle);
    if (fontScale !== "standard") params.set("font", fontScale);
    if (density !== "comfortable") params.set("density", density);
    if (marginPreset !== "standard") params.set("margin", marginPreset);

    if (universities.length > 0) params.set("uni", universities.join(","));
    if (sessions.length > 0) params.set("session", sessions.join(","));
    if (boards.length > 0) params.set("board", boards.join(","));
    if (boardYears.length > 0) params.set("boardYear", boardYears.join(","));
    if (letterRange) params.set("letters", letterRange);
    if (fromRow.trim()) params.set("from", fromRow.trim());
    if (toRow.trim()) params.set("to", toRow.trim());
    if (customTitle.trim()) params.set("title", customTitle.trim().slice(0, 80));

    if (showRowNum !== defaultRowNumForTheme) {
      params.set("showNum", showRowNum ? "1" : "0");
    }
    if (!showSynonyms) params.set("showSyn", "0");
    if (!showAntonyms) params.set("showAnt", "0");
    if (!showBangla) params.set("showBn", "0");
    if (!showInlineBadges) params.set("showInlineBadges", "0");
    if (!showLegend) params.set("showLegend", "0");
    if (!zebraRows) params.set("zebra", "0");
    if (practiceMode !== "none") params.set("practice", practiceMode);

    return params.toString();
  }, [
    scope,
    part,
    useSearchFilter,
    searchQuery,
    orientation,
    theme,
    accentColor,
    highlightStyle,
    fontScale,
    density,
    marginPreset,
    universities,
    sessions,
    boards,
    boardYears,
    letterRange,
    fromRow,
    toRow,
    customTitle,
    showRowNum,
    defaultRowNumForTheme,
    showSynonyms,
    showAntonyms,
    showBangla,
    showInlineBadges,
    showLegend,
    zebraRows,
    practiceMode,
  ]);

  // Fetch exact live row & page count whenever modal is open and params change
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingMeta(true);
      try {
        const res = await fetch(
          `/api/master-charts/pdf?${queryParamsString}&format=meta`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && typeof data.totalCount === "number") {
          setLiveMeta({
            totalCount: data.totalCount,
            estimatedPages: data.estimatedPages || 0,
          });
        }
      } catch {
        // fallback to client estimate silently
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, queryParamsString]);

  const displayedRowCount = liveMeta ? liveMeta.totalCount : fallbackRows;
  const displayedPages = liveMeta ? liveMeta.estimatedPages : null;
  const isZeroMatch = liveMeta !== null && liveMeta.totalCount === 0;

  const activeThemeObj =
    PRINT_THEME_OPTIONS.find((item) => item.id === theme) ||
    PRINT_THEME_OPTIONS[0];

  async function handleDownloadPdf() {
    if (isZeroMatch) return;
    setDownloading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/master-charts/pdf?${queryParamsString}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Could not generate PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildMasterChartFilename(scope, part, orientation);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("Network error while generating Master Chart PDF.");
    } finally {
      setDownloading(false);
    }
  }

  function handleOpenPrintPreview() {
    if (isZeroMatch) return;
    setErrorMsg("");
    window.open(
      `/api/master-charts/pdf?${queryParamsString}&format=html&autoprint=1`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="master-chart-print-modal-title"
    >
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.headerRow}>
          <div>
            <h2 id="master-chart-print-modal-title" className={styles.title}>
              {t("chartPrintModalTitle")}
            </h2>
            <p className={styles.subtitle}>
              {isBn
                ? "খাতায় ও কাগজে পড়ার উপযোগী কালার গ্রেডিংসহ A4 PDF তৈরি করুন — অথবা অ্যাডভান্সড অপশন দিয়ে ইচ্ছেমতো কাস্টমাইজ করুন।"
                : "Paper-calibrated A4 print themes ready by default, or open Advanced Customize to filter universities, sessions, boards, ranges, and layout."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Close print dialog"
          >
            ✕
          </button>
        </div>

        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

        {/* 1. Chart Section */}
        <div className={styles.fieldSection}>
          <span className={styles.fieldHeading}>{t("chartPrintScopeLabel")}</span>
          <div className={styles.pillGrid}>
            <button
              type="button"
              id="print-scope-syn-ant"
              className={`${styles.choiceBtn} ${
                scope === "SYN_ANT" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => handleScopeSelect("SYN_ANT")}
            >
              <span>{t("chartSynAnt")}</span>
              <span className="mono">{counts.SYN_ANT_TOTAL || 649}</span>
            </button>
            <button
              type="button"
              id="print-scope-spelling"
              className={`${styles.choiceBtn} ${
                scope === "SPELLING" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => handleScopeSelect("SPELLING")}
            >
              <span>{t("chartSpelling")}</span>
              <span className="mono">{counts.SPELLING_A + counts.SPELLING_B}</span>
            </button>
            <button
              type="button"
              id="print-scope-preposition"
              className={`${styles.choiceBtn} ${
                scope === "PREPOSITION" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => handleScopeSelect("PREPOSITION")}
            >
              <span>{t("chartPrepositions")}</span>
              <span className="mono">{counts.PREPOSITION_A}</span>
            </button>
            <button
              type="button"
              id="print-scope-all"
              className={`${styles.choiceBtn} ${
                scope === "ALL" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => handleScopeSelect("ALL")}
            >
              <span>{t("chartPrintScopeAllCharts")}</span>
              <span className="mono">{counts.total || 757}</span>
            </button>
          </div>
        </div>

        {/* 2. Quick Part Filter */}
        {(scope === "SYN_ANT" || scope === "SPELLING") && (
          <div className={styles.fieldSection}>
            <span className={styles.fieldHeading}>
              {isBn ? "পার্ট ফিল্টার" : "Part Filter"}
            </span>
            <div className={styles.pillRowWrap}>
              <button
                type="button"
                id="print-part-all"
                className={`${styles.partChip} ${
                  part === "ALL" ? styles.partChipActive : ""
                }`}
                onClick={() => setPart("ALL")}
              >
                {t("chartPartAll")}
              </button>
              <button
                type="button"
                id="print-part-a"
                className={`${styles.partChip} ${
                  part === "A" ? styles.partChipActive : ""
                }`}
                onClick={() => setPart("A")}
              >
                {t("chartPartA")} (
                {scope === "SYN_ANT" ? counts.SYN_ANT_A : counts.SPELLING_A})
              </button>
              <button
                type="button"
                id="print-part-b"
                className={`${styles.partChip} ${
                  part === "B" ? styles.partChipActive : ""
                }`}
                onClick={() => setPart("B")}
              >
                {t("chartPartB")} (
                {scope === "SYN_ANT" ? counts.SYN_ANT_B : counts.SPELLING_B})
              </button>
              {scope === "SYN_ANT" && (
                <button
                  type="button"
                  id="print-part-board"
                  className={`${styles.partChip} ${
                    part === "BOARD" ? styles.partChipActive : ""
                  }`}
                  onClick={() => setPart("BOARD")}
                >
                  {t("chartPartBoard")} ({counts.SYN_ANT_BOARD})
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. Paper Orientation */}
        <div className={styles.fieldSection}>
          <span className={styles.fieldHeading}>{t("chartPrintOrientLabel")}</span>
          <div className={styles.pillGrid}>
            <button
              type="button"
              id="print-orient-landscape"
              className={`${styles.choiceBtn} ${
                orientation === "landscape" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => setOrientation("landscape")}
            >
              <span>{t("chartPrintLandscape")}</span>
            </button>
            <button
              type="button"
              id="print-orient-portrait"
              className={`${styles.choiceBtn} ${
                orientation === "portrait" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => setOrientation("portrait")}
            >
              <span>{t("chartPrintPortrait")}</span>
            </button>
          </div>
        </div>

        {/* 4. Paper-Calibrated Print Color Grading Picker */}
        <div className={styles.fieldSection}>
          <span className={styles.fieldHeading}>
            {isBn
              ? "প্রিন্ট কালার গ্রেডিং (কাগজে পড়ার উপযোগী)"
              : "Print Paper Color Palette"}
          </span>
          <div className={styles.themeGrid}>
            {PRINT_THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                id={`print-theme-${opt.id}`}
                className={`${styles.themeCard} ${
                  theme === opt.id ? styles.themeCardActive : ""
                }`}
                onClick={() => {
                  setTheme(opt.id);
                  setShowRowNum(opt.id !== "study_cards");
                  if (opt.id === "bw") setAccentColor("");
                }}
              >
                <div className={styles.swatchRow}>
                  {opt.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className={styles.swatchDot}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className={styles.themeName}>
                  {isBn ? opt.nameBn : opt.nameEn}
                </span>
              </button>
            ))}
          </div>

          {/* Direct Word Highlight & Header Accent Color Selector + Live Paper Sample */}
          {(() => {
            const isStudyCards = theme === "study_cards";
            const cardsHeadBg = accentColor || "#2147A8";
            const sampleTone =
              theme === "bw"
                ? { bg: "#EFEFEF", border: "#222222", ink: "#111111" }
                : accentColor
                  ? derivePaperToneFromHex(accentColor, highlightStyle === "vivid")
                  : {
                      bg: activeThemeObj.swatches[0],
                      border: activeThemeObj.swatches[2],
                      ink: activeThemeObj.swatches[1],
                    };
            return (
              <div className={styles.accentBar}>
                <div className={styles.accentSwatches}>
                  {PRINT_ACCENT_PRESETS.map((preset) => {
                    if (!preset.hex) {
                      const active = !accentColor;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          id="print-accent-auto"
                          className={`${styles.accentAutoBtn} ${
                            active ? styles.accentAutoBtnActive : ""
                          }`}
                          onClick={() => setAccentColor("")}
                        >
                          {isBn ? preset.labelBn : preset.labelEn}
                        </button>
                      );
                    }
                    const active =
                      accentColor.toUpperCase() === preset.hex.toUpperCase() &&
                      theme !== "bw";
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        id={`print-accent-${preset.id}`}
                        title={isBn ? preset.labelBn : preset.labelEn}
                        aria-label={isBn ? preset.labelBn : preset.labelEn}
                        className={`${styles.accentDotBtn} ${
                          active ? styles.accentDotBtnActive : ""
                        }`}
                        style={{ backgroundColor: preset.hex }}
                        onClick={() => {
                          if (theme === "bw") setTheme("study_cards");
                          setAccentColor(preset.hex);
                        }}
                      />
                    );
                  })}
                  <label
                    className={styles.customColorLabel}
                    title={isBn ? "নিজের পছন্দমতো কালার" : "Pick any custom color"}
                  >
                    <input
                      type="color"
                      id="print-accent-custom"
                      className={styles.customColorInput}
                      value={accentColor || activeThemeObj.swatches[0]}
                      onChange={(e) => {
                        if (theme === "bw") setTheme("study_cards");
                        setAccentColor(e.target.value.toUpperCase());
                      }}
                    />
                    <span>{isBn ? "কাস্টম" : "Custom"}</span>
                  </label>
                </div>

                {/* Live white-paper preview of WORD header + Abjure highlight */}
                <div
                  className={styles.paperSampleBox}
                  aria-label="Live paper color preview"
                >
                  {isStudyCards ? (
                    <>
                      <span
                        className={styles.paperSampleHead}
                        style={{
                          backgroundColor: cardsHeadBg,
                          color: "#FFFFFF",
                        }}
                      >
                        WORD
                      </span>
                      <span
                        className={styles.paperSampleWord}
                        style={{
                          color: "#C8232C",
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #D4DFEC",
                          borderLeft: "3px solid #C8232C",
                        }}
                      >
                        Abjure
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        className={styles.paperSampleHead}
                        style={{
                          backgroundColor: sampleTone.bg,
                          color: sampleTone.ink,
                          borderBottom: `2px solid ${sampleTone.ink}`,
                        }}
                      >
                        WORD
                      </span>
                      <span
                        className={styles.paperSampleWord}
                        style={
                          highlightStyle === "none"
                            ? { color: sampleTone.ink }
                            : {
                                backgroundColor: sampleTone.bg,
                                color: sampleTone.ink,
                                border: `1px solid ${sampleTone.border}`,
                              }
                        }
                      >
                        Abjure
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          <p className={styles.themeDesc}>
            {isBn ? activeThemeObj.descBn : activeThemeObj.descEn}
          </p>
        </div>

        {/* 5. Expandable Advanced Customize Drawer */}
        <div className={styles.fieldSection}>
          <button
            type="button"
            id="print-advanced-toggle"
            className={styles.advancedToggleBar}
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <span className={styles.advancedToggleLeft}>
              <span>
                {isBn
                  ? "অ্যাডভান্সড কাস্টমাইজ (অ্যাডমিশন, সেশন, বোর্ড, কতটুকু ও লেআউট)"
                  : "Advanced Customize (University, Session, Board, Range & Layout)"}
              </span>
              {activeAdvancedCount > 0 && (
                <span className={styles.advancedBadge}>
                  {isBn
                    ? `${activeAdvancedCount}টি পরিবর্তন সক্রিয়`
                    : `${activeAdvancedCount} active`}
                </span>
              )}
            </span>
            <span>{showAdvanced ? "▲" : "▼"}</span>
          </button>

          {showAdvanced && (
            <div className={styles.advancedPanel} id="print-advanced-panel">
              <div className={styles.advTabBar} role="tablist">
                <button
                  type="button"
                  role="tab"
                  id="print-adv-tab-exam"
                  aria-selected={advTab === "exam"}
                  className={`${styles.advTabBtn} ${
                    advTab === "exam" ? styles.advTabBtnActive : ""
                  }`}
                  onClick={() => setAdvTab("exam")}
                >
                  {isBn ? "অ্যাডমিশন ও বোর্ড" : "Admission & Board"}
                </button>
                <button
                  type="button"
                  role="tab"
                  id="print-adv-tab-range"
                  aria-selected={advTab === "range"}
                  className={`${styles.advTabBtn} ${
                    advTab === "range" ? styles.advTabBtnActive : ""
                  }`}
                  onClick={() => setAdvTab("range")}
                >
                  {isBn ? "কতটুকু প্রিন্ট" : "Range & Quantity"}
                </button>
                <button
                  type="button"
                  role="tab"
                  id="print-adv-tab-layout"
                  aria-selected={advTab === "layout"}
                  className={`${styles.advTabBtn} ${
                    advTab === "layout" ? styles.advTabBtnActive : ""
                  }`}
                  onClick={() => setAdvTab("layout")}
                >
                  {isBn ? "পেপার ও লেআউট" : "Paper & Layout"}
                </button>
              </div>

              {/* TAB 1: Admission University, Session, HSC Board & Board Year */}
              {advTab === "exam" && (
                <>
                  <div className={styles.fieldSection}>
                    <div className={styles.fieldHeadingRow}>
                      <span className={styles.fieldHeading}>
                        {isBn
                          ? "অ্যাডমিশন বিশ্ববিদ্যালয় (একাধিক বাছাই করা যাবে)"
                          : "Admission University (Multi-Select)"}
                      </span>
                      {universities.length > 0 && (
                        <button
                          type="button"
                          className={styles.clearMiniBtn}
                          onClick={() => setUniversities([])}
                        >
                          {isBn ? "সব মুছুন" : "Clear"}
                        </button>
                      )}
                    </div>
                    <div className={styles.pillRowWrap}>
                      {ADMISSION_UNIVERSITY_OPTIONS.map((uni) => {
                        const active = universities.includes(uni);
                        return (
                          <button
                            key={uni}
                            type="button"
                            id={`print-uni-${uni.toLowerCase()}`}
                            className={`${styles.partChip} ${
                              active ? styles.partChipActive : ""
                            }`}
                            onClick={() =>
                              setUniversities((prev) => toggleInList(prev, uni))
                            }
                          >
                            {uni}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <div className={styles.fieldHeadingRow}>
                      <span className={styles.fieldHeading}>
                        {isBn ? "অ্যাডমিশন সেশন" : "Admission Session"}
                      </span>
                      <div className={styles.pillRowWrap}>
                        <button
                          type="button"
                          className={styles.clearMiniBtn}
                          onClick={() => setSessions(RECENT_5_SESSIONS)}
                        >
                          {isBn ? "শেষ ৫ বছর" : "Last 5 Yrs"}
                        </button>
                        <button
                          type="button"
                          className={styles.clearMiniBtn}
                          onClick={() => setSessions(RECENT_10_SESSIONS)}
                        >
                          {isBn ? "শেষ ১০ বছর" : "Last 10 Yrs"}
                        </button>
                        {sessions.length > 0 && (
                          <button
                            type="button"
                            className={styles.clearMiniBtn}
                            onClick={() => setSessions([])}
                          >
                            {isBn ? "সব" : "All"}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className={styles.sessionBox}>
                      {ADMISSION_SESSION_OPTIONS.map((ses) => {
                        const active = sessions.includes(ses);
                        return (
                          <button
                            key={ses}
                            type="button"
                            className={`${styles.partChip} ${
                              active ? styles.partChipActive : ""
                            }`}
                            onClick={() =>
                              setSessions((prev) => toggleInList(prev, ses))
                            }
                          >
                            {ses}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {scope !== "SPELLING" && scope !== "PREPOSITION" && (
                    <>
                      <div className={styles.fieldSection}>
                        <div className={styles.fieldHeadingRow}>
                          <span className={styles.fieldHeading}>
                            {isBn ? "এইচএসসি শিক্ষা বোর্ড" : "HSC Education Board"}
                          </span>
                          {boards.length > 0 && (
                            <button
                              type="button"
                              className={styles.clearMiniBtn}
                              onClick={() => setBoards([])}
                            >
                              {isBn ? "সব মুছুন" : "Clear"}
                            </button>
                          )}
                        </div>
                        <div className={styles.pillRowWrap}>
                          {HSC_BOARD_OPTIONS.map((b) => {
                            const active = boards.includes(b.code);
                            return (
                              <button
                                key={b.code}
                                type="button"
                                className={`${styles.partChip} ${
                                  active ? styles.partChipActive : ""
                                }`}
                                onClick={() =>
                                  setBoards((prev) => toggleInList(prev, b.code))
                                }
                              >
                                {isBn ? b.labelBn : b.labelEn}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className={styles.fieldSection}>
                        <div className={styles.fieldHeadingRow}>
                          <span className={styles.fieldHeading}>
                            {isBn ? "বোর্ড পরীক্ষার সাল" : "HSC Board Year"}
                          </span>
                          {boardYears.length > 0 && (
                            <button
                              type="button"
                              className={styles.clearMiniBtn}
                              onClick={() => setBoardYears([])}
                            >
                              {isBn ? "সব" : "All"}
                            </button>
                          )}
                        </div>
                        <div className={styles.pillRowWrap}>
                          {HSC_BOARD_YEAR_OPTIONS.map((yr) => {
                            const active = boardYears.includes(yr);
                            return (
                              <button
                                key={yr}
                                type="button"
                                className={`${styles.partChip} ${
                                  active ? styles.partChipActive : ""
                                }`}
                                onClick={() =>
                                  setBoardYears((prev) => toggleInList(prev, yr))
                                }
                              >
                                {yr}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* TAB 2: Range, Quantity, Alphabet, Custom Title */}
              {advTab === "range" && (
                <>
                  {scope !== "ALL" && (
                    <div className={styles.fieldSection}>
                      <span className={styles.fieldHeading}>
                        {isBn
                          ? "কতটুকু শব্দ প্রিন্ট করবেন (দ্রুত বাছাই)"
                          : "How Many Entries (Quick Presets)"}
                      </span>
                      <div className={styles.pillRowWrap}>
                        {[
                          { label: isBn ? "সবগুলো" : "All", f: "", tVal: "" },
                          { label: "1 – 50", f: "1", tVal: "50" },
                          { label: "1 – 100", f: "1", tVal: "100" },
                          { label: "101 – 200", f: "101", tVal: "200" },
                          { label: "1 – 200", f: "1", tVal: "200" },
                        ].map((preset) => {
                          const isSelected =
                            fromRow === preset.f && toRow === preset.tVal;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              className={`${styles.partChip} ${
                                isSelected ? styles.partChipActive : ""
                              }`}
                              onClick={() => {
                                setFromRow(preset.f);
                                setToRow(preset.tVal);
                              }}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className={styles.rangeRow}>
                        <label className={styles.inputGroup}>
                          <span className={styles.inputLabel}>
                            {isBn ? "শুরু (From #)" : "Start Row (From #)"}
                          </span>
                          <input
                            type="number"
                            min={1}
                            placeholder="1"
                            className={styles.textInput}
                            value={fromRow}
                            onChange={(e) => setFromRow(e.target.value)}
                          />
                        </label>
                        <label className={styles.inputGroup}>
                          <span className={styles.inputLabel}>
                            {isBn ? "শেষ (To #)" : "End Row (To #)"}
                          </span>
                          <input
                            type="number"
                            min={1}
                            placeholder={String(fallbackRows)}
                            className={styles.textInput}
                            value={toRow}
                            onChange={(e) => setToRow(e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "অক্ষর অনুযায়ী ফিল্টার (A–Z)" : "Alphabet Filter (A–Z)"}
                    </span>
                    <div className={styles.pillRowWrap}>
                      {LETTER_RANGE_OPTIONS.map((lr) => (
                        <button
                          key={lr.value || "all"}
                          type="button"
                          className={`${styles.partChip} ${
                            letterRange === lr.value ? styles.partChipActive : ""
                          }`}
                          onClick={() => setLetterRange(lr.value)}
                        >
                          {isBn ? lr.labelBn : lr.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className={styles.inputGroup}>
                    <span className={styles.fieldHeading}>
                      {isBn
                        ? "কাস্টম শিরোনাম (ঐচ্ছিক — শিট হেডারে প্রিন্ট হবে)"
                        : "Custom Sheet Title (Optional — printed in PDF header)"}
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder={
                        isBn
                          ? "যেমন: DU C-Unit রিভিশন শিট"
                          : "e.g. DU C-Unit Revision Sheet"
                      }
                      className={styles.textInput}
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                    />
                  </label>
                </>
              )}

              {/* TAB 3: Paper Grading, Font, Density, Margins, Columns & Practice Mode */}
              {advTab === "layout" && (
                <>
                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "হাইলাইট কালার গ্রেডিং" : "Highlight Color Grading"}
                    </span>
                    <div className={styles.pillGridThree}>
                      {(
                        [
                          ["subtle", isBn ? "সফট পেপার" : "Paper Subtle"],
                          ["vivid", isBn ? "হাইলাইটার পেন" : "Vivid Marker"],
                          ["none", isBn ? "প্লেইন টেক্সট" : "Plain Clean"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`${styles.choiceBtn} ${
                            highlightStyle === val ? styles.choiceBtnActive : ""
                          }`}
                          onClick={() => setHighlightStyle(val)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "ফন্টের সাইজ" : "Text Size"}
                    </span>
                    <div className={styles.pillGridThree}>
                      {(
                        [
                          ["compact", isBn ? "কম্প্যাক্ট (বেশি লাইন)" : "Compact"],
                          ["standard", isBn ? "স্ট্যান্ডার্ড" : "Standard"],
                          ["large", isBn ? "বড় ও স্পষ্ট" : "Large"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`${styles.choiceBtn} ${
                            fontScale === val ? styles.choiceBtnActive : ""
                          }`}
                          onClick={() => setFontScale(val)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "সারির দূরত্ব (Row Spacing)" : "Row Spacing"}
                    </span>
                    <div className={styles.pillGridThree}>
                      {(
                        [
                          ["tight", isBn ? "ঘন (কম পেজ)" : "Tight"],
                          ["comfortable", isBn ? "আরামদায়ক" : "Comfortable"],
                          ["spacious", isBn ? "খোলামেলা (নোটসহ)" : "Spacious"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`${styles.choiceBtn} ${
                            density === val ? styles.choiceBtnActive : ""
                          }`}
                          onClick={() => setDensity(val)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "পেজ মার্জিন" : "Page Margins"}
                    </span>
                    <div className={styles.pillGridThree}>
                      {(
                        [
                          ["narrow", isBn ? "চিকন (6mm)" : "Narrow (6mm)"],
                          ["standard", isBn ? "স্ট্যান্ডার্ড (9mm)" : "Standard (9mm)"],
                          ["binding", isBn ? "বাইন্ডিং (বামে 15mm)" : "Binding (15mm Left)"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`${styles.choiceBtn} ${
                            marginPreset === val ? styles.choiceBtnActive : ""
                          }`}
                          onClick={() => setMarginPreset(val)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn ? "কলাম ও অতিরিক্ত অপশন" : "Columns & Print Details"}
                    </span>
                    <div className={styles.pillRowWrap}>
                      <button
                        type="button"
                        className={`${styles.partChip} ${
                          showRowNum ? styles.partChipActive : ""
                        }`}
                        onClick={() => setShowRowNum((v) => !v)}
                      >
                        {showRowNum ? "✓ " : ""}#
                      </button>
                      {(scope === "SYN_ANT" || scope === "ALL") && (
                        <>
                          <button
                            type="button"
                            className={`${styles.partChip} ${
                              showSynonyms ? styles.partChipActive : ""
                            }`}
                            onClick={() => setShowSynonyms((v) => !v)}
                          >
                            {showSynonyms ? "✓ " : ""}Synonyms
                          </button>
                          <button
                            type="button"
                            className={`${styles.partChip} ${
                              showAntonyms ? styles.partChipActive : ""
                            }`}
                            onClick={() => setShowAntonyms((v) => !v)}
                          >
                            {showAntonyms ? "✓ " : ""}Antonyms
                          </button>
                        </>
                      )}
                      {scope !== "PREPOSITION" && (
                        <button
                          type="button"
                          className={`${styles.partChip} ${
                            showBangla ? styles.partChipActive : ""
                          }`}
                          onClick={() => setShowBangla((v) => !v)}
                        >
                          {showBangla ? "✓ " : ""}বাংলা অর্থ
                        </button>
                      )}
                      {(scope === "SYN_ANT" || scope === "ALL") && (
                        <button
                          type="button"
                          className={`${styles.partChip} ${
                            showInlineBadges ? styles.partChipActive : ""
                          }`}
                          onClick={() => setShowInlineBadges((v) => !v)}
                        >
                          {showInlineBadges ? "✓ " : ""}
                          {isBn ? "সাল/বোর্ড ব্যাজ" : "Inline Exam Tags"}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${styles.partChip} ${
                          showLegend ? styles.partChipActive : ""
                        }`}
                        onClick={() => setShowLegend((v) => !v)}
                      >
                        {showLegend ? "✓ " : ""}
                        {isBn ? "কালার লিজেন্ড" : "Color Legend"}
                      </button>
                      <button
                        type="button"
                        className={`${styles.partChip} ${
                          zebraRows ? styles.partChipActive : ""
                        }`}
                        onClick={() => setZebraRows((v) => !v)}
                      >
                        {zebraRows ? "✓ " : ""}
                        {isBn ? "হালকা সারি শেড" : "Row Shading"}
                      </button>
                    </div>
                  </div>

                  <div className={styles.fieldSection}>
                    <span className={styles.fieldHeading}>
                      {isBn
                        ? "প্র্যাকটিস / সেলফ-টেস্ট মোড (খাতায় লেখার জন্য)"
                        : "Practice Worksheet Mode (Self-Test Lines)"}
                    </span>
                    <div className={styles.pillGridThree}>
                      {(
                        [
                          ["none", isBn ? "পূর্ণ চার্ট (ডিফল্ট)" : "Full Study Sheet"],
                          ["blank_bangla", isBn ? "বাংলা অর্থ ফাঁকা" : "Blank Bangla"],
                          ["blank_syn_ant", isBn ? "Syn ও Ant ফাঁকা" : "Blank Syn/Ant"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`${styles.choiceBtn} ${
                            practiceMode === val ? styles.choiceBtnActive : ""
                          }`}
                          onClick={() => setPracticeMode(val)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeAdvancedCount > 0 && (
                <div className={styles.fieldHeadingRow}>
                  <span className={styles.themeDesc}>
                    {isBn
                      ? "ডিফল্ট প্রিন্ট সেটিংয়ে ফিরে যেতে রিসেট করুন।"
                      : "Reset all advanced options back to smart defaults."}
                  </span>
                  <button
                    type="button"
                    id="print-advanced-reset"
                    className={styles.clearMiniBtn}
                    onClick={resetAdvanced}
                  >
                    {isBn ? "ডিফল্ট রিসেট" : "Reset to Default"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {searchQuery.trim() && (
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={useSearchFilter}
              onChange={(e) => setUseSearchFilter(e.target.checked)}
            />
            <span>
              {isBn
                ? `সার্চ ফিল্টার প্রয়োগ করুন (“${searchQuery.trim()}”)`
                : `Apply current search filter (“${searchQuery.trim()}”)`}
            </span>
          </label>
        )}

        {/* Live Summary Strip */}
        <div
          className={`${styles.summaryStrip} ${
            isZeroMatch ? styles.summaryEmpty : ""
          }`}
          data-print-row-count={displayedRowCount}
        >
          <span>
            {loadingMeta
              ? isBn
                ? "ফিল্টার হিসাব হচ্ছে..."
                : "Updating row count..."
              : isZeroMatch
                ? isBn
                  ? "এই ফিল্টারে কোনো শব্দ পাওয়া যায়নি — একটি ফিল্টার কমান"
                  : "No rows match these filters — broaden a filter to print"
                : t("chartPrintRowsNote", { count: displayedRowCount })}
            {!loadingMeta && displayedPages !== null && displayedPages > 0 && (
              <>
                {" "}
                ·{" "}
                {isBn
                  ? `আনুমানিক ${displayedPages} পেজ`
                  : `~${displayedPages} A4 ${displayedPages === 1 ? "page" : "pages"}`}
              </>
            )}
          </span>
          <span className="mono">
            A4 {orientation === "landscape" ? "Landscape" : "Portrait"} ·{" "}
            {isBn ? activeThemeObj.nameBn : activeThemeObj.nameEn}
          </span>
        </div>

        <div className={styles.actionsFooter}>
          <button
            type="button"
            id="chart-download-pdf-btn"
            className="btn btn-primary"
            disabled={downloading || isZeroMatch}
            onClick={handleDownloadPdf}
          >
            {downloading ? t("chartGeneratingPdfBtn") : t("chartDownloadPdfBtn")}
          </button>
          <button
            type="button"
            id="chart-browser-print-btn"
            className="btn btn-secondary"
            disabled={isZeroMatch}
            onClick={handleOpenPrintPreview}
          >
            {t("chartBrowserPrintBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
