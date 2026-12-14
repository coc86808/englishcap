"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import type { ProgressDayPoint, ProgressPayload } from "@/lib/progressGraph";
import styles from "./UserProgressGraph.module.css";

type MetricMode = "activity" | "accuracy" | "growth";
type RangeDays = 7 | 14 | 30;

interface UserProgressGraphProps {
  refreshKey?: number;
  compact?: boolean;
}

const VIEW_W = 720;
const VIEW_H = 224;
const PAD_L = 38;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 30;
const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildAreaPath(
  points: Array<{ x: number; y: number }>,
  baseY: number
): string {
  if (points.length === 0) return "";
  const line = buildSmoothPath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
}

export function UserProgressGraph({
  refreshKey = 0,
  compact = false,
}: UserProgressGraphProps) {
  const { t, user } = useApp();
  const gradId = useId().replace(/:/g, "");

  const [days, setDays] = useState<RangeDays>(14);
  const [metric, setMetric] = useState<MetricMode>("activity");
  const [payload, setPayload] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const loadProgress = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/progress?days=${days}`, { cache: "no-store" });
      if (res.ok) {
        const data: ProgressPayload = await res.json();
        setPayload(data);
        setActiveIndex(
          data.series.length > 0 ? data.series.length - 1 : null
        );
      }
    } catch {
      // resilient fallback
    } finally {
      setLoading(false);
    }
  }, [user, days]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress, refreshKey]);

  const series = useMemo(() => payload?.series ?? [], [payload]);
  const summary = payload?.summary ?? {
    currentStreakDays: 0,
    activeDaysInRange: 0,
    totalActivityInRange: 0,
    totalMcqAttempted: 0,
    totalMcqCorrect: 0,
    overallAccuracyPct: null,
    totalCardsReviewed: 0,
    totalCardsSaved: 0,
  };

  const chartGeometry = useMemo(() => {
    const n = series.length;
    if (n === 0) {
      return {
        maxY: 10,
        yTicks: [0, 5, 10],
        coords: [] as Array<{ x: number; y: number | null; val: number | null; day: ProgressDayPoint }>,
        lineSegments: [] as Array<Array<{ x: number; y: number }>>,
        areaPath: "",
        barWidth: 16,
      };
    }

    const rawValues = series.map((d) => {
      if (metric === "accuracy") return d.accuracyPct;
      if (metric === "growth") return d.cumulativeCards;
      return d.totalActivity;
    });

    const maxNumeric = rawValues.reduce<number>(
      (m, v) => (v !== null && v > m ? v : m),
      0
    );

    const maxY =
      metric === "accuracy"
        ? 100
        : maxNumeric <= 4
          ? 4
          : Math.ceil(maxNumeric / 4) * 4;

    const yTicks =
      metric === "accuracy"
        ? [0, 50, 100]
        : [0, Math.round(maxY / 2), maxY];

    const stepX = n > 1 ? PLOT_W / (n - 1) : 0;
    const coords = series.map((day, idx) => {
      const val = rawValues[idx];
      const x = n > 1 ? PAD_L + idx * stepX : PAD_L + PLOT_W / 2;
      const y =
        val === null
          ? null
          : PAD_T + PLOT_H - (Math.min(val, maxY) / maxY) * PLOT_H;
      return { x, y, val, day };
    });

    // Split line segments on null values (for Accuracy days with 0 MCQs)
    const lineSegments: Array<Array<{ x: number; y: number }>> = [];
    let currentSeg: Array<{ x: number; y: number }> = [];
    for (const c of coords) {
      if (c.y !== null) {
        currentSeg.push({ x: c.x, y: c.y });
      } else if (currentSeg.length > 0) {
        lineSegments.push(currentSeg);
        currentSeg = [];
      }
    }
    if (currentSeg.length > 0) lineSegments.push(currentSeg);

    const continuousPoints = coords
      .filter((c): c is { x: number; y: number; val: number; day: ProgressDayPoint } => c.y !== null)
      .map((c) => ({ x: c.x, y: c.y }));

    const areaPath =
      metric !== "accuracy" && continuousPoints.length > 1
        ? buildAreaPath(continuousPoints, PAD_T + PLOT_H)
        : "";

    const barWidth = Math.max(6, Math.min(20, (PLOT_W / Math.max(n, 1)) * 0.42));

    return { maxY, yTicks, coords, lineSegments, areaPath, barWidth };
  }, [series, metric]);

  const resolvedIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.length
      ? activeIndex
      : series.length > 0
        ? series.length - 1
        : null;

  const activePoint =
    resolvedIndex !== null ? chartGeometry.coords[resolvedIndex] : null;

  const hasAnySignal =
    metric === "accuracy"
      ? summary.totalMcqAttempted > 0
      : metric === "growth"
        ? summary.totalCardsSaved > 0
        : summary.totalActivityInRange > 0;

  const strokeColor =
    metric === "accuracy" ? "var(--adm-spell)" : "var(--primary)";

  const labelStep = days === 30 ? 5 : days === 14 ? 2 : 1;

  return (
    <section
      className={`paper-card ${styles.card}`}
      id="user-progress-graph"
      aria-label={t("pgTitle")}
    >
      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{t("pgTitle")}</h2>
            <span
              className={`badge ${
                summary.currentStreakDays > 0 ? "badge-green" : ""
              } mono`}
            >
              {summary.currentStreakDays > 0
                ? t("pgStreakActive", { n: summary.currentStreakDays })
                : t("pgStreakZero")}
            </span>
          </div>
          {!compact && <p className={styles.subtitle}>{t("pgSubtitle")}</p>}
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.segGroup} role="tablist" aria-label="Progress metric">
            {(
              [
                { id: "activity", label: t("pgMetricActivity") },
                { id: "accuracy", label: t("pgMetricAccuracy") },
                { id: "growth", label: t("pgMetricGrowth") },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={metric === m.id}
                className={`${styles.segBtn} ${
                  metric === m.id ? styles.segBtnActive : ""
                }`}
                onClick={() => setMetric(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className={styles.segGroup} role="group" aria-label="Time range">
            {([7, 14, 30] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`${styles.segBtn} mono ${
                  days === r ? styles.segBtnActive : ""
                }`}
                onClick={() => setDays(r)}
              >
                {r}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Day Inspector Bar */}
      {activePoint && (
        <div className={styles.inspectorBar}>
          <span className={styles.inspectorDate}>
            {activePoint.day.weekdayLabel}, {activePoint.day.shortLabel}
          </span>
          <div className={styles.inspectorMetrics}>
            <span className={styles.metricItem}>
              <span className={styles.metricDotPrimary} />
              <span>{t("pgDayCardsAdded")}:</span>
              <span className={styles.metricVal}>+{activePoint.day.cardsAdded}</span>
            </span>
            <span className={styles.metricItem}>
              <span className={styles.metricDotAccent} />
              <span>{t("pgDayReviewed")}:</span>
              <span className={styles.metricVal}>{activePoint.day.cardsReviewed}</span>
            </span>
            <span className={styles.metricItem}>
              <span className={styles.metricDotTeal} />
              <span>{t("pgDayMcqs")}:</span>
              <span className={styles.metricVal}>
                {activePoint.day.mcqAttempted}
                {activePoint.day.accuracyPct !== null
                  ? ` (${activePoint.day.accuracyPct}%)`
                  : ""}
              </span>
            </span>
            {metric === "growth" && (
              <span className={styles.metricItem}>
                <span>{t("pgTotalVocab")}:</span>
                <span className={styles.metricVal}>
                  {activePoint.day.cumulativeCards}
                </span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* SVG Graph Canvas */}
      <div className={styles.chartStage}>
        {loading && !payload ? (
          <div className={`skeleton-block ${styles.loadingChart}`} />
        ) : (
          <>
            <svg
              className={styles.chartSvg}
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              role="img"
              aria-label={`${t("pgTitle")} (${days}D)`}
            >
              <defs>
                <linearGradient id={`pgArea-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {chartGeometry.yTicks.map((tick) => {
                const y =
                  PAD_T +
                  PLOT_H -
                  (tick / Math.max(chartGeometry.maxY, 1)) * PLOT_H;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD_L}
                      x2={VIEW_W - PAD_R}
                      y1={y}
                      y2={y}
                      className={styles.gridLine}
                    />
                    <text
                      x={PAD_L - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className={styles.axisLabel}
                    >
                      {metric === "accuracy" ? `${tick}%` : tick}
                    </text>
                  </g>
                );
              })}

              {/* 80% Benchmark Line in Accuracy Mode */}
              {metric === "accuracy" && (
                <line
                  x1={PAD_L}
                  x2={VIEW_W - PAD_R}
                  y1={PAD_T + PLOT_H - 0.8 * PLOT_H}
                  y2={PAD_T + PLOT_H - 0.8 * PLOT_H}
                  className={styles.targetLine}
                />
              )}

              {/* Subtle Activity Bars in Activity Mode */}
              {metric === "activity" &&
                chartGeometry.coords.map((c, idx) => {
                  if (c.y === null || (c.val || 0) <= 0) return null;
                  const h = Math.max(2, PAD_T + PLOT_H - c.y);
                  const isAct = idx === resolvedIndex;
                  return (
                    <rect
                      key={`bar-${c.day.dateKey}`}
                      x={c.x - chartGeometry.barWidth / 2}
                      y={c.y}
                      width={chartGeometry.barWidth}
                      height={h}
                      rx={3}
                      className={isAct ? styles.barActive : styles.barSoft}
                    />
                  );
                })}

              {/* Smooth Area Fill */}
              {chartGeometry.areaPath && (
                <path
                  d={chartGeometry.areaPath}
                  fill={`url(#pgArea-${gradId})`}
                />
              )}

              {/* Smooth Line Path(s) */}
              {chartGeometry.lineSegments.map((seg, sIdx) => (
                <path
                  key={`seg-${sIdx}`}
                  d={buildSmoothPath(seg)}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}

              {/* Active Day Vertical Cursor */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={PAD_T}
                  y2={PAD_T + PLOT_H}
                  className={styles.cursorLine}
                />
              )}

              {/* Data Points */}
              {chartGeometry.coords.map((c, idx) => {
                if (c.y === null) return null;
                const isAct = idx === resolvedIndex;
                const showDot =
                  isAct ||
                  metric === "accuracy" ||
                  (c.val || 0) > 0;
                if (!showDot) return null;
                return (
                  <g key={`pt-${c.day.dateKey}`}>
                    {isAct && (
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={8}
                        fill={strokeColor}
                        opacity={0.18}
                      />
                    )}
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isAct ? 4.4 : 2.8}
                      fill={isAct ? strokeColor : "var(--bg-card)"}
                      stroke={strokeColor}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}

              {/* X-Axis Labels */}
              {chartGeometry.coords.map((c, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === chartGeometry.coords.length - 1;
                if (!isFirst && !isLast && idx % labelStep !== 0) return null;
                return (
                  <text
                    key={`xl-${c.day.dateKey}`}
                    x={c.x}
                    y={VIEW_H - 7}
                    textAnchor={isFirst ? "start" : isLast ? "end" : "middle"}
                    className={styles.axisLabel}
                  >
                    {c.day.shortLabel}
                  </text>
                );
              })}

              {/* Invisible Hit Columns for Easy Hover & Touch Selection */}
              {chartGeometry.coords.map((c, idx) => {
                const colW =
                  chartGeometry.coords.length > 1
                    ? PLOT_W / (chartGeometry.coords.length - 1)
                    : PLOT_W;
                return (
                  <rect
                    key={`hit-${c.day.dateKey}`}
                    x={Math.max(PAD_L, c.x - colW / 2)}
                    y={PAD_T}
                    width={colW}
                    height={PLOT_H + PAD_B}
                    className={styles.hitCol}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                  />
                );
              })}
            </svg>

            {!hasAnySignal && (
              <div className={styles.emptyOverlay}>
                <Link href="/study" className={styles.emptyPill}>
                  {t("pgEmptyCta")}
                </Link>
              </div>
            )}
          </>
        )}
      </div>

      {/* 4 Hairline-Separated Summary KPIs */}
      <div className={styles.summaryStrip}>
        <div className={styles.summaryCell}>
          <span className={`${styles.summaryVal} ${styles.summaryValPrimary}`}>
            {summary.currentStreakDays}d
          </span>
          <span className={styles.summaryLabel}>{t("pgSummaryStreak")}</span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryVal}>
            {summary.activeDaysInRange} / {days}
          </span>
          <span className={styles.summaryLabel}>{t("pgSummaryActiveDays")}</span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryVal}>
            {summary.overallAccuracyPct !== null
              ? `${summary.overallAccuracyPct}%`
              : "—"}
          </span>
          <span className={styles.summaryLabel}>
            {t("pgSummaryAccuracy")}
            {summary.totalMcqAttempted > 0
              ? ` (${summary.totalMcqCorrect}/${summary.totalMcqAttempted})`
              : ""}
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryVal}>{summary.totalActivityInRange}</span>
          <span className={styles.summaryLabel}>{t("pgSummaryActions")}</span>
        </div>
      </div>
    </section>
  );
}
