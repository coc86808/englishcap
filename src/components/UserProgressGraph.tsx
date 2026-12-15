"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  buildMonotoneCubicPath,
  computeEvenXLabelIndices,
  computeNiceYScale,
  pickInitialFocusIndex,
  type ProgressDayPoint,
  type ProgressPayload,
} from "@/lib/progressGraph";
import styles from "./UserProgressGraph.module.css";

type MetricMode = "activity" | "accuracy" | "growth";
type RangeDays = 7 | 14 | 30;

interface UserProgressGraphProps {
  refreshKey?: number;
  compact?: boolean;
}

const VIEW_W = 760;
const VIEW_H = 240;
const PAD_L = 42;
const PAD_R = 16;
const PAD_T = 24;
const PAD_B = 30;
const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;
const BASE_Y = PAD_T + PLOT_H;

function buildMonotoneAreaPath(
  points: Array<{ x: number; y: number }>,
  baseY: number
): string {
  if (points.length === 0) return "";
  const line = buildMonotoneCubicPath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
}

export function UserProgressGraph({
  refreshKey = 0,
  compact = false,
}: UserProgressGraphProps) {
  const { t, user } = useApp();
  const uid = useId().replace(/:/g, "");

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
        setActiveIndex(pickInitialFocusIndex(data.series));
      }
    } catch {
      // keep resilient on transient network errors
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
    bestStreakDays: 0,
    activeDaysInRange: 0,
    totalActivityInRange: 0,
    totalCardsAddedInRange: 0,
    growthDeltaInRange: 0,
    totalMcqAttempted: 0,
    totalMcqCorrect: 0,
    overallAccuracyPct: null,
    totalCardsReviewed: 0,
    totalCardsSaved: 0,
    peakDayActions: 0,
    peakDayLabel: "",
    todayActions: 0,
    dailyGoalTarget: 20,
  };

  const chartGeometry = useMemo(() => {
    const n = series.length;
    if (n === 0) {
      return {
        maxY: 15,
        yTicks: [0, 5, 10, 15],
        slotW: PLOT_W,
        barWidth: 16,
        barRadius: 4,
        xLabelSet: new Set<number>(),
        coords: [] as Array<{
          x: number;
          y: number | null;
          val: number | null;
          avgY: number;
          day: ProgressDayPoint;
        }>,
        lineSegments: [] as Array<Array<{ x: number; y: number }>>,
        connectedAccuracyPoints: [] as Array<{ x: number; y: number }>,
        areaPath: "",
        rollingPath: "",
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

    const scale =
      metric === "accuracy"
        ? { maxY: 100, ticks: [0, 25, 50, 75, 100] }
        : computeNiceYScale(maxNumeric, 3);

    const { maxY, ticks: yTicks } = scale;
    const slotW = PLOT_W / n;
    const barWidth =
      n <= 7 ? Math.min(36, slotW * 0.52) : n <= 14 ? Math.min(24, slotW * 0.58) : Math.min(14, slotW * 0.64);
    const barRadius = n <= 14 ? 5 : 3.5;

    const coords = series.map((day, idx) => {
      const val = rawValues[idx];
      const x = PAD_L + (idx + 0.5) * slotW;
      const y =
        val === null
          ? null
          : BASE_Y - (Math.min(val, maxY) / Math.max(maxY, 1)) * PLOT_H;
      const avgY =
        BASE_Y -
        (Math.min(day.rollingAvg || 0, maxY) / Math.max(maxY, 1)) * PLOT_H;
      return { x, y, val, avgY, day };
    });

    // Line segments for continuous runs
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

    const nonNullPoints = coords
      .filter(
        (
          c
        ): c is {
          x: number;
          y: number;
          val: number;
          avgY: number;
          day: ProgressDayPoint;
        } => c.y !== null
      )
      .map((c) => ({ x: c.x, y: c.y }));

    const areaPath =
      (metric === "growth" || metric === "accuracy") && nonNullPoints.length > 1
        ? buildMonotoneAreaPath(nonNullPoints, BASE_Y)
        : "";

    const rollingPath =
      metric === "activity" && summary.totalActivityInRange > 0
        ? buildMonotoneCubicPath(coords.map((c) => ({ x: c.x, y: c.avgY })))
        : "";

    const xLabelSet = new Set(computeEvenXLabelIndices(n));

    return {
      maxY,
      yTicks,
      slotW,
      barWidth,
      barRadius,
      xLabelSet,
      coords,
      lineSegments,
      connectedAccuracyPoints: nonNullPoints,
      areaPath,
      rollingPath,
    };
  }, [series, metric, summary.totalActivityInRange]);

  const resolvedIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.length
      ? activeIndex
      : pickInitialFocusIndex(series);

  const activePoint =
    resolvedIndex !== null ? chartGeometry.coords[resolvedIndex] : null;

  const defaultFocusIdx = useMemo(() => pickInitialFocusIndex(series), [series]);

  const hasAnySignal =
    metric === "accuracy"
      ? summary.totalMcqAttempted > 0
      : metric === "growth"
        ? summary.totalCardsSaved > 0
        : summary.totalActivityInRange > 0;

  const strokeColor =
    metric === "accuracy" ? "var(--adm-spell)" : "var(--primary)";

  const consistencyPct =
    days > 0 ? Math.round((summary.activeDaysInRange / days) * 100) : 0;

  const goalTarget = summary.dailyGoalTarget || 20;
  const goalPct = Math.min(
    100,
    Math.round(((summary.todayActions || 0) / goalTarget) * 100)
  );

  // Proportions for Study Actions stacked micro-bar
  const totalAct = Math.max(summary.totalActivityInRange, 1);
  const cardsSharePct =
    summary.totalActivityInRange > 0
      ? Math.round((summary.totalCardsAddedInRange / totalAct) * 100)
      : 0;
  const revSharePct =
    summary.totalActivityInRange > 0
      ? Math.round((summary.totalCardsReviewed / totalAct) * 100)
      : 0;
  const mcqSharePct =
    summary.totalActivityInRange > 0
      ? Math.max(0, 100 - cardsSharePct - revSharePct)
      : 0;

  function stepDay(delta: -1 | 1) {
    if (series.length === 0 || resolvedIndex === null) return;
    const next = Math.max(0, Math.min(series.length - 1, resolvedIndex + delta));
    setActiveIndex(next);
  }

  function renderCalloutBadge(
    x: number,
    topY: number,
    label: string,
    teal = false
  ) {
    const pillW = Math.max(30, label.length * 7.2 + 12);
    const clampedX = Math.max(
      PAD_L + pillW / 2,
      Math.min(VIEW_W - PAD_R - pillW / 2, x)
    );
    const pillY = Math.max(2, topY - 22);
    return (
      <g pointerEvents="none">
        <rect
          x={clampedX - pillW / 2}
          y={pillY}
          width={pillW}
          height={17}
          rx={5}
          className={teal ? styles.calloutBgTeal : styles.calloutBg}
        />
        <text
          x={clampedX}
          y={pillY + 12}
          textAnchor="middle"
          className={teal ? styles.calloutTextTeal : styles.calloutText}
        >
          {label}
        </text>
      </g>
    );
  }

  return (
    <section
      className={`paper-card ${styles.card}`}
      id="user-progress-graph"
      aria-label={t("pgTitle")}
    >
      {/* Top Header Row */}
      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{t("pgTitle")}</h2>
            <span
              className={`${styles.streakPill} ${
                summary.currentStreakDays > 0 ? styles.streakPillActive : ""
              }`}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M13.5 2c.3 3.4-1.7 5.3-3.1 6.9-1.5 1.7-2.4 3.3-2.1 5.6.2 1.7 1.4 3.2 3.1 3.5-1.1-1.6-.6-3.4.8-4.7 1.2-1.1 2.1-2.3 2.1-4.1 2.4 1.6 3.9 4.3 3.6 7.3-.3 3.1-2.9 5.5-6.1 5.5-3.6 0-6.5-2.8-6.5-6.4 0-3.3 1.9-5.9 4.3-8.3C11.1 5.8 12.6 4.1 13.5 2z" />
              </svg>
              <span>
                {summary.currentStreakDays > 0
                  ? t("pgStreakActive", { n: summary.currentStreakDays })
                  : t("pgStreakZero")}
              </span>
            </span>

            {metric === "growth" && summary.growthDeltaInRange > 0 ? (
              <span className={styles.growthGainBadge}>
                {t("pgGrowthGainBadge", {
                  n: summary.growthDeltaInRange,
                  d: days,
                })}
              </span>
            ) : summary.bestStreakDays > 0 ? (
              <span className={styles.bestBadge}>
                {t("pgBestStreak", { n: summary.bestStreakDays })}
              </span>
            ) : null}
          </div>
          {!compact && <p className={styles.subtitle}>{t("pgSubtitle")}</p>}
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.goalPill} title={t("pgTodayGoalLabel")}>
            <span>{t("pgTodayGoalLabel")}:</span>
            <span
              className={`${styles.goalCount} ${
                summary.todayActions >= goalTarget ? styles.goalCountMet : ""
              }`}
            >
              {summary.todayActions}/{goalTarget}
            </span>
            <span className={styles.goalMiniTrack} aria-hidden="true">
              <span
                className={styles.goalMiniFill}
                style={{ width: `${goalPct}%` }}
              />
            </span>
          </div>

          <div
            className={styles.segGroup}
            role="tablist"
            aria-label="Progress metric"
          >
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

      {/* Interactive Day Spotlight & Breakdown Bar */}
      {activePoint && (
        <div className={styles.inspectorBar}>
          <div className={styles.inspectorLeft}>
            <div className={styles.stepNav}>
              <button
                type="button"
                className={styles.stepBtn}
                disabled={resolvedIndex === 0}
                onClick={() => stepDay(-1)}
                aria-label="Previous day"
              >
                ‹
              </button>
              <button
                type="button"
                className={styles.stepBtn}
                disabled={resolvedIndex === series.length - 1}
                onClick={() => stepDay(1)}
                aria-label="Next day"
              >
                ›
              </button>
            </div>

            <span className={styles.inspectorDate}>
              {activePoint.day.weekdayLabel}, {activePoint.day.shortLabel}
            </span>

            {activePoint.day.isToday ? (
              <span
                className={`${styles.dayContextTag} ${styles.dayContextToday}`}
              >
                {t("pgTodayBadge")}
              </span>
            ) : resolvedIndex === defaultFocusIdx &&
              activePoint.day.totalActivity > 0 ? (
              <span className={styles.dayContextTag}>
                {t("pgLatestActiveBadge")}
              </span>
            ) : null}

            {metric === "activity" && activePoint.day.totalActivity > 0 && (
              <span className={styles.dayTotalChip}>
                {activePoint.day.totalActivity} {t("pgActionsUnit")}
              </span>
            )}
            {metric === "accuracy" && activePoint.day.accuracyPct !== null && (
              <span className={styles.dayTotalChip}>
                {activePoint.day.accuracyPct}%
              </span>
            )}
            {metric === "growth" && (
              <span className={styles.dayTotalChip}>
                {t("pgTotalVocab")}: {activePoint.day.cumulativeCards}
              </span>
            )}
          </div>

          <div className={styles.inspectorMetrics}>
            <span className={styles.metricPill}>
              <span className={styles.metricDotPrimary} />
              <span>{t("pgDayCardsAdded")}</span>
              <span className={styles.metricVal}>
                +{activePoint.day.cardsAdded}
              </span>
            </span>
            <span className={styles.metricPill}>
              <span className={styles.metricDotAccent} />
              <span>{t("pgDayReviewed")}</span>
              <span className={styles.metricVal}>
                {activePoint.day.cardsReviewed}
              </span>
            </span>
            <span className={styles.metricPill}>
              <span className={styles.metricDotTeal} />
              <span>{t("pgDayMcqs")}</span>
              <span className={styles.metricVal}>
                {activePoint.day.mcqAttempted}
                {activePoint.day.accuracyPct !== null
                  ? ` (${activePoint.day.accuracyPct}%)`
                  : ""}
              </span>
            </span>
            {metric === "activity" && summary.totalActivityInRange > 0 && (
              <span className={styles.metricPill}>
                <span className={styles.avgLineSwatch} />
                <span>{t("pgRollingAvgLabel")}</span>
                <span className={styles.metricVal}>
                  {activePoint.day.rollingAvg.toFixed(1)}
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
                <linearGradient
                  id={`pgArea-${uid}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
                  <stop
                    offset="100%"
                    stopColor={strokeColor}
                    stopOpacity="0.01"
                  />
                </linearGradient>

                {/* Rounded clipPaths for stacked Activity columns */}
                {metric === "activity" &&
                  chartGeometry.coords.map((c) => {
                    if (c.day.totalActivity <= 0) return null;
                    const totalH = Math.max(
                      4,
                      (Math.min(c.day.totalActivity, chartGeometry.maxY) /
                        Math.max(chartGeometry.maxY, 1)) *
                        PLOT_H
                    );
                    const topY = BASE_Y - totalH;
                    return (
                      <clipPath
                        key={`clip-${c.day.dateKey}`}
                        id={`barClip-${uid}-${c.day.dateKey}`}
                      >
                        <rect
                          x={c.x - chartGeometry.barWidth / 2}
                          y={topY}
                          width={chartGeometry.barWidth}
                          height={totalH}
                          rx={chartGeometry.barRadius}
                        />
                      </clipPath>
                    );
                  })}
              </defs>

              {/* 80%–100% Mastery Band in Accuracy Mode */}
              {metric === "accuracy" && (
                <rect
                  x={PAD_L}
                  y={PAD_T}
                  width={PLOT_W}
                  height={0.2 * PLOT_H}
                  className={styles.masteryZone}
                />
              )}

              {/* Horizontal Gridlines & Clean Y Labels */}
              {chartGeometry.yTicks.map((tick) => {
                const y =
                  BASE_Y - (tick / Math.max(chartGeometry.maxY, 1)) * PLOT_H;
                const isBase = tick === 0;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD_L}
                      x2={VIEW_W - PAD_R}
                      y1={y}
                      y2={y}
                      className={isBase ? styles.gridLineBase : styles.gridLine}
                    />
                    <text
                      x={PAD_L - 9}
                      y={y + 3.5}
                      textAnchor="end"
                      className={styles.axisLabel}
                    >
                      {metric === "accuracy" ? `${tick}%` : tick}
                    </text>
                  </g>
                );
              })}

              {/* 80% Benchmark Line & Pill Label in Accuracy Mode */}
              {metric === "accuracy" && (
                <g>
                  <line
                    x1={PAD_L}
                    x2={VIEW_W - PAD_R}
                    y1={BASE_Y - 0.8 * PLOT_H}
                    y2={BASE_Y - 0.8 * PLOT_H}
                    className={styles.targetLine}
                  />
                  <rect
                    x={VIEW_W - PAD_R - 72}
                    y={BASE_Y - 0.8 * PLOT_H - 9}
                    width={70}
                    height={17}
                    rx={4}
                    className={styles.targetBadgeBg}
                  />
                  <text
                    x={VIEW_W - PAD_R - 37}
                    y={BASE_Y - 0.8 * PLOT_H + 3}
                    textAnchor="middle"
                    className={styles.targetBadgeText}
                  >
                    {t("pgTarget80Label")}
                  </text>
                </g>
              )}

              {/* ACTIVITY MODE: Tactile Column Track Slots + 3-Color Stacked Rounded Columns */}
              {metric === "activity" &&
                chartGeometry.coords.map((c, idx) => {
                  const isAct = idx === resolvedIndex;
                  const bx = c.x - chartGeometry.barWidth / 2;
                  const total = c.day.totalActivity;
                  const maxY = Math.max(chartGeometry.maxY, 1);

                  const totalH =
                    total > 0
                      ? Math.max(4, (Math.min(total, maxY) / maxY) * PLOT_H)
                      : 0;
                  const cardsH =
                    total > 0 ? (c.day.cardsAdded / total) * totalH : 0;
                  const revH =
                    total > 0 ? (c.day.cardsReviewed / total) * totalH : 0;
                  const mcqH =
                    total > 0 ? Math.max(0, totalH - cardsH - revH) : 0;

                  const yCards = BASE_Y - cardsH;
                  const yRev = yCards - revH;
                  const yMcq = yRev - mcqH;

                  return (
                    <g
                      key={`col-${c.day.dateKey}`}
                      className={isAct ? styles.barFocused : styles.barDimmed}
                    >
                      {/* Full-height subtle column slot */}
                      <rect
                        x={bx}
                        y={PAD_T}
                        width={chartGeometry.barWidth}
                        height={PLOT_H}
                        rx={chartGeometry.barRadius}
                        className={
                          isAct ? styles.colTrackActive : styles.colTrack
                        }
                      />

                      {total <= 0 ? (
                        <rect
                          x={bx + 1}
                          y={BASE_Y - 3}
                          width={Math.max(2, chartGeometry.barWidth - 2)}
                          height={3}
                          rx={1.5}
                          className={styles.zeroTick}
                        />
                      ) : (
                        <g clipPath={`url(#barClip-${uid}-${c.day.dateKey})`}>
                          {cardsH > 0 && (
                            <rect
                              x={bx}
                              y={yCards}
                              width={chartGeometry.barWidth}
                              height={cardsH}
                              className={styles.segCards}
                            />
                          )}
                          {revH > 0 && (
                            <rect
                              x={bx}
                              y={yRev}
                              width={chartGeometry.barWidth}
                              height={Math.max(0, revH - (cardsH > 0 ? 1 : 0))}
                              className={styles.segReviewed}
                            />
                          )}
                          {mcqH > 0 && (
                            <rect
                              x={bx}
                              y={yMcq}
                              width={chartGeometry.barWidth}
                              height={Math.max(
                                0,
                                mcqH - (cardsH > 0 || revH > 0 ? 1 : 0)
                              )}
                              className={styles.segMcq}
                            />
                          )}
                        </g>
                      )}
                    </g>
                  );
                })}

              {/* ACTIVITY MODE: 7-Day Rolling Average Trendline */}
              {metric === "activity" && chartGeometry.rollingPath && (
                <path
                  d={chartGeometry.rollingPath}
                  className={styles.rollingLine}
                />
              )}

              {/* ACCURACY & GROWTH MODES: Monotone Area & Spline Curves */}
              {metric !== "activity" && (
                <>
                  {chartGeometry.areaPath && (
                    <path
                      d={chartGeometry.areaPath}
                      fill={`url(#pgArea-${uid})`}
                    />
                  )}

                  {/* Dashed bridge across non-consecutive MCQ days */}
                  {metric === "accuracy" &&
                    chartGeometry.connectedAccuracyPoints.length > 1 &&
                    chartGeometry.lineSegments.length > 1 && (
                      <path
                        d={buildMonotoneCubicPath(
                          chartGeometry.connectedAccuracyPoints
                        )}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        opacity={0.45}
                      />
                    )}

                  {chartGeometry.lineSegments.map((seg, sIdx) => (
                    <path
                      key={`seg-${sIdx}`}
                      d={buildMonotoneCubicPath(seg)}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}

                  {activePoint && activePoint.y !== null && (
                    <line
                      x1={activePoint.x}
                      x2={activePoint.x}
                      y1={PAD_T}
                      y2={BASE_Y}
                      className={styles.cursorLine}
                    />
                  )}

                  {chartGeometry.coords.map((c, idx) => {
                    if (c.y === null) return null;
                    const isAct = idx === resolvedIndex;
                    const showNode =
                      isAct ||
                      metric === "accuracy" ||
                      c.day.cardsAdded > 0 ||
                      idx === chartGeometry.coords.length - 1;
                    if (!showNode) return null;
                    return (
                      <g key={`pt-${c.day.dateKey}`}>
                        {isAct && (
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r={8.5}
                            fill={strokeColor}
                            opacity={0.18}
                          />
                        )}
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={isAct ? 4.5 : 3}
                          fill={isAct ? strokeColor : "var(--bg-card)"}
                          stroke={strokeColor}
                          strokeWidth={2}
                        />
                      </g>
                    );
                  })}
                </>
              )}

              {/* Floating Callout Pill on Active Point */}
              {activePoint &&
                metric === "activity" &&
                activePoint.day.totalActivity > 0 &&
                activePoint.y !== null &&
                renderCalloutBadge(
                  activePoint.x,
                  activePoint.y,
                  String(activePoint.day.totalActivity),
                  false
                )}

              {activePoint &&
                metric === "accuracy" &&
                activePoint.day.accuracyPct !== null &&
                activePoint.y !== null &&
                renderCalloutBadge(
                  activePoint.x,
                  activePoint.y,
                  `${activePoint.day.accuracyPct}%`,
                  true
                )}

              {activePoint &&
                metric === "growth" &&
                activePoint.y !== null &&
                summary.totalCardsSaved > 0 &&
                renderCalloutBadge(
                  activePoint.x,
                  activePoint.y,
                  activePoint.day.cardsAdded > 0
                    ? `${activePoint.day.cumulativeCards} (+${activePoint.day.cardsAdded})`
                    : String(activePoint.day.cumulativeCards),
                  false
                )}

              {/* Evenly Spaced X-Axis Date Labels */}
              {chartGeometry.coords.map((c, idx) => {
                const isAct = idx === resolvedIndex;
                if (!chartGeometry.xLabelSet.has(idx)) return null;
                return (
                  <text
                    key={`xl-${c.day.dateKey}`}
                    x={c.x}
                    y={VIEW_H - 7}
                    textAnchor="middle"
                    className={`${styles.axisLabel} ${
                      isAct ? styles.axisLabelActive : ""
                    }`}
                  >
                    {c.day.shortLabel}
                  </text>
                );
              })}

              {/* Full-Slot Hit Columns for Effortless Hover & Touch */}
              {chartGeometry.coords.map((c, idx) => (
                <rect
                  key={`hit-${c.day.dateKey}`}
                  x={PAD_L + idx * chartGeometry.slotW}
                  y={PAD_T}
                  width={chartGeometry.slotW}
                  height={PLOT_H + PAD_B}
                  className={styles.hitCol}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                />
              ))}
            </svg>

            {!hasAnySignal && (
              <div className={styles.emptyOverlay}>
                {metric === "accuracy" ? (
                  <div className={styles.emptyCard}>
                    <span className={styles.emptyTitle}>
                      {t("pgAccuracyEmptyTitle")}
                    </span>
                    <div className={styles.emptyActions}>
                      <Link href="/study" className="btn btn-primary btn-sm">
                        {t("pgAccuracyEmptyUnitBtn")}
                      </Link>
                      <Link
                        href="/board-questions?tab=admission"
                        className="btn btn-secondary btn-sm"
                      >
                        {t("pgAccuracyEmptyAdmBtn")}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <Link href="/study" className={styles.emptyPill}>
                    {t("pgEmptyCta")}
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Interactive Consistency Heatmap Strip */}
      {series.length > 0 && (
        <div
          className={styles.heatmapRow}
          style={{
            gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          }}
          aria-label="Daily consistency strip"
        >
          {series.map((d, idx) => {
            const peak = Math.max(summary.peakDayActions, 1);
            const ratio = d.totalActivity / peak;
            const lvlClass =
              d.totalActivity <= 0
                ? styles.heatLvl0
                : ratio >= 0.66
                  ? styles.heatLvl3
                  : ratio >= 0.3
                    ? styles.heatLvl2
                    : styles.heatLvl1;
            const isSel = idx === resolvedIndex;
            return (
              <button
                key={`hm-${d.dateKey}`}
                type="button"
                className={`${styles.heatCell} ${lvlClass} ${
                  isSel ? styles.heatCellSelected : ""
                }`}
                title={`${d.weekdayLabel}, ${d.shortLabel}: ${d.totalActivity} ${t(
                  "pgActionsUnit"
                )}`}
                aria-label={`${d.shortLabel}: ${d.totalActivity} ${t(
                  "pgActionsUnit"
                )}`}
                onClick={() => setActiveIndex(idx)}
                onMouseEnter={() => setActiveIndex(idx)}
              />
            );
          })}
        </div>
      )}

      {/* 4 Tactile Summary KPI Columns */}
      <div className={styles.summaryStrip}>
        {/* 1. Current Streak */}
        <div className={styles.summaryCell}>
          <div className={styles.summaryTopLine}>
            <span className={`${styles.summaryVal} ${styles.summaryValPrimary}`}>
              {summary.currentStreakDays}d
            </span>
            {summary.bestStreakDays > 0 && (
              <span className={styles.summarySubTag}>
                {t("pgBestStreak", { n: summary.bestStreakDays })}
              </span>
            )}
          </div>
          <span className={styles.summaryLabel}>{t("pgSummaryStreak")}</span>
          <div className={styles.microBarTrack} aria-hidden="true">
            <div
              className={styles.microFillPrimary}
              style={{
                width: `${
                  summary.bestStreakDays > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (summary.currentStreakDays / summary.bestStreakDays) *
                            100
                        )
                      )
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* 2. Active Days / Consistency */}
        <div className={styles.summaryCell}>
          <div className={styles.summaryTopLine}>
            <span className={styles.summaryVal}>
              {summary.activeDaysInRange} / {days}
            </span>
            <span className={styles.summarySubTag}>
              {t("pgConsistencySub", { pct: consistencyPct })}
            </span>
          </div>
          <span className={styles.summaryLabel}>
            {t("pgSummaryActiveDays")}
          </span>
          <div className={styles.microBarTrack} aria-hidden="true">
            <div
              className={styles.microFillPrimary}
              style={{ width: `${consistencyPct}%` }}
            />
          </div>
        </div>

        {/* 3. MCQ Accuracy */}
        <div className={styles.summaryCell}>
          <div className={styles.summaryTopLine}>
            <span
              className={`${styles.summaryVal} ${
                summary.overallAccuracyPct !== null ? styles.summaryValTeal : ""
              }`}
            >
              {summary.overallAccuracyPct !== null
                ? `${summary.overallAccuracyPct}%`
                : "—"}
            </span>
            {summary.totalMcqAttempted > 0 && (
              <span className={styles.summarySubTag}>
                {summary.totalMcqCorrect}/{summary.totalMcqAttempted}
              </span>
            )}
          </div>
          {summary.totalMcqAttempted > 0 ? (
            <>
              <span className={styles.summaryLabel}>
                {t("pgSummaryAccuracy")}
              </span>
              <div className={styles.microBarTrack} aria-hidden="true">
                <div
                  className={styles.microFillTeal}
                  style={{ width: `${summary.overallAccuracyPct || 0}%` }}
                />
              </div>
            </>
          ) : (
            <Link href="/study" className={styles.summaryActionLink}>
              {t("pgNoMcqSub")}
            </Link>
          )}
        </div>

        {/* 4. Total Study Actions + 3-Segment Composition Bar */}
        <div className={styles.summaryCell}>
          <div className={styles.summaryTopLine}>
            <span className={styles.summaryVal}>
              {summary.totalActivityInRange}
            </span>
            {summary.peakDayActions > 0 && (
              <span className={styles.summarySubTag}>
                {t("pgPeakDaySub", {
                  n: summary.peakDayActions,
                  day: summary.peakDayLabel,
                })}
              </span>
            )}
          </div>
          <span className={styles.summaryLabel}>{t("pgSummaryActions")}</span>
          <div className={styles.microBarTrack} aria-hidden="true">
            {cardsSharePct > 0 && (
              <div
                className={styles.microFillPrimary}
                style={{ width: `${cardsSharePct}%`, borderRadius: 0 }}
              />
            )}
            {revSharePct > 0 && (
              <div
                className={styles.microFillAccent}
                style={{ width: `${revSharePct}%` }}
              />
            )}
            {mcqSharePct > 0 && (
              <div
                className={styles.microFillTeal}
                style={{ width: `${mcqSharePct}%` }}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
