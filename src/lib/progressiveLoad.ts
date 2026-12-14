export interface ProgressiveSliceResult<T> {
  slice: T[];
  total: number;
  offset: number;
  nextOffset: number;
  hasMore: boolean;
}

export function sliceWithHighlight<T extends { id: string }>(
  items: T[],
  offset: number,
  limit: number,
  highlightId?: string | null
): ProgressiveSliceResult<T> {
  const total = items.length;
  if (total === 0) {
    return { slice: [], total: 0, offset: 0, nextOffset: 0, hasMore: false };
  }

  const safeOffset = Math.min(total, Math.max(0, Math.floor(offset)));
  const safeLimit = Math.max(1, Math.floor(limit));
  let end = Math.min(total, safeOffset + safeLimit);

  if (safeOffset === 0 && highlightId) {
    const hiIdx = items.findIndex((item) => item.id === highlightId);
    if (hiIdx >= end) {
      end = Math.min(total, hiIdx + 8);
    }
  }

  return {
    slice: items.slice(safeOffset, end),
    total,
    offset: safeOffset,
    nextOffset: end,
    hasMore: end < total,
  };
}

export function computeNextBatchCount(
  currentCount: number,
  batchSize: number,
  total: number
): number {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeCurrent = Math.max(0, Math.floor(currentCount));
  const safeBatch = Math.max(1, Math.floor(batchSize));
  return Math.min(safeTotal, safeCurrent + safeBatch);
}

export function computeProgressPercent(loaded: number, total: number): number {
  if (total <= 0) return 0;
  const pct = Math.round((Math.max(0, loaded) / total) * 100);
  return Math.min(100, Math.max(0, pct));
}
