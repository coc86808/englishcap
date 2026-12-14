export interface StudyProgressDelta {
  cardsAdded?: number;
  cardsReviewed?: number;
  mcqAttempted?: number;
  mcqCorrect?: number;
}

/**
 * Lightweight, non-blocking client helper that logs study activity for signed-in
 * users into `/api/progress`. Never throws or blocks UI interactions.
 */
export function recordStudyProgress(
  delta: StudyProgressDelta,
  isSignedIn: boolean
): void {
  if (!isSignedIn || typeof window === "undefined") return;
  const hasAny =
    (delta.cardsAdded || 0) > 0 ||
    (delta.cardsReviewed || 0) > 0 ||
    (delta.mcqAttempted || 0) > 0 ||
    (delta.mcqCorrect || 0) > 0;
  if (!hasAny) return;

  fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(delta),
    keepalive: true,
  }).catch(() => {
    // ignore background telemetry failures
  });
}
