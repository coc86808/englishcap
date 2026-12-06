"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { BANGLADESH_DISTRICTS } from "@/lib/districts";
import { calculateOrderPrice, DEFAULT_PRICING_CONFIG, DeliveryZone, toPricingConfig } from "@/lib/pricing";
import { ReadyPackWithPricing } from "@/lib/readyPacks";

import styles from "./page.module.css";

type PaymentMethod = "COD" | "BKASH" | "NAGAD" | "ROCKET";

export default function OrderCheckoutPage() {
  const router = useRouter();
  const {
    lang,
    t,
    user,
    authLoading,
    openAuthModal,
    settings,
    studioDeckTitle,
    setStudioDeckTitle,
    studioCards,
    addCardsToStudio,
    loadPackIntoStudio,
  } = useApp();

  const [printLayout, setPrintLayout] = useState<"DUPLEX" | "FOLD">("DUPLEX");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>("INSIDE_DHAKA");
  const [district, setDistrict] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [senderPhone, setSenderPhone] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const [quickWords, setQuickWords] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [readyPacks, setReadyPacks] = useState<ReadyPackWithPricing[]>([]);
  const [loadingPackSlug, setLoadingPackSlug] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/packs", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.packs)) setReadyPacks(d.packs);
      })
      .catch(() => {
        // non-blocking
      });
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerPhone((prev) => prev || user.phone);
    }
  }, [user]);

  const pricingConfig = useMemo(
    () => (settings ? toPricingConfig(settings) : DEFAULT_PRICING_CONFIG),
    [settings]
  );

  const priceBreakdown = useMemo(
    () => calculateOrderPrice(studioCards.length, deliveryZone, pricingConfig),
    [studioCards.length, deliveryZone, pricingConfig]
  );

  function handleDistrictChange(val: string) {
    setDistrict(val);
    if (val === "Dhaka") {
      setDeliveryZone("INSIDE_DHAKA");
    } else {
      setDeliveryZone("OUTSIDE_DHAKA");
    }
  }

  async function handleQuickEnrich() {
    const words = quickWords
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 60);
    if (words.length === 0) return;
    setEnriching(true);
    try {
      const res = await fetch("/api/words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.words)) {
        addCardsToStudio(data.words);
        setQuickWords("");
      }
    } finally {
      setEnriching(false);
    }
  }

  async function handleQuickLoadPack(pack: ReadyPackWithPricing) {
    setError("");
    setLoadingPackSlug(pack.slug);
    try {
      const res = await fetch(`/api/packs/${encodeURIComponent(pack.slug)}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.cards)) {
        loadPackIntoStudio(pack.titleEn, data.cards);
      } else {
        setError(data?.error || "Could not load selected ready-made pack.");
      }
    } catch {
      setError("Network error while loading ready-made pack.");
    } finally {
      setLoadingPackSlug(null);
    }
  }

  function copyAccountNumber(num: string, key: string) {
    navigator.clipboard?.writeText(num);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1800);
  }

  const activeMfs = useMemo(() => {
    if (!settings) return null;
    if (paymentMethod === "BKASH") {
      return { name: "bKash", number: settings.bkashNumber, type: settings.bkashType };
    }
    if (paymentMethod === "NAGAD") {
      return { name: "Nagad", number: settings.nagadNumber, type: settings.nagadType };
    }
    if (paymentMethod === "ROCKET") {
      return { name: "Rocket", number: settings.rocketNumber, type: settings.rocketType };
    }
    return null;
  }, [paymentMethod, settings]);

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal({ type: "order" });
      return;
    }
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deckTitle: studioDeckTitle || "Custom Flashcard Set",
          printLayout,
          cards: studioCards,
          customerName,
          customerPhone,
          deliveryZone,
          district,
          address,
          deliveryNote,
          paymentMethod,
          senderPhone,
          trxId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order.");
        return;
      }
      router.push(`/orders?new=${encodeURIComponent(data.order.orderCode)}`);
    } catch {
      setError("Network error while submitting order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="container page-shell" style={{ maxWidth: 560, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 32 }}>
          <h1 style={{ fontSize: "1.4rem", marginBottom: 10 }}>{t("orderPageTitle")}</h1>
          <p style={{ color: "var(--ink-muted)", marginBottom: 18 }}>
            {t("authModalPreserve", { count: studioCards.length })}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAuthModal({ type: "order" })}
            >
              {t("navSignIn")}
            </button>
            <Link href="/packs" className="btn btn-secondary">
              {t("browsePacksCta")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <h1 style={{ fontSize: "1.7rem", marginBottom: 6 }}>{t("orderPageTitle")}</h1>
      <p style={{ color: "var(--ink-muted)", marginBottom: 24 }}>{t("orderPageSubtitle")}</p>

      <form onSubmit={handleSubmitOrder} className={styles.grid}>
        <div>
          {/* Deck & Quick Add */}
          <div className={`paper-card ${styles.sectionCard}`}>
            <h2 className={styles.sectionHeading}>
              1. Flashcard Set ({studioCards.length} {t("cardsCount")})
            </h2>
            <div className="field-group" style={{ marginBottom: 14 }}>
              <label className="field-label">Deck Title</label>
              <input
                className="input"
                value={studioDeckTitle}
                onChange={(e) => setStudioDeckTitle(e.target.value)}
              />
            </div>

            <div className="field-group" style={{ marginBottom: 14 }}>
              <label className="field-label">Print Format</label>
              <div className={styles.twoCol}>
                <label className={`${styles.payOption} ${printLayout === "DUPLEX" ? styles.payOptionActive : ""}`}>
                  <input
                    type="radio"
                    name="layout"
                    checked={printLayout === "DUPLEX"}
                    onChange={() => setPrintLayout("DUPLEX")}
                  />
                  <div>
                    <strong>Pre-Cut Double-Sided Cards (Duplex)</strong>
                    <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                      Front English / Back Bangla, trimmed &amp; ready to study.
                    </div>
                  </div>
                </label>
                <label className={`${styles.payOption} ${printLayout === "FOLD" ? styles.payOptionActive : ""}`}>
                  <input
                    type="radio"
                    name="layout"
                    checked={printLayout === "FOLD"}
                    onChange={() => setPrintLayout("FOLD")}
                  />
                  <div>
                    <strong>Cut-and-Fold A4 Sheets</strong>
                    <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                      4 foldable strips per A4 sheet.
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {readyPacks.length > 0 && (
              <div className={styles.packQuickBox}>
                <div style={{ fontWeight: 700, fontSize: "0.86rem", color: "var(--primary)" }}>
                  {t("orderPickPackTitle")}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                  {t("orderPickPackHint")}
                </div>
                <div className={styles.packQuickGrid}>
                  {readyPacks.map((pack) => {
                    const isLoading = loadingPackSlug === pack.slug;
                    return (
                      <button
                        key={pack.slug}
                        type="button"
                        className={styles.packQuickBtn}
                        disabled={loadingPackSlug !== null}
                        onClick={() => handleQuickLoadPack(pack)}
                      >
                        <span>
                          <strong style={{ display: "block", color: "var(--ink)" }}>
                            {isLoading
                              ? t("packLoadingBtn")
                              : lang === "bn"
                              ? pack.titleBn
                              : pack.titleEn}
                          </strong>
                          <span style={{ color: "var(--ink-muted)", fontSize: "0.76rem" }}>
                            {pack.cardCount} {t("cardsCount")}
                          </span>
                        </span>
                        <span className="mono" style={{ fontWeight: 800, color: "var(--primary)", flexShrink: 0 }}>
                          ৳{pack.priceBdt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="field-group">
              <label className="field-label">Need more words? Paste &amp; auto-enrich directly here</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  value={quickWords}
                  onChange={(e) => setQuickWords(e.target.value)}
                  placeholder="resilient, benevolent, candid, pragmatic..."
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={enriching || !quickWords.trim()}
                  onClick={handleQuickEnrich}
                >
                  {enriching ? "..." : "+ Add"}
                </button>
              </div>
            </div>
          </div>

          {/* Delivery Details */}
          <div className={`paper-card ${styles.sectionCard}`}>
            <h2 className={styles.sectionHeading}>2. {t("deliveryInfoTitle")}</h2>
            <div className={styles.twoCol} style={{ marginBottom: 14 }}>
              <div className="field-group">
                <label className="field-label">{t("nameLabel")}</label>
                <input
                  className="input"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t("phoneLabel")}</label>
                <input
                  className="input mono"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  required
                />
              </div>
            </div>

            <div className={styles.twoCol} style={{ marginBottom: 14 }}>
              <div className="field-group">
                <label className="field-label">{t("districtLabel")}</label>
                <select
                  className="select"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                >
                  {BANGLADESH_DISTRICTS.map((d) => (
                    <option key={d.en} value={d.en}>
                      {d.en} ({d.bn})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">{t("zoneLabel")}</label>
                <select
                  className="select"
                  value={deliveryZone}
                  onChange={(e) => setDeliveryZone(e.target.value as DeliveryZone)}
                >
                  <option value="INSIDE_DHAKA">
                    {t("insideDhaka")} (৳{pricingConfig.deliveryInsideDhakaBdt})
                  </option>
                  <option value="OUTSIDE_DHAKA">
                    {t("outsideDhaka")} (৳{pricingConfig.deliveryOutsideDhakaBdt})
                  </option>
                </select>
              </div>
            </div>

            <div className="field-group" style={{ marginBottom: 14 }}>
              <label className="field-label">{t("addressLabel")}</label>
              <textarea
                className="textarea"
                style={{ minHeight: 74 }}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House 12, Road 4, Dhanmondi, Dhaka"
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">{t("deliveryNoteLabel")}</label>
              <input
                className="input"
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="Call before arriving..."
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className={`paper-card ${styles.sectionCard}`}>
            <h2 className={styles.sectionHeading}>3. {t("paymentTitle")}</h2>

            <label className={`${styles.payOption} ${paymentMethod === "COD" ? styles.payOptionActive : ""}`}>
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === "COD"}
                onChange={() => setPaymentMethod("COD")}
              />
              <div>
                <strong>{t("codLabel")}</strong>
                <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{t("codDesc")}</div>
              </div>
            </label>

            {settings?.bkashActive && (
              <label className={`${styles.payOption} ${paymentMethod === "BKASH" ? styles.payOptionActive : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === "BKASH"}
                  onChange={() => setPaymentMethod("BKASH")}
                />
                <div>
                  <strong>bKash ({settings.bkashType})</strong>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                    Send Money &amp; enter TrxID
                  </div>
                </div>
              </label>
            )}

            {settings?.nagadActive && (
              <label className={`${styles.payOption} ${paymentMethod === "NAGAD" ? styles.payOptionActive : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === "NAGAD"}
                  onChange={() => setPaymentMethod("NAGAD")}
                />
                <div>
                  <strong>Nagad ({settings.nagadType})</strong>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                    Send Money &amp; enter TrxID
                  </div>
                </div>
              </label>
            )}

            {settings?.rocketActive && (
              <label className={`${styles.payOption} ${paymentMethod === "ROCKET" ? styles.payOptionActive : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === "ROCKET"}
                  onChange={() => setPaymentMethod("ROCKET")}
                />
                <div>
                  <strong>Rocket ({settings.rocketType})</strong>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                    Send Money &amp; enter TrxID
                  </div>
                </div>
              </label>
            )}

            {activeMfs && (
              <div className={styles.mfsBox}>
                <div style={{ fontSize: "0.86rem" }}>
                  {lang === "bn" ? settings?.paymentInstructionsBn : settings?.paymentInstructionsEn}
                </div>
                <div className={styles.mfsNumberRow}>
                  <div>
                    <div style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                      {activeMfs.name} ({activeMfs.type})
                    </div>
                    <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--primary)" }}>
                      {activeMfs.number}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyAccountNumber(activeMfs.number, activeMfs.name)}
                  >
                    {copiedKey === activeMfs.name ? t("copied") : t("copyNumber")}
                  </button>
                </div>

                <div className={styles.twoCol}>
                  <div className="field-group">
                    <label className="field-label">{t("senderPhoneLabel")}</label>
                    <input
                      className="input mono"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">{t("trxIdLabel")}</label>
                    <input
                      className="input mono"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="e.g., BGH7X9K2P1"
                      required
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Order Summary */}
        <aside className={`paper-card ${styles.summarySticky}`}>
          <h2 className={styles.sectionHeading}>{t("orderSummaryTitle")}</h2>
          <div className={styles.summaryLine}>
            <span>Total Cards</span>
            <strong className="mono">{studioCards.length}</strong>
          </div>
          <div className={styles.summaryLine}>
            <span>{t("cardsSubtotal")}</span>
            <strong className="mono">৳{priceBreakdown.cardsSubtotalBdt}</strong>
          </div>
          <div className={styles.summaryLine}>
            <span>{t("deliveryCharge")}</span>
            <strong className="mono">৳{priceBreakdown.deliveryChargeBdt}</strong>
          </div>
          <div className={styles.summaryTotal}>
            <span>{t("totalPayable")}</span>
            <span className="mono">৳{priceBreakdown.totalBdt}</span>
          </div>

          {!priceBreakdown.valid && (
            <div className="alert alert-error" style={{ marginTop: 12 }}>
              {t("minOrderWarning", { min: pricingConfig.minOrderCards })}
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ marginTop: 12 }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 16 }}
            disabled={!priceBreakdown.valid || submitting}
          >
            {submitting ? "Placing Order..." : t("placeOrderBtn")}
          </button>
        </aside>
      </form>
    </div>
  );
}
