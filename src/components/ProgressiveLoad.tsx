"use client";

import React, { useEffect, useRef, useState } from "react";
import { computeProgressPercent } from "@/lib/progressiveLoad";
import styles from "./ProgressiveLoad.module.css";

interface LazySectionProps {
  id?: string;
  children: React.ReactNode;
  fallback: React.ReactNode;
  rootMargin?: string;
  forceMount?: boolean;
  className?: string;
}

export function LazySection({
  id,
  children,
  fallback,
  rootMargin = "240px 0px",
  forceMount = false,
  className,
}: LazySectionProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(forceMount);

  useEffect(() => {
    if (forceMount) {
      setMounted(true);
    }
  }, [forceMount]);

  useEffect(() => {
    if (mounted) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setMounted(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 240) {
      setMounted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 240) {
            setMounted(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted, rootMargin]);

  return (
    <div id={id} ref={ref} className={className} style={{ maxWidth: "100%", minWidth: 0 }}>
      {mounted ? children : fallback}
    </div>
  );
}

interface LoadMoreFooterProps {
  loadedCount: number;
  totalCount: number;
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  autoLoadOnScroll?: boolean;
  buttonLabel: string;
  loadingLabel: string;
  showingText: string;
  loadingSkeleton?: React.ReactNode;
  showAllLabel?: string;
  onShowAll?: () => void;
  buttonId?: string;
}

export function LoadMoreFooter({
  loadedCount,
  totalCount,
  hasMore,
  loading,
  onLoadMore,
  autoLoadOnScroll = false,
  buttonLabel,
  loadingLabel,
  showingText,
  loadingSkeleton,
  showAllLabel,
  onShowAll,
  buttonId,
}: LoadMoreFooterProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const triggeredForCountRef = useRef<number | null>(null);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    if (!loading) {
      triggeredForCountRef.current = null;
    }
  }, [loading, loadedCount]);

  useEffect(() => {
    if (!autoLoadOnScroll || !hasMore || loading) return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && triggeredForCountRef.current !== loadedCount) {
            triggeredForCountRef.current = loadedCount;
            onLoadMoreRef.current();
            break;
          }
        }
      },
      { rootMargin: "140px 0px", threshold: 0.01 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [autoLoadOnScroll, hasMore, loading, loadedCount]);

  const pct = computeProgressPercent(loadedCount, totalCount);

  return (
    <div>
      {loading && loadingSkeleton}

      <div className={styles.loadMoreCard}>
        <div className={styles.metaCol}>
          <span className={styles.showingText}>{showingText}</span>
          {totalCount > 0 && (
            <div className={styles.progressTrack} aria-hidden="true">
              <div className={styles.progressFill} style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>

        {hasMore && (
          <div className={styles.actionsRow}>
            <button
              type="button"
              id={buttonId}
              className={`btn btn-secondary ${styles.loadMoreBtn}`}
              disabled={loading}
              onClick={onLoadMore}
            >
              {loading && <span className={styles.spinnerDot} aria-hidden="true" />}
              <span>{loading ? loadingLabel : buttonLabel}</span>
            </button>

            {onShowAll && showAllLabel && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={loading}
                onClick={onShowAll}
              >
                {showAllLabel}
              </button>
            )}
          </div>
        )}
      </div>

      {autoLoadOnScroll && hasMore && (
        <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
      )}
    </div>
  );
}
