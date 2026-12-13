"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { BrandLogo } from "./BrandLogo";
import styles from "./AuthModal.module.css";

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, handleAuthSuccess, t } = useApp();
  const [mode, setMode] = useState<"login" | "register">(authModalMode);
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setError("");
    }
  }, [authModalOpen, authModalMode]);

  if (!authModalOpen) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { identifier, password }
          : { name, email, phone, password };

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
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true">
      <div className={styles.modal}>
        <div className={styles.topRow}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
              <BrandLogo size={24} />
              <span style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--primary)", letterSpacing: "-0.02em" }}>
                EnglishCap
              </span>
              <span className="bn-text" style={{ fontWeight: 700, fontSize: "0.82rem", color: "var(--accent)" }}>
                ইংলিশক্যাপ
              </span>
            </div>
            <h2 className={styles.title}>{t("authModalTitle")}</h2>
          </div>
          <button type="button" className={styles.closeBtn} onClick={closeAuthModal} aria-label="Close">
            ✕
          </button>
        </div>

        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tabBtn} ${mode === "login" ? styles.tabActive : ""}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            {t("signInTab")}
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${mode === "register" ? styles.tabActive : ""}`}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            {t("registerTab")}
          </button>
        </div>

        {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}

        <form className={styles.form} onSubmit={onSubmit}>
          {mode === "login" ? (
            <div className="field-group">
              <label className="field-label">{t("identifierLabel")}</label>
              <input
                className="input"
                type="text"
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
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tanvir Ahmed"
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
                  placeholder="student@email.com"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t("phoneLabel")}</label>
                <input
                  className="input mono"
                  type="tel"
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
