"use client";

import React, { useEffect, useState } from "react";
import { PublicStoreSettings } from "@/lib/pricing";
import { PricingTier } from "@/lib/pricing";
import { AdminSettingsSkeleton } from "@/components/Skeletons";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSettings(d.settings || null));
  }, []);

  if (!settings) {
    return <AdminSettingsSkeleton />;
  }

  function updateTier(idx: number, patch: Partial<PricingTier>) {
    if (!settings) return;
    const next = [...settings.tiers];
    next[idx] = { ...next[idx], ...patch };
    setSettings({ ...settings, tiers: next });
  }

  function addTier() {
    if (!settings) return;
    setSettings({
      ...settings,
      tiers: [
        ...settings.tiers,
        { maxCards: 300, priceBdt: 820, labelEn: "Custom Pack", labelBn: "কাস্টম প্যাক" },
      ],
    });
  }

  function removeTier(idx: number) {
    if (!settings) return;
    setSettings({
      ...settings,
      tiers: settings.tiers.filter((_, i) => i !== idx),
    });
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        setMsg("Pricing & payment settings saved successfully.");
      } else {
        setMsg(data.error || "Could not save settings.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveSettings} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: "1.55rem" }}>Configurable Pricing &amp; Payment Settings</h1>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}

      {/* Pricing Tiers */}
      <div className="paper-card" style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2 style={{ fontSize: "1.1rem", color: "var(--primary)" }}>Card Pack Tiers (BDT)</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addTier}>
            + Add Tier
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {settings.tiers.map((tier, idx) => (
            <div key={idx} style={{ display: "grid", gridTemplateColumns: "100px 110px 1fr 1fr auto", gap: 8, alignItems: "center" }}>
              <input
                className="input mono"
                type="number"
                value={tier.maxCards}
                onChange={(e) => updateTier(idx, { maxCards: Number(e.target.value) })}
                placeholder="Max Cards"
              />
              <input
                className="input mono"
                type="number"
                value={tier.priceBdt}
                onChange={(e) => updateTier(idx, { priceBdt: Number(e.target.value) })}
                placeholder="Price ৳"
              />
              <input
                className="input"
                value={tier.labelEn}
                onChange={(e) => updateTier(idx, { labelEn: e.target.value })}
                placeholder="English Label"
              />
              <input
                className="input bn-text"
                value={tier.labelBn}
                onChange={(e) => updateTier(idx, { labelBn: e.target.value })}
                placeholder="বাংলা লেবেল"
              />
              <button type="button" className="btn btn-danger btn-sm" onClick={() => removeTier(idx)}>
                ✕
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 18 }}>
          <div className="field-group">
            <label className="field-label">Extra Per-Card (৳)</label>
            <input
              className="input mono"
              type="number"
              value={settings.extraPerCardBdt}
              onChange={(e) => setSettings({ ...settings, extraPerCardBdt: Number(e.target.value) })}
            />
          </div>
          <div className="field-group">
            <label className="field-label">Min Order Cards</label>
            <input
              className="input mono"
              type="number"
              value={settings.minOrderCards}
              onChange={(e) => setSettings({ ...settings, minOrderCards: Number(e.target.value) })}
            />
          </div>
          <div className="field-group">
            <label className="field-label">Inside Dhaka (৳)</label>
            <input
              className="input mono"
              type="number"
              value={settings.deliveryInsideDhakaBdt}
              onChange={(e) => setSettings({ ...settings, deliveryInsideDhakaBdt: Number(e.target.value) })}
            />
          </div>
          <div className="field-group">
            <label className="field-label">Outside Dhaka (৳)</label>
            <input
              className="input mono"
              type="number"
              value={settings.deliveryOutsideDhakaBdt}
              onChange={(e) => setSettings({ ...settings, deliveryOutsideDhakaBdt: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      {/* Mobile Banking Settings */}
      <div className="paper-card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: "1.1rem", color: "var(--primary)", marginBottom: 14 }}>
          bKash / Nagad / Rocket Manual Payment Accounts
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 16 }}>
          {/* bKash */}
          <div style={{ padding: 14, background: "var(--bg-ivory)", borderRadius: 10, border: "1px solid var(--border)" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 10 }}>
              <input
                type="checkbox"
                checked={settings.bkashActive}
                onChange={(e) => setSettings({ ...settings, bkashActive: e.target.checked })}
              />
              bKash Active
            </label>
            <input
              className="input mono"
              style={{ marginBottom: 8 }}
              value={settings.bkashNumber}
              onChange={(e) => setSettings({ ...settings, bkashNumber: e.target.value })}
            />
            <select
              className="select"
              value={settings.bkashType}
              onChange={(e) => setSettings({ ...settings, bkashType: e.target.value })}
            >
              <option value="Personal">Personal</option>
              <option value="Merchant">Merchant</option>
              <option value="Agent">Agent</option>
            </select>
          </div>

          {/* Nagad */}
          <div style={{ padding: 14, background: "var(--bg-ivory)", borderRadius: 10, border: "1px solid var(--border)" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 10 }}>
              <input
                type="checkbox"
                checked={settings.nagadActive}
                onChange={(e) => setSettings({ ...settings, nagadActive: e.target.checked })}
              />
              Nagad Active
            </label>
            <input
              className="input mono"
              style={{ marginBottom: 8 }}
              value={settings.nagadNumber}
              onChange={(e) => setSettings({ ...settings, nagadNumber: e.target.value })}
            />
            <select
              className="select"
              value={settings.nagadType}
              onChange={(e) => setSettings({ ...settings, nagadType: e.target.value })}
            >
              <option value="Personal">Personal</option>
              <option value="Merchant">Merchant</option>
              <option value="Agent">Agent</option>
            </select>
          </div>

          {/* Rocket */}
          <div style={{ padding: 14, background: "var(--bg-ivory)", borderRadius: 10, border: "1px solid var(--border)" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 10 }}>
              <input
                type="checkbox"
                checked={settings.rocketActive}
                onChange={(e) => setSettings({ ...settings, rocketActive: e.target.checked })}
              />
              Rocket Active
            </label>
            <input
              className="input mono"
              style={{ marginBottom: 8 }}
              value={settings.rocketNumber}
              onChange={(e) => setSettings({ ...settings, rocketNumber: e.target.value })}
            />
            <select
              className="select"
              value={settings.rocketType}
              onChange={(e) => setSettings({ ...settings, rocketType: e.target.value })}
            >
              <option value="Personal">Personal</option>
              <option value="Merchant">Merchant</option>
              <option value="Agent">Agent</option>
            </select>
          </div>
        </div>

        <div className="field-group" style={{ marginBottom: 12 }}>
          <label className="field-label">Payment Instructions (English)</label>
          <textarea
            className="textarea"
            style={{ minHeight: 70 }}
            value={settings.paymentInstructionsEn}
            onChange={(e) => setSettings({ ...settings, paymentInstructionsEn: e.target.value })}
          />
        </div>
        <div className="field-group">
          <label className="field-label">Payment Instructions (বাংলা)</label>
          <textarea
            className="textarea bn-text"
            style={{ minHeight: 70 }}
            value={settings.paymentInstructionsBn}
            onChange={(e) => setSettings({ ...settings, paymentInstructionsBn: e.target.value })}
          />
        </div>
      </div>
    </form>
  );
}
