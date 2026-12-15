export interface StudyProgressRowInput {
  dateKey: string;
  cardsAdded: number;
  cardsReviewed: number;
  mcqAttempted: number;
  mcqCorrect: number;
}

export interface ProgressDayPoint {
  dateKey: string;
  shortLabel: string;
  weekdayLabel: string;
  cardsAdded: number;
  cardsReviewed: number;
  mcqAttempted: number;
  mcqCorrect: number;
  accuracyPct: number | null;
  totalActivity: number;
  cumulativeCards: number;
  rollingAvg: number;
  isToday: boolean;
}

export interface ProgressSummary {
  currentStreakDays: number;
  bestStreakDays: number;
  activeDaysInRange: number;
  totalActivityInRange: number;
  totalCardsAddedInRange: number;
  growthDeltaInRange: number;
  totalMcqAttempted: number;
  totalMcqCorrect: number;
  overallAccuracyPct: number | null;
  totalCardsReviewed: number;
  totalCardsSaved: number;
  peakDayActions: number;
  peakDayLabel: string;
  todayActions: number;
  dailyGoalTarget: number;
}

export interface ProgressPayload {
  days: number;
  series: ProgressDayPoint[];
  summary: ProgressSummary;
}

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAILY_GOAL = 20;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Formats a Date into YYYY-MM-DD in Asia/Dhaka (UTC+6) without relying on ICU
 * timezone data availability across different server runtimes.
 */
export function formatDhakaDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKeyUtcMs(dateKey: string): number {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const ms = parseDateKeyUtcMs(dateKey) + deltaDays * DAY_MS;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateKeyLabels(dateKey: string): {
  shortLabel: string;
  weekdayLabel: string;
} {
  const dt = new Date(parseDateKeyUtcMs(dateKey));
  const day = dt.getUTCDate();
  const month = MONTHS_SHORT[dt.getUTCMonth()] || "";
  const weekday = WEEKDAYS_SHORT[dt.getUTCDay()] || "";
  return {
    shortLabel: `${day} ${month}`,
    weekdayLabel: weekday,
  };
}

export function clampProgressDelta(raw: unknown, max = 200): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
}

export function normalizeRangeDays(raw: unknown): 7 | 14 | 30 {
  const n = Number(raw);
  if (n === 7) return 7;
  if (n === 30) return 30;
  return 14;
}

/**
 * Generates human-friendly round Y-axis ticks (0, step, 2*step, 3*step) so the
 * chart never renders awkward fractional or prime tick labels like 26 / 52.
 */
export function computeNiceYScale(
  maxValue: number,
  intervals = 3
): { maxY: number; ticks: number[] } {
  const safeIntervals = Math.max(2, Math.floor(intervals));
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 0;
  if (safeMax === 0) {
    const step = 5;
    return {
      maxY: step * safeIntervals,
      ticks: Array.from({ length: safeIntervals + 1 }, (_, i) => i * step),
    };
  }

  const rawStep = safeMax / safeIntervals;
  const niceSteps = [
    1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000,
  ];
  let chosenStep = niceSteps.find((s) => s >= rawStep);
  if (!chosenStep) {
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    chosenStep = mult * mag;
  }

  const maxY = chosenStep * safeIntervals;
  const ticks = Array.from(
    { length: safeIntervals + 1 },
    (_, i) => i * chosenStep!
  );
  return { maxY, ticks };
}

/**
 * Computes evenly spaced X-axis label indices from index 0 to n-1 so labels
 * never bunch up near the right edge on 14D or 30D windows.
 */
export function computeEvenXLabelIndices(n: number): number[] {
  if (n <= 0) return [];
  if (n <= 7) return Array.from({ length: n }, (_, i) => i);
  const labelCount = n <= 14 ? 7 : 6;
  const set = new Set<number>();
  for (let i = 0; i < labelCount; i++) {
    const idx = Math.round((i * (n - 1)) / (labelCount - 1));
    set.add(idx);
  }
  return Array.from(set).sort((a, b) => a - b);
}

/**
 * Picks the best initial day index to highlight in the inspector:
 * - Today if today already has study activity
 * - Otherwise the most recent active day in the range (so users immediately see
 *   their latest study session rather than a row of zeros)
 * - Falls back to today (last point) when the entire range is empty.
 */
export function pickInitialFocusIndex(series: ProgressDayPoint[]): number | null {
  if (series.length === 0) return null;
  const lastIdx = series.length - 1;
  if (series[lastIdx].totalActivity > 0) return lastIdx;
  for (let i = lastIdx - 1; i >= 0; i--) {
    if (series[i].totalActivity > 0) return i;
  }
  return lastIdx;
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline path generator.
 * Unlike naive midpoint Beziers, this never overshoots above 100% or dips below
 * 0 on sparse data points.
 */
export function buildMonotoneCubicPath(
  points: Array<{ x: number; y: number }>
): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const dxi = points[i + 1].x - points[i].x;
    const dyi = points[i + 1].y - points[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi !== 0 ? dyi / dxi : 0);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1];
    const s1 = slopes[i];
    if (s0 * s1 <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (s0 + s1) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const s = slopes[i];
    if (s === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i] / s;
      const beta = tangents[i + 1] / s;
      const hypot = Math.hypot(alpha, beta);
      if (hypot > 3) {
        const tau = 3 / hypot;
        tangents[i] = tau * alpha * s;
        tangents[i + 1] = tau * beta * s;
      }
    }
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const segDx = dx[i];
    const cp1x = p0.x + segDx / 3;
    const cp1y = p0.y + (tangents[i] * segDx) / 3;
    const cp2x = p1.x - segDx / 3;
    const cp2y = p1.y - (tangents[i + 1] * segDx) / 3;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  return d;
}

function computeBestStreak(activeKeys: Set<string>): number {
  if (activeKeys.size === 0) return 0;
  const sorted = Array.from(activeKeys).sort();
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (addDaysToDateKey(sorted[i - 1], 1) === sorted[i]) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

/**
 * Builds a contiguous daily progress series over the last `days` days (ending
 * on `todayKey`), merging StudyProgressDay records with existing Flashcard
 * creation timestamps so saved vocabulary immediately populates the graph.
 */
export function buildProgressSeries(options: {
  days: number;
  todayKey: string;
  dailyRows: StudyProgressRowInput[];
  flashcardDates: Date[];
}): ProgressPayload {
  const days = normalizeRangeDays(options.days);
  const { todayKey, dailyRows, flashcardDates } = options;

  const rowMap = new Map<string, StudyProgressRowInput>();
  for (const r of dailyRows) {
    if (!r.dateKey) continue;
    rowMap.set(r.dateKey, r);
  }

  const cardsByDay = new Map<string, number>();
  for (const dt of flashcardDates) {
    const key = formatDhakaDateKey(dt);
    cardsByDay.set(key, (cardsByDay.get(key) || 0) + 1);
  }

  const getDayTotalActivity = (dateKey: string): number => {
    const row = rowMap.get(dateKey);
    const fc = cardsByDay.get(dateKey) || 0;
    const added = Math.max(row?.cardsAdded || 0, fc);
    const rev = row?.cardsReviewed || 0;
    const mcq = row?.mcqAttempted || 0;
    return added + rev + mcq;
  };

  const startKey = addDaysToDateKey(todayKey, -(days - 1));

  // Count flashcards created strictly before the window for accurate cumulative curve
  let baselineCards = 0;
  for (const [k, count] of Array.from(cardsByDay.entries())) {
    if (k < startKey) {
      baselineCards += count;
    }
  }

  let runningCards = baselineCards;
  const series: ProgressDayPoint[] = [];
  let activeDaysInRange = 0;
  let totalActivityInRange = 0;
  let totalCardsAddedInRange = 0;
  let totalMcqAttempted = 0;
  let totalMcqCorrect = 0;
  let totalCardsReviewed = 0;
  let peakDayActions = 0;
  let peakDayLabel = "";

  for (let i = 0; i < days; i++) {
    const dateKey = addDaysToDateKey(startKey, i);
    const row = rowMap.get(dateKey);
    const flashcardsCreated = cardsByDay.get(dateKey) || 0;

    const cardsAdded = Math.max(row?.cardsAdded || 0, flashcardsCreated);
    const cardsReviewed = row?.cardsReviewed || 0;
    const mcqAttempted = row?.mcqAttempted || 0;
    const mcqCorrect = Math.min(mcqAttempted, row?.mcqCorrect || 0);
    const accuracyPct =
      mcqAttempted > 0 ? Math.round((mcqCorrect / mcqAttempted) * 100) : null;
    const totalActivity = cardsAdded + cardsReviewed + mcqAttempted;

    // 7-day trailing moving average (looks back up to 6 days prior to dateKey)
    let rollingSum = 0;
    for (let w = 0; w < 7; w++) {
      rollingSum += getDayTotalActivity(addDaysToDateKey(dateKey, -w));
    }
    const rollingAvg = Math.round((rollingSum / 7) * 10) / 10;

    runningCards += flashcardsCreated;

    const { shortLabel, weekdayLabel } = formatDateKeyLabels(dateKey);

    if (totalActivity > 0) activeDaysInRange += 1;
    if (totalActivity >= peakDayActions && totalActivity > 0) {
      peakDayActions = totalActivity;
      peakDayLabel = shortLabel;
    }

    totalActivityInRange += totalActivity;
    totalCardsAddedInRange += cardsAdded;
    totalMcqAttempted += mcqAttempted;
    totalMcqCorrect += mcqCorrect;
    totalCardsReviewed += cardsReviewed;

    series.push({
      dateKey,
      shortLabel,
      weekdayLabel,
      cardsAdded,
      cardsReviewed,
      mcqAttempted,
      mcqCorrect,
      accuracyPct,
      totalActivity,
      cumulativeCards: runningCards,
      rollingAvg,
      isToday: dateKey === todayKey,
    });
  }

  // Compute current & best active streak across all known daily activity
  const activeKeySet = new Set<string>();
  for (const [k, r] of Array.from(rowMap.entries())) {
    if (r.cardsAdded + r.cardsReviewed + r.mcqAttempted > 0) {
      activeKeySet.add(k);
    }
  }
  for (const [k, count] of Array.from(cardsByDay.entries())) {
    if (count > 0) activeKeySet.add(k);
  }

  const bestStreakDays = computeBestStreak(activeKeySet);

  let currentStreakDays = 0;
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  let cursor: string | null = activeKeySet.has(todayKey)
    ? todayKey
    : activeKeySet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  while (cursor && activeKeySet.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysToDateKey(cursor, -1);
    if (currentStreakDays > 365) break;
  }

  const overallAccuracyPct =
    totalMcqAttempted > 0
      ? Math.round((totalMcqCorrect / totalMcqAttempted) * 100)
      : null;

  const todayPoint = series[series.length - 1];
  const todayActions = todayPoint ? todayPoint.totalActivity : 0;
  const growthDeltaInRange = runningCards - baselineCards;

  return {
    days,
    series,
    summary: {
      currentStreakDays,
      bestStreakDays,
      activeDaysInRange,
      totalActivityInRange,
      totalCardsAddedInRange,
      growthDeltaInRange,
      totalMcqAttempted,
      totalMcqCorrect,
      overallAccuracyPct,
      totalCardsReviewed,
      totalCardsSaved: flashcardDates.length,
      peakDayActions,
      peakDayLabel,
      todayActions,
      dailyGoalTarget: DEFAULT_DAILY_GOAL,
    },
  };
}
