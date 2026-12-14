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
}

export interface ProgressSummary {
  currentStreakDays: number;
  activeDaysInRange: number;
  totalActivityInRange: number;
  totalMcqAttempted: number;
  totalMcqCorrect: number;
  overallAccuracyPct: number | null;
  totalCardsReviewed: number;
  totalCardsSaved: number;
}

export interface ProgressPayload {
  days: number;
  series: ProgressDayPoint[];
  summary: ProgressSummary;
}

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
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

  const startKey = addDaysToDateKey(todayKey, -(days - 1));

  // Count flashcards created strictly before the window for accurate cumulative curve
  let runningCards = 0;
  for (const [k, count] of Array.from(cardsByDay.entries())) {
    if (k < startKey) {
      runningCards += count;
    }
  }

  const series: ProgressDayPoint[] = [];
  let activeDaysInRange = 0;
  let totalActivityInRange = 0;
  let totalMcqAttempted = 0;
  let totalMcqCorrect = 0;
  let totalCardsReviewed = 0;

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

    runningCards += flashcardsCreated;

    if (totalActivity > 0) activeDaysInRange += 1;
    totalActivityInRange += totalActivity;
    totalMcqAttempted += mcqAttempted;
    totalMcqCorrect += mcqCorrect;
    totalCardsReviewed += cardsReviewed;

    const { shortLabel, weekdayLabel } = formatDateKeyLabels(dateKey);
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
    });
  }

  // Compute current active streak across all known daily activity (ending today or yesterday)
  const activeKeySet = new Set<string>();
  for (const [k, r] of Array.from(rowMap.entries())) {
    if (r.cardsAdded + r.cardsReviewed + r.mcqAttempted > 0) {
      activeKeySet.add(k);
    }
  }
  for (const [k, count] of Array.from(cardsByDay.entries())) {
    if (count > 0) activeKeySet.add(k);
  }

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

  return {
    days,
    series,
    summary: {
      currentStreakDays,
      activeDaysInRange,
      totalActivityInRange,
      totalMcqAttempted,
      totalMcqCorrect,
      overallAccuracyPct,
      totalCardsReviewed,
      totalCardsSaved: flashcardDates.length,
    },
  };
}
