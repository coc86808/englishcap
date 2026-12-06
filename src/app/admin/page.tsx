"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClientFlashcard, ClientOrder } from "@/lib/types";
import { AdminRowsSkeleton } from "@/components/Skeletons";
import styles from "./admin.module.css";

interface AdminMetrics {
  pendingOrders: number;
  readyToPrint: number;
  shipped: number;
  delivered: number;
  totalRevenueBdt: number;
  totalStudents: number;
}

const STATUSES = ["ALL", "PENDING", "PAYMENT_VERIFIED", "PRINTING", "SHIPPED", "DELIVERED", "CANCELLED"];
const PAYMENTS = ["ALL", "COD", "BKASH", "NAGAD", "ROCKET"];

export default function AdminOrdersPage() {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Inspector Drawer
  const [selected, setSelected] = useState<ClientOrder | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editVerified, setEditVerified] = useState(false);
  const [editTracking, setEditTracking] = useState("");
  const [editAdminNote, setEditAdminNote] = useState("");
  const [editCards, setEditCards] = useState<ClientFlashcard[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        payment: paymentFilter,
        q: search,
      });
      const res = await fetch(`/api/admin/orders?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMetrics(data.metrics);
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, paymentFilter, search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  function openInspector(order: ClientOrder) {
    setSelected(order);
    setEditStatus(order.status);
    setEditVerified(order.paymentVerified);
    setEditTracking(order.trackingNote || "");
    setEditAdminNote(order.adminNote || "");
    setMsg("");
    try {
      const parsed = JSON.parse(order.cardsSnapshotJson || "[]");
      setEditCards(Array.isArray(parsed) ? parsed : []);
    } catch {
      setEditCards([]);
    }
  }

  async function saveOrderUpdates() {
    if (!selected) return;
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch(`/api/admin/orders/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          paymentVerified: editVerified,
          trackingNote: editTracking,
          adminNote: editAdminNote,
          cards: editCards,
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setSelected(data.order);
        setMsg("Order updated and synced to student.");
        loadOrders();
      } else {
        setMsg(data.error || "Update failed.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: "1.55rem", marginBottom: 16 }}>Orders Management Dashboard</h1>

      {metrics && (
        <div className={styles.metricsGrid}>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Pending</div>
            <div className={`${styles.metricValue} mono`}>{metrics.pendingOrders}</div>
          </div>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Ready / Print</div>
            <div className={`${styles.metricValue} mono`}>{metrics.readyToPrint}</div>
          </div>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Shipped</div>
            <div className={`${styles.metricValue} mono`}>{metrics.shipped}</div>
          </div>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Delivered</div>
            <div className={`${styles.metricValue} mono`}>{metrics.delivered}</div>
          </div>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Revenue</div>
            <div className={`${styles.metricValue} mono`}>৳{metrics.totalRevenueBdt}</div>
          </div>
          <div className={`paper-card ${styles.metricCard}`}>
            <div className={styles.metricLabel}>Students</div>
            <div className={`${styles.metricValue} mono`}>{metrics.totalStudents}</div>
          </div>
        </div>
      )}

      <div className={styles.filterRow}>
        <input
          className="input"
          style={{ maxWidth: 280 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search EC code, name, phone, TrxID..."
        />
        <select
          className="select"
          style={{ maxWidth: 190 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s === "ALL" ? "All Statuses" : s}</option>
          ))}
        </select>
        <select
          className="select"
          style={{ maxWidth: 160 }}
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
        >
          {PAYMENTS.map((p) => (
            <option key={p} value={p}>{p === "ALL" ? "All Payments" : p}</option>
          ))}
        </select>
      </div>

      <div className="paper-card table-wrap">
        {loading ? (
          <AdminRowsSkeleton />
        ) : orders.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--ink-muted)" }}>
            No orders found matching your filters.
          </div>
        ) : (
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Cards</th>
                <th>Payment</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <div className="mono" style={{ fontWeight: 700, color: "var(--primary)" }}>{o.orderCode}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                      {o.createdAt.slice(0, 10)}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{o.customerName}</div>
                    <div className="mono" style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                      {o.customerPhone} · {o.district}
                    </div>
                  </td>
                  <td className="mono">{o.cardCount} ({o.printLayout})</td>
                  <td>
                    <div>{o.paymentMethod}</div>
                    {o.trxId && <div className="mono" style={{ fontSize: "0.76rem" }}>{o.trxId}</div>}
                  </td>
                  <td className="mono" style={{ fontWeight: 700 }}>৳{o.totalBdt}</td>
                  <td>
                    <span className={`badge ${o.status === "CANCELLED" ? "badge-danger" : "badge-green"}`}>
                      {o.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openInspector(o)}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Inspector Drawer */}
      {selected && (
        <div className={styles.drawerBackdrop} onClick={() => setSelected(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--primary)" }}>
                  {selected.orderCode}
                </div>
                <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>{selected.deckTitle}</div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>
                ✕
              </button>
            </div>

            {msg && <div className="alert alert-success">{msg}</div>}

            {/* Customer Info + WhatsApp + Copy */}
            <div className="paper-card" style={{ padding: 14, background: "var(--bg-ivory)" }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>{selected.customerName}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <span className="mono">{selected.customerPhone}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigator.clipboard?.writeText(selected.customerPhone)}
                >
                  Copy Phone
                </button>
                <a
                  href={`https://wa.me/88${selected.customerPhone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  WhatsApp
                </a>
              </div>
              <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                {selected.address}, {selected.district} ({selected.deliveryZone})
              </div>
              {selected.deliveryNote && (
                <div style={{ fontSize: "0.84rem", marginTop: 4 }}>Note: {selected.deliveryNote}</div>
              )}
            </div>

            {/* 1-Click Print-Ready PDF Downloads */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a
                href={`/api/admin/orders/${selected.id}/pdf?layout=DUPLEX&packingSlip=1`}
                className="btn btn-primary btn-sm"
              >
                Download Print PDF (Duplex A4 + Packing Slip)
              </a>
              <a
                href={`/api/admin/orders/${selected.id}/pdf?layout=FOLD&packingSlip=1`}
                className="btn btn-accent btn-sm"
              >
                Download Print PDF (Cut-and-Fold A4 + Packing Slip)
              </a>
            </div>

            {/* Payment & Status Controls */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field-group">
                <label className="field-label">Order Status</label>
                <select
                  className="select"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                >
                  {STATUSES.filter((s) => s !== "ALL").map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Payment ({selected.paymentMethod})</label>
                <label style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={editVerified}
                    onChange={(e) => setEditVerified(e.target.checked)}
                  />
                  <span>Payment Verified</span>
                </label>
              </div>
            </div>

            {selected.paymentMethod !== "COD" && (
              <div style={{ fontSize: "0.86rem", padding: 10, background: "var(--bg-sage)", borderRadius: 8 }}>
                <strong>Sender:</strong> <span className="mono">{selected.senderPhone}</span> ·{" "}
                <strong>TrxID:</strong> <span className="mono">{selected.trxId}</span>
              </div>
            )}

            <div className="field-group">
              <label className="field-label">Courier Tracking Note (Visible to Student)</label>
              <input
                className="input"
                value={editTracking}
                onChange={(e) => setEditTracking(e.target.value)}
                placeholder="e.g., Steadfast Consignment #SF-849201"
              />
            </div>

            <div className="field-group">
              <label className="field-label">Internal Admin Note</label>
              <input
                className="input"
                value={editAdminNote}
                onChange={(e) => setEditAdminNote(e.target.value)}
              />
            </div>

            {/* Pre-print Card Typo Editor */}
            <div>
              <h3 style={{ fontSize: "0.95rem", marginBottom: 8 }}>
                Pre-Print Card List &amp; Typo Editor ({editCards.length} cards)
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 260, overflowY: "auto" }}>
                {editCards.map((c, idx) => (
                  <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 6 }}>
                    <input
                      className="input"
                      value={c.word}
                      onChange={(e) => {
                        const next = [...editCards];
                        next[idx] = { ...next[idx], word: e.target.value };
                        setEditCards(next);
                      }}
                    />
                    <input
                      className="input bn-text"
                      value={c.banglaMeaning}
                      onChange={(e) => {
                        const next = [...editCards];
                        next[idx] = { ...next[idx], banglaMeaning: e.target.value };
                        setEditCards(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={saveOrderUpdates}
            >
              {saving ? "Saving..." : "Save Order & Sync to Student"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
