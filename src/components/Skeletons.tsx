import React from "react";
import styles from "./Skeletons.module.css";

function Block({
  width = "100%",
  height = 14,
  pill = false,
  style,
}: {
  width?: string | number;
  height?: number;
  pill?: boolean;
  style?: React.CSSProperties;
}) {
  const resolvedWidth =
    typeof width === "number" ? `min(${width}px, 100%)` : width;
  return (
    <div
      className={`skeleton-block${pill ? " skeleton-pill" : ""}`}
      style={{ width: resolvedWidth, maxWidth: "100%", height, ...style }}
      aria-hidden="true"
    />
  );
}

export function PackCardSkeleton() {
  return (
    <div
      className="paper-card skeleton-card-shimmer"
      style={{
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        minHeight: 300,
      }}
      aria-busy="true"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Block width={132} height={24} pill />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
          <Block width={58} height={24} />
          <Block width={68} height={11} />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Block width="78%" height={20} />
        <Block width="96%" height={13} />
        <Block width="70%" height={13} />
      </div>

      <Block width="100%" height={30} />

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <Block width={64} height={24} />
        <Block width={72} height={24} />
        <Block width={84} height={24} />
        <Block width={68} height={24} />
        <Block width={62} height={24} />
      </div>

      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8, paddingTop: 6 }}>
        <Block width="100%" height={40} style={{ borderRadius: 10 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
          <Block width="100%" height={30} />
          <Block width="100%" height={30} />
          <Block width="100%" height={30} />
        </div>
      </div>
    </div>
  );
}

export function BookPageSkeleton() {
  return (
    <div className="container page-shell" data-skeleton="book" aria-busy="true">
      <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 8 }}>
        <Block width={310} height={30} />
        <Block width={460} height={15} style={{ maxWidth: "90%" }} />
      </div>

      <div className={styles.bookGrid}>
        {/* Left Unit & Lesson Sidebar Skeleton */}
        <aside className="paper-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
          <Block width="100%" height={38} style={{ borderRadius: 10 }} />
          {[0, 1, 2].map((u) => (
            <div key={u} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Block width={140 + u * 18} height={13} />
              <Block width="95%" height={30} />
              <Block width="88%" height={30} />
              <Block width="92%" height={30} />
            </div>
          ))}
        </aside>

        {/* Right Passage Reader Skeleton */}
        <article className="paper-card" style={{ padding: "28px 32px", display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 220 }}>
              <Block width={86} height={22} pill />
              <Block width={260} height={26} style={{ maxWidth: "100%" }} />
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Block width={150} height={32} />
              <Block width={190} height={32} />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 11, marginTop: 6 }}>
            <Block width="97%" height={15} />
            <Block width="94%" height={15} />
            <Block width="100%" height={15} />
            <Block width="88%" height={15} />
            <Block width="64%" height={15} />
            <div style={{ height: 6 }} />
            <Block width="98%" height={15} />
            <Block width="92%" height={15} />
            <Block width="96%" height={15} />
            <Block width="84%" height={15} />
            <Block width="71%" height={15} />
          </div>
        </article>
      </div>
    </div>
  );
}

export function WordDrawerSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true">
      <Block width={140} height={14} />
      <Block width={210} height={28} />
      <Block width="95%" height={14} />
      <Block width="82%" height={14} />
      <Block width="76%" height={14} />
      <Block width="68%" height={14} />
      <Block width="100%" height={40} style={{ borderRadius: 10, marginTop: 4 }} />
    </div>
  );
}

export function BoardQuestionsSkeleton() {
  return (
    <div className="container page-shell" data-skeleton="board-questions" aria-busy="true">
      <Block width={340} height={28} style={{ maxWidth: "85%", marginBottom: 16 }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
        <Block width={300} height={40} style={{ maxWidth: "100%", borderRadius: 10 }} />
        <Block width={160} height={40} style={{ borderRadius: 10 }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <Block width={108} height={24} pill />
                <Block width={76} height={24} pill />
              </div>
              <Block width={210} height={32} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <Block width="98%" height={14} />
              <Block width="95%" height={14} />
              <Block width="78%" height={14} />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {[130, 118, 142, 126, 112, 134, 122, 140].map((w, idx) => (
                <Block key={idx} width={w} height={24} pill />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdmissionListSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }} data-skeleton="admission-list" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="paper-card skeleton-card-shimmer" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Block width={54} height={22} pill />
              <Block width={118} height={22} pill />
              <Block width={145} height={22} pill />
            </div>
            <Block width={98} height={22} pill />
          </div>
          <Block width="86%" height={18} />
          <div className={styles.studyTwoCol}>
            <Block width="100%" height={40} style={{ borderRadius: 10 }} />
            <Block width="100%" height={40} style={{ borderRadius: 10 }} />
            <Block width="100%" height={40} style={{ borderRadius: 10 }} />
            <Block width="100%" height={40} style={{ borderRadius: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MasterChartSkeleton() {
  return (
    <div className="paper-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }} data-skeleton="master-chart" aria-busy="true">
      <div style={{ display: "grid", gridTemplateColumns: "48px 1.1fr 1.4fr 1.4fr 1.1fr", gap: 12, paddingBottom: 10, borderBottom: "1.5px solid var(--border)" }}>
        <Block width="80%" height={14} />
        <Block width="60%" height={14} />
        <Block width="70%" height={14} />
        <Block width="70%" height={14} />
        <Block width="65%" height={14} />
      </div>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: "48px 1.1fr 1.4fr 1.4fr 1.1fr",
            gap: 12,
            paddingBottom: 10,
            borderBottom: i < 7 ? "1px solid var(--border)" : "none",
          }}
        >
          <Block width={28} height={16} />
          <Block width="80%" height={16} />
          <Block width="90%" height={16} />
          <Block width="85%" height={16} />
          <Block width="75%" height={16} />
        </div>
      ))}
    </div>
  );
}

export function StudySetupSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }} aria-busy="true">
      <div className={styles.studyTwoCol}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Block width={110} height={14} />
          <Block width="100%" height={42} style={{ borderRadius: 10 }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Block width={110} height={14} />
          <Block width="100%" height={42} style={{ borderRadius: 10 }} />
        </div>
      </div>

      <div style={{ padding: 14, borderRadius: 10, border: "1px solid var(--border)", display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Block width={110} height={30} />
        <Block width={160} height={30} />
        <Block width={175} height={30} />
        <Block width={150} height={30} />
      </div>

      <div className={styles.studyThreeCol}>
        {[0, 1, 2].map((col) => (
          <div key={col} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Block width={120} height={14} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <Block width={96} height={32} />
              <Block width={88} height={32} />
              <Block width={82} height={32} />
            </div>
          </div>
        ))}
      </div>

      <Block width="100%" height={58} style={{ borderRadius: 10 }} />

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Block width={180} height={42} style={{ borderRadius: 10 }} />
        <Block width={200} height={42} style={{ borderRadius: 10 }} />
      </div>
    </div>
  );
}

export function StudyPageSkeleton() {
  return (
    <div className="container page-shell" data-skeleton="study" aria-busy="true">
      <div style={{ marginBottom: 22, paddingBottom: 18, borderBottom: "1px dashed var(--border-strong)", display: "flex", flexDirection: "column", gap: 10 }}>
        <Block width={175} height={24} pill />
        <Block width={380} height={32} style={{ maxWidth: "90%" }} />
        <Block width={540} height={15} style={{ maxWidth: "95%" }} />
      </div>
      <div style={{ display: "inline-flex", gap: 8, marginBottom: 22 }}>
        <Block width={220} height={38} />
        <Block width={170} height={38} />
      </div>
      <div className="paper-card" style={{ padding: 24 }}>
        <StudySetupSkeleton />
      </div>
    </div>
  );
}

export function FlashcardStageSkeleton() {
  return (
    <div style={{ maxWidth: 680, margin: "0 auto" }} aria-busy="true">
      <div
        className="paper-card skeleton-card-shimmer"
        style={{
          minHeight: 360,
          padding: 28,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ width: "100%", display: "flex", justifyContent: "space-between" }}>
          <Block width={96} height={24} pill />
          <Block width={72} height={24} pill />
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <Block width={78} height={22} pill />
          <Block width={210} height={38} />
          <Block width={110} height={16} />
          <Block width={92} height={32} />
        </div>
        <Block width={240} height={14} />
      </div>
    </div>
  );
}

export function DecksGridSkeleton() {
  return (
    <div className={styles.decksGrid} aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <Block width="62%" height={22} />
            <Block width={68} height={22} pill />
          </div>
          <Block width="88%" height={14} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <Block width={108} height={30} />
            <Block width={78} height={30} />
            <Block width={86} height={30} />
            <Block width={98} height={30} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrdersListSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }} aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <Block width={230} height={20} />
            <div style={{ display: "flex", gap: 8 }}>
              <Block width={110} height={24} pill />
              <Block width={58} height={24} />
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[90, 125, 86, 84, 92].map((w, idx) => (
              <Block key={idx} width={w} height={22} pill />
            ))}
          </div>
          <Block width="78%" height={14} />
          <Block width={160} height={32} />
        </div>
      ))}
    </div>
  );
}

export function AdminLayoutSkeleton() {
  return (
    <div className="container page-shell" aria-busy="true">
      <div className={styles.adminGrid}>
        <aside className="paper-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
          <Block width={130} height={14} />
          <Block width="100%" height={34} />
          <Block width="100%" height={34} />
          <Block width="100%" height={34} />
          <Block width="100%" height={34} />
        </aside>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className={styles.adminMetrics}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="paper-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                <Block width="70%" height={12} />
                <Block width="45%" height={26} />
              </div>
            ))}
          </div>
          <div className="paper-card" style={{ padding: 20 }}>
            <AdminRowsSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminRowsSkeleton() {
  return (
    <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: "1.1fr 1.4fr 0.7fr 1fr 0.7fr 0.9fr 0.8fr",
            gap: 12,
            paddingBottom: 12,
            borderBottom: i < 4 ? "1px solid var(--border)" : "none",
          }}
        >
          <Block width="85%" height={16} />
          <Block width="90%" height={16} />
          <Block width="60%" height={16} />
          <Block width="75%" height={16} />
          <Block width="70%" height={16} />
          <Block width="80%" height={22} pill />
          <Block width="85%" height={28} />
        </div>
      ))}
    </div>
  );
}

export function AdminSettingsSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }} aria-busy="true">
      <div className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <Block width={220} height={24} />
        <Block width="100%" height={42} />
        <Block width="100%" height={42} />
        <Block width="100%" height={42} />
      </div>
      <div className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <Block width={240} height={24} />
        <div className={styles.studyTwoCol}>
          <Block width="100%" height={42} />
          <Block width="100%" height={42} />
        </div>
      </div>
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className="container page-shell" data-skeleton="profile" aria-busy="true">
      <div className="paper-card" style={{ padding: 24, marginBottom: 22, display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 18, alignItems: "center" }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Block width={64} height={64} style={{ borderRadius: 999 }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Block width={210} height={24} />
            <Block width={260} height={14} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <Block width={104} height={64} style={{ borderRadius: 10 }} />
          <Block width={104} height={64} style={{ borderRadius: 10 }} />
          <Block width={104} height={64} style={{ borderRadius: 10 }} />
        </div>
      </div>
      <div className={styles.studyTwoCol}>
        <div className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
          <Block width={220} height={22} />
          <Block width="100%" height={40} />
          <Block width="100%" height={40} />
          <Block width="100%" height={40} />
          <Block width="100%" height={84} />
          <Block width={190} height={42} style={{ borderRadius: 10 }} />
        </div>
        <div className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
          <Block width={180} height={22} />
          <Block width="100%" height={40} />
          <Block width="100%" height={40} />
          <Block width="100%" height={40} />
          <Block width={170} height={42} style={{ borderRadius: 10 }} />
        </div>
      </div>
    </div>
  );
}

export function StudioSectionSkeleton() {
  return (
    <section
      style={{ marginTop: 48, maxWidth: "100%", overflow: "hidden" }}
      aria-busy="true"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            flex: 1,
            minWidth: 0,
          }}
        >
          <Block width={270} height={26} style={{ maxWidth: "85%" }} />
          <Block width={440} height={14} style={{ maxWidth: "95%" }} />
        </div>
        <Block width={86} height={28} pill style={{ flexShrink: 0 }} />
      </div>

      <div className={styles.studioGrid}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
          <div className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <Block width={220} height={34} style={{ borderRadius: 10 }} />
            <div style={{ display: "flex", gap: 10, minWidth: 0 }}>
              <Block width="100%" height={42} style={{ borderRadius: 10, flex: 1, minWidth: 0 }} />
              <Block width={110} height={42} style={{ borderRadius: 10, flexShrink: 0 }} />
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[0, 1, 2, 3].map((i) => (
                <Block key={i} width={78} height={24} pill />
              ))}
            </div>
          </div>
          {[0, 1].map((i) => (
            <div key={i} className="paper-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <Block width={160} height={22} />
              <Block width={190} height={18} />
              <Block width="82%" height={14} />
            </div>
          ))}
        </div>

        <div className="paper-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <Block width={210} height={20} />
          <Block width="100%" height={240} style={{ borderRadius: 10 }} />
          <div style={{ display: "flex", gap: 8 }}>
            <Block width="100%" height={36} style={{ borderRadius: 10 }} />
            <Block width="100%" height={36} style={{ borderRadius: 10 }} />
          </div>
        </div>
      </div>
    </section>
  );
}

export function EditorialSectionSkeleton() {
  return (
    <section
      style={{ marginTop: 52, maxWidth: "100%", overflow: "hidden" }}
      aria-busy="true"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18, minWidth: 0 }}>
        <Block width={240} height={26} style={{ maxWidth: "85%" }} />
        <Block width={420} height={14} style={{ maxWidth: "95%" }} />
      </div>
      <div className={styles.studyThreeCol}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="paper-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 10 }}>
            <Block width={34} height={14} />
            <Block width="72%" height={20} />
            <Block width="94%" height={13} />
            <Block width="80%" height={13} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function LessonPassageSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 10 }} aria-busy="true">
      <Block width="96%" height={15} />
      <Block width="92%" height={15} />
      <Block width="100%" height={15} />
      <Block width="87%" height={15} />
      <Block width="66%" height={15} />
      <div style={{ height: 4 }} />
      <Block width="95%" height={15} />
      <Block width="89%" height={15} />
      <Block width="98%" height={15} />
      <Block width="72%" height={15} />
    </div>
  );
}

export function ChartRowsMoreSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="paper-card"
      style={{ marginTop: 12, padding: 14, display: "flex", flexDirection: "column", gap: 12, overflow: "hidden" }}
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: "48px minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1.2fr) 72px",
            gap: 10,
            alignItems: "center",
            paddingBottom: i < count - 1 ? 10 : 0,
            borderBottom: i < count - 1 ? "1px solid var(--border)" : "none",
          }}
        >
          <Block width={40} height={14} />
          <Block width="85%" height={22} />
          <Block width="90%" height={16} />
          <Block width="80%" height={16} />
          <Block width="100%" height={26} />
        </div>
      ))}
    </div>
  );
}

export function CardBatchSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }} aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="paper-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Block width={54} height={22} pill />
              <Block width={118} height={22} pill />
              <Block width={132} height={22} pill />
            </div>
            <Block width={104} height={28} />
          </div>
          <Block width="88%" height={18} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: 8 }}>
            <Block width="100%" height={40} style={{ borderRadius: 8 }} />
            <Block width="100%" height={40} style={{ borderRadius: 8 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

