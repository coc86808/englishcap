"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { ClientOrder } from "@/lib/types";
import { OrdersListSkeleton } from "@/components/Skeletons";

const STEPS = ["PENDING", "PAYMENT_VERIFIED", "PRINTING", "SHIPPED", "DELIVERED"] as const;

export default function OrdersHistoryPage() {
  const { user, authLoading, openAuthModal, t } = useApp();
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      fetch("/api/orders", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setOrders(d.orders || []))
        .finally(() => setLoading(false));
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user]);

  if (!authLoading && !user) {
    return (
      <div className="container page-shell" style={{ maxWidth: 560, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 32 }}>
          <h1 style={{ fontSize: "1.35rem", marginBottom: 10 }}>{t("myOrdersTitle")}</h1>
          <p style={{ color: "var(--ink-muted)", marginBottom: 16 }}>
            Sign in to track your printed flashcard orders.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openAuthModal(null)}>
            {t("navSignIn")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <h1 style={{ fontSize: "1.6rem", marginBottom: 20 }}>{t("myOrdersTitle")}</h1>

      {loading ? (
        <OrdersListSkeleton />
      ) : orders.length === 0 ? (
        <div className="paper-card-dashed" style={{ padding: 32, textAlign: "center", color: "var(--ink-muted)" }}>
          {t("noOrdersYet")}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {orders.map((order) => {
            const stepIdx = STEPS.indexOf(order.status as (typeof STEPS)[number]);
            let snapshotCards: Array<{ word: string; banglaMeaning?: string }> = [];
            try {
              snapshotCards = JSON.parse(order.cardsSnapshotJson || "[]");
            } catch {
              snapshotCards = [];
            }

            return (
              <div key={order.id} className="paper-card" style={{ padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                  <div>
                    <span className="mono" style={{ fontWeight: 800, fontSize: "1.05rem", color: "var(--primary)" }}>
                      {order.orderCode}
                    </span>
                    <span style={{ marginLeft: 10, fontWeight: 600 }}>{order.deckTitle}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span className={`badge ${order.status === "CANCELLED" ? "badge-danger" : "badge-green"}`}>
                      {order.status.replace("_", " ")}
                    </span>
                    <span className="mono" style={{ fontWeight: 700 }}>৳{order.totalBdt}</span>
                  </div>
                </div>

                {/* Live status timeline */}
                {order.status !== "CANCELLED" && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                    {STEPS.map((st, idx) => {
                      const done = idx <= stepIdx;
                      return (
                        <span
                          key={st}
                          className={`badge ${done ? "badge-green" : ""}`}
                          style={{ opacity: done ? 1 : 0.55 }}
                        >
                          {done ? "✓ " : ""}
                          {st.replace("_", " ")}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div style={{ fontSize: "0.88rem", color: "var(--ink-muted)", display: "flex", flexWrap: "wrap", gap: 16 }}>
                  <span><strong>Cards:</strong> {order.cardCount} ({order.printLayout})</span>
                  <span><strong>Payment:</strong> {order.paymentMethod} {order.paymentVerified ? "(Verified)" : ""}</span>
                  {order.trxId && <span><strong>TrxID:</strong> <span className="mono">{order.trxId}</span></span>}
                  <span><strong>Destination:</strong> {order.district} ({order.deliveryZone === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"})</span>
                </div>

                {order.trackingNote && (
                  <div className="alert alert-success" style={{ marginTop: 12 }}>
                    <strong>Courier / Tracking Update:</strong> {order.trackingNote}
                  </div>
                )}

                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
                  >
                    {expandedId === order.id ? "Hide Word List" : `View ${snapshotCards.length} Ordered Words`}
                  </button>
                </div>

                {expandedId === order.id && (
                  <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {snapshotCards.map((c, idx) => (
                      <span key={idx} className="badge">
                        {c.word} {c.banglaMeaning ? `— ${c.banglaMeaning}` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
