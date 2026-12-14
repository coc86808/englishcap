import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeNextBatchCount,
  computeProgressPercent,
  sliceWithHighlight,
} from "@/lib/progressiveLoad";
import { getOrLoadCached, invalidateServerCache } from "@/lib/serverCache";

const makeItems = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `row-${i + 1}`, idx: i + 1 }));

describe("progressiveLoad", () => {
  it("slices initial and subsequent batches with accurate nextOffset and hasMore", () => {
    const items = makeItems(65);
    const first = sliceWithHighlight(items, 0, 30);
    expect(first.slice).toHaveLength(30);
    expect(first.total).toBe(65);
    expect(first.offset).toBe(0);
    expect(first.nextOffset).toBe(30);
    expect(first.hasMore).toBe(true);

    const second = sliceWithHighlight(items, 30, 30);
    expect(second.slice).toHaveLength(30);
    expect(second.slice[0].id).toBe("row-31");
    expect(second.nextOffset).toBe(60);
    expect(second.hasMore).toBe(true);

    const last = sliceWithHighlight(items, 60, 30);
    expect(last.slice).toHaveLength(5);
    expect(last.nextOffset).toBe(65);
    expect(last.hasMore).toBe(false);
  });

  it("expands first slice to include a deep-linked highlighted row beyond limit", () => {
    const items = makeItems(120);
    const res = sliceWithHighlight(items, 0, 30, "row-51");
    expect(res.nextOffset).toBe(58);
    expect(res.slice.some((x) => x.id === "row-51")).toBe(true);
    expect(res.hasMore).toBe(true);
  });

  it("handles empty arrays cleanly", () => {
    const empty = sliceWithHighlight([], 0, 30, "row-1");
    expect(empty).toEqual({
      slice: [],
      total: 0,
      offset: 0,
      nextOffset: 0,
      hasMore: false,
    });
  });

  it("computes bounded batch counts and progress percentages", () => {
    expect(computeNextBatchCount(8, 10, 30)).toBe(18);
    expect(computeNextBatchCount(25, 10, 30)).toBe(30);
    expect(computeProgressPercent(30, 649)).toBe(5);
    expect(computeProgressPercent(649, 649)).toBe(100);
    expect(computeProgressPercent(5, 0)).toBe(0);
  });
});

describe("serverCache", () => {
  beforeEach(() => {
    invalidateServerCache();
  });

  it("caches loaded values, deduplicates concurrent calls, and invalidates by prefix", async () => {
    let calls = 0;
    const loader = vi.fn(async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return { count: calls };
    });

    const [a, b] = await Promise.all([
      getOrLoadCached("test_key", 5000, loader),
      getOrLoadCached("test_key", 5000, loader),
    ]);
    expect(a).toEqual({ count: 1 });
    expect(b).toEqual({ count: 1 });
    expect(loader).toHaveBeenCalledTimes(1);

    const c = await getOrLoadCached("test_key", 5000, loader);
    expect(c).toEqual({ count: 1 });
    expect(loader).toHaveBeenCalledTimes(1);

    invalidateServerCache("other_");
    expect(await getOrLoadCached("test_key", 5000, loader)).toEqual({ count: 1 });

    invalidateServerCache("test_");
    expect(await getOrLoadCached("test_key", 5000, loader)).toEqual({ count: 2 });
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
