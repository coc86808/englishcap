"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { BrandLogo } from "@/components/BrandLogo";

export default function AuthPage() {
  const router = useRouter();
  const { handleAuthSuccess, t } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { identifier, password } : { name, email, phone, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      await handleAuthSuccess(data.user);
      router.push(data.user.role === "ADMIN" ? "/admin" : "/decks");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page-shell" style={{ maxWidth: 480 }}>
      <div className="paper-card" style={{ padding: 28 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <BrandLogo size={26} />
          <span style={{ fontWeight: 800, fontSize: "1.02rem", color: "var(--primary)", letterSpacing: "-0.02em" }}>
            EnglishCap
          </span>
          <span className="bn-text" style={{ fontWeight: 700, fontSize: "0.86rem", color: "var(--accent)" }}>
            ইংলিশক্যাপ
          </span>
        </div>
        <h1 style={{ fontSize: "1.45rem", marginBottom: 16 }}>{t("authModalTitle")}</h1>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === "login" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            {t("signInTab")}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === "register" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            {t("registerTab")}
          </button>
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div>}

        <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {mode === "login" ? (
            <div className="field-group">
              <label className="field-label">{t("identifierLabel")}</label>
              <input
                className="input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="student@email.com / 017XXXXXXXX"
                required
              />
            </div>
          ) : (
            <>
              <div className="field-group">
                <label className="field-label">{t("nameLabel")}</label>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t("emailLabel")}</label>
                <input
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t("phoneLabel")}</label>
                <input
                  className="input mono"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  required
                />
              </div>
            </>
          )}

          <div className="field-group">
            <label className="field-label">{t("passwordLabel")}</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "..." : mode === "login" ? t("signInBtn") : t("registerBtn")}
          </button>
        </form>
      </div>
    </div>
  );
}
