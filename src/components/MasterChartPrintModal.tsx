"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { MasterChartType } from "@/lib/masterChartEnricher";
import {
  buildMasterChartFilename,
  MasterChartPrintColorMode,
  MasterChartPrintOrientation,
  MasterChartPrintScope,
} from "@/lib/pdfLayout";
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

export function MasterChartPrintModal({
  open,
  onClose,
  activeChartType,
  activePart,
  searchQuery,
  counts,
}: MasterChartPrintModalProps) {
  const { t, lang } = useApp();

  const [scope, setScope] = useState<MasterChartPrintScope>(activeChartType);
  const [part, setPart] = useState<"ALL" | "A" | "B" | "BOARD">(activePart);
  const [orientation, setOrientation] = useState<MasterChartPrintOrientation>(
    activeChartType === "SYN_ANT" ? "landscape" : "portrait"
  );
  const [colorMode, setColorMode] = useState<MasterChartPrintColorMode>("color");
  const [showBadges, setShowBadges] = useState(true);
  const [useSearchFilter, setUseSearchFilter] = useState(Boolean(searchQuery.trim()));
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

  const estimatedRows = useMemo(() => {
    if (scope === "ALL") {
      return counts.total || 757;
    }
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
    params.set("colorMode", colorMode);
    if (!showBadges) {
      params.set("showBadges", "0");
    }
    return params.toString();
  }, [scope, part, useSearchFilter, searchQuery, orientation, colorMode, showBadges]);

  async function handleDownloadPdf() {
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
            <p className={styles.subtitle}>{t("chartPrintModalSub")}</p>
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

        {(scope === "SYN_ANT" || scope === "SPELLING") && (
          <div className={styles.fieldSection}>
            <span className={styles.fieldHeading}>
              {lang === "bn" ? "পার্ট ফিল্টার" : "Part Filter"}
            </span>
            <div className={styles.pillRowWrap}>
              <button
                type="button"
                id="print-part-all"
                className={`${styles.partChip} ${part === "ALL" ? styles.partChipActive : ""}`}
                onClick={() => setPart("ALL")}
              >
                {t("chartPartAll")}
              </button>
              <button
                type="button"
                id="print-part-a"
                className={`${styles.partChip} ${part === "A" ? styles.partChipActive : ""}`}
                onClick={() => setPart("A")}
              >
                {t("chartPartA")} (
                {scope === "SYN_ANT" ? counts.SYN_ANT_A : counts.SPELLING_A})
              </button>
              <button
                type="button"
                id="print-part-b"
                className={`${styles.partChip} ${part === "B" ? styles.partChipActive : ""}`}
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

        <div className={styles.fieldSection}>
          <span className={styles.fieldHeading}>{t("chartPrintColorLabel")}</span>
          <div className={styles.pillGrid}>
            <button
              type="button"
              id="print-color-full"
              className={`${styles.choiceBtn} ${
                colorMode === "color" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => setColorMode("color")}
            >
              <span>{t("chartPrintColorFull")}</span>
            </button>
            <button
              type="button"
              id="print-color-bw"
              className={`${styles.choiceBtn} ${
                colorMode === "bw" ? styles.choiceBtnActive : ""
              }`}
              onClick={() => setColorMode("bw")}
            >
              <span>{t("chartPrintColorBw")}</span>
            </button>
          </div>
        </div>

        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={showBadges}
            onChange={(e) => setShowBadges(e.target.checked)}
          />
          <span>{t("chartPrintIncludeBadges")}</span>
        </label>

        {searchQuery.trim() && (
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={useSearchFilter}
              onChange={(e) => setUseSearchFilter(e.target.checked)}
            />
            <span>
              {lang === "bn"
                ? `সার্চ ফিল্টার প্রয়োগ করুন (“${searchQuery.trim()}”)`
                : `Apply current search filter (“${searchQuery.trim()}”)`}
            </span>
          </label>
        )}

        <div className={styles.summaryStrip} data-print-row-count={estimatedRows}>
          <span>{t("chartPrintRowsNote", { count: estimatedRows })}</span>
          <span className="mono">
            A4 {orientation === "landscape" ? "Landscape" : "Portrait"} ·{" "}
            {colorMode === "bw" ? "B&W" : "Color"}
          </span>
        </div>

        <div className={styles.actionsFooter}>
          <button
            type="button"
            id="chart-download-pdf-btn"
            className="btn btn-primary"
            disabled={downloading}
            onClick={handleDownloadPdf}
          >
            {downloading ? t("chartGeneratingPdfBtn") : t("chartDownloadPdfBtn")}
          </button>
          <button
            type="button"
            id="chart-browser-print-btn"
            className="btn btn-secondary"
            onClick={handleOpenPrintPreview}
          >
            {t("chartBrowserPrintBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
