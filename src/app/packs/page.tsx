"use client";

import React from "react";
import { useApp } from "@/context/AppContext";
import { ReadyPacksSection } from "@/components/ReadyPacksSection";

export default function ReadyPacksPage() {
  const { lang, t } = useApp();

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 24, borderBottom: "1px dashed var(--border-strong)", paddingBottom: 20 }}>
        <span className="badge badge-green" style={{ marginBottom: 10 }}>
          {t("heroBadge")}
        </span>
        <h1
          className={lang === "bn" ? "bn-text" : undefined}
          style={{
            fontSize: "clamp(1.55rem, 3vw, 2.2rem)",
            fontWeight: 800,
            letterSpacing: "-0.02em",
            marginBottom: 8,
          }}
        >
          {t("packsPageTitle")}
        </h1>
        <p
          className={lang === "bn" ? "bn-text" : undefined}
          style={{ color: "var(--ink-muted)", maxWidth: 740, fontSize: "0.98rem" }}
        >
          {t("packsPageSubtitle")}
        </p>
      </div>

      <ReadyPacksSection mode="full" />
    </div>
  );
}
