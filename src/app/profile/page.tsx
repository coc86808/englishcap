"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { BANGLADESH_DISTRICTS } from "@/lib/districts";
import { getPasswordStrength } from "@/lib/profileValidation";
import { ProfilePageSkeleton } from "@/components/Skeletons";
import { UserProgressGraph } from "@/components/UserProgressGraph";
import styles from "./page.module.css";

interface ProfileDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  college: string;
  hscBatch: string;
  group: string;
  district: string;
  address: string;
  bio: string;
  createdAt: string;
}

interface ProfileStatsDto {
  deckCount: number;
  cardCount: number;
  orderCount: number;
}

interface RecentDeckDto {
  id: string;
  title: string;
  cardCount: number;
  updatedAt: string;
}

interface RecentOrderDto {
  id: string;
  orderCode: string;
  deckTitle: string;
  cardCount: number;
  totalBdt: number;
  status: string;
  createdAt: string;
}

export default function ProfilePage() {
  const {
    t,
    lang,
    setLang,
    theme,
    setTheme,
    user,
    authLoading,
    refreshUser,
    logout,
    openAuthModal,
  } = useApp();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [stats, setStats] = useState<ProfileStatsDto>({
    deckCount: 0,
    cardCount: 0,
    orderCount: 0,
  });
  const [recentDecks, setRecentDecks] = useState<RecentDeckDto[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrderDto[]>([]);

  // Profile edit form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [college, setCollege] = useState("");
  const [hscBatch, setHscBatch] = useState("");
  const [group, setGroup] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const p: ProfileDto = data.profile;
        setProfile(p);
        setName(p.name || "");
        setEmail(p.email || "");
        setPhone(p.phone || "");
        setCollege(p.college || "");
        setHscBatch(p.hscBatch || "");
        setGroup(p.group || "");
        setDistrict(p.district || "");
        setAddress(p.address || "");
        setBio(p.bio || "");
        setStats(data.stats || { deckCount: 0, cardCount: 0, orderCount: 0 });
        setRecentDecks(data.recentDecks || []);
        setRecentOrders(data.recentOrders || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      loadProfile();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          college,
          hscBatch,
          group,
          district,
          address,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({ type: "error", text: data.error || "Could not update profile." });
        return;
      }
      if (data.profile) {
        setProfile(data.profile);
        setPhone(data.profile.phone);
        setEmail(data.profile.email);
      }
      await refreshUser();
      setProfileMsg({ type: "success", text: t("profileSavedMsg") });
    } catch {
      setProfileMsg({ type: "error", text: "Network error while saving profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwMsg({ type: "error", text: data.error || "Could not change password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg({ type: "success", text: t("profilePwUpdatedMsg") });
    } catch {
      setPwMsg({ type: "error", text: "Network error while updating password." });
    } finally {
      setSavingPw(false);
    }
  }

  if (authLoading || loading) {
    return <ProfilePageSkeleton />;
  }

  if (!user) {
    return (
      <div className="container page-shell" style={{ maxWidth: 560, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 34 }}>
          <h1 style={{ fontSize: "1.45rem", marginBottom: 10 }}>{t("profileTitle")}</h1>
          <p style={{ color: "var(--ink-muted)", marginBottom: 20 }}>
            {t("profileSignInPrompt")}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openAuthModal(null)}>
            {t("navSignIn")}
          </button>
        </div>
      </div>
    );
  }

  const strength = getPasswordStrength(newPassword);
  const initials = (profile?.name || user.name || "U")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join("");
  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";

  return (
    <div className="container page-shell">
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: "1.65rem" }}>{t("profileTitle")}</h1>
        <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem", marginTop: 4 }}>
          {t("profileSubtitle")}
        </p>
      </div>

      {/* Overview Header Card */}
      <section className={`paper-card ${styles.heroCard}`}>
        <div className={styles.identityRow}>
          <div className={styles.avatarCircle} aria-hidden="true">
            {initials}
          </div>
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <h2 style={{ fontSize: "1.3rem", color: "var(--ink)" }}>
                {profile?.name || user.name}
              </h2>
              <span className={`badge ${user.role === "ADMIN" ? "badge-amber" : "badge-green"}`}>
                {user.role}
              </span>
            </div>
            <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)", marginTop: 3 }}>
              {profile?.email || user.email} · {profile?.phone || user.phone}
            </div>
            <div className={styles.chipRow}>
              {profile?.college && <span className="badge">{profile.college}</span>}
              {profile?.hscBatch && <span className="badge badge-blue">{profile.hscBatch}</span>}
              {profile?.group && <span className="badge">{profile.group}</span>}
              {memberSince && <span className="badge">Joined {memberSince}</span>}
            </div>
          </div>
        </div>

        <div className={styles.statsGrid}>
          <Link href="/decks" className={styles.statTile}>
            <span className={styles.statValue}>{stats.deckCount}</span>
            <span className={styles.statLabel}>{t("profileOverviewDecks")}</span>
          </Link>
          <Link href="/" className={styles.statTile}>
            <span className={styles.statValue}>{stats.cardCount}</span>
            <span className={styles.statLabel}>{t("profileOverviewCards")}</span>
          </Link>
          <Link href="/orders" className={styles.statTile}>
            <span className={styles.statValue}>{stats.orderCount}</span>
            <span className={styles.statLabel}>{t("profileOverviewOrders")}</span>
          </Link>
        </div>
      </section>

      {/* Learning Progress Graph */}
      <UserProgressGraph compact />

      {/* Main 2-Column Workspace */}
      <div className={styles.mainGrid}>
        {/* Left: Personal, Academic & Delivery Details */}
        <form onSubmit={handleSaveProfile} className={`paper-card ${styles.sectionCard}`}>
          <h2 style={{ fontSize: "1.15rem", color: "var(--primary)" }}>
            {t("profileInfoHeading")}
          </h2>

          {profileMsg && (
            <div
              className={`alert ${profileMsg.type === "error" ? "alert-error" : "alert-success"}`}
            >
              {profileMsg.text}
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="profile-name">
              {t("nameLabel")}
            </label>
            <input
              id="profile-name"
              className="input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className={styles.twoCol}>
            <div className="field-group">
              <label className="field-label" htmlFor="profile-email">
                {t("emailLabel")}
              </label>
              <input
                id="profile-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="profile-phone">
                {t("phoneLabel")}
              </label>
              <input
                id="profile-phone"
                className="input"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-college">
              {t("profileCollegeLabel")}
            </label>
            <input
              id="profile-college"
              className="input"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="e.g., Notre Dame College, Viqarunnisa Noon College"
            />
          </div>

          <div className={styles.twoCol}>
            <div className="field-group">
              <label className="field-label" htmlFor="profile-batch">
                {t("profileBatchLabel")}
              </label>
              <select
                id="profile-batch"
                className="select"
                value={hscBatch}
                onChange={(e) => setHscBatch(e.target.value)}
              >
                <option value="">Select Batch</option>
                <option value="HSC 2025">HSC 2025</option>
                <option value="HSC 2026">HSC 2026</option>
                <option value="HSC 2027">HSC 2027</option>
                <option value="Admission 2026">Admission 2026</option>
                <option value="Admission 2027">Admission 2027</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="profile-group">
                {t("profileGroupLabel")}
              </label>
              <select
                id="profile-group"
                className="select"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                <option value="">Select Group</option>
                <option value="Science">Science</option>
                <option value="Business Studies">Business Studies</option>
                <option value="Humanities">Humanities</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-district">
              {t("districtLabel")}
            </label>
            <select
              id="profile-district"
              className="select"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="">Select District</option>
              {BANGLADESH_DISTRICTS.map((d) => (
                <option key={d.en} value={d.en}>
                  {lang === "bn" ? `${d.bn} (${d.en})` : `${d.en} — ${d.division}`}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-address">
              {t("addressLabel")}
            </label>
            <input
              id="profile-address"
              className="input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House, Road, Area / Police Station"
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="profile-bio">
              {t("profileBioLabel")}
            </label>
            <textarea
              id="profile-bio"
              className="textarea"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Target university, dream GPA, or daily study goal..."
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-start", paddingTop: 4 }}>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? t("profileSavingBtn") : t("profileSaveBtn")}
            </button>
          </div>
        </form>

        {/* Right Stack: Change Password + Preferences + Recent Activity */}
        <div className={styles.rightStack}>
          {/* Change Password Form */}
          <form onSubmit={handleChangePassword} className={`paper-card ${styles.sectionCard}`}>
            <h2 style={{ fontSize: "1.15rem", color: "var(--primary)" }}>
              {t("profilePasswordHeading")}
            </h2>

            {pwMsg && (
              <div className={`alert ${pwMsg.type === "error" ? "alert-error" : "alert-success"}`}>
                {pwMsg.text}
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="current-password">
                {t("profileCurrentPwLabel")}
              </label>
              <div className={styles.pwInputWrap}>
                <input
                  id="current-password"
                  type={showCurrentPw ? "text" : "password"}
                  className="input"
                  style={{ paddingRight: 60 }}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.pwToggleBtn}
                  onClick={() => setShowCurrentPw((v) => !v)}
                >
                  {showCurrentPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="new-password">
                {t("profileNewPwLabel")}
              </label>
              <div className={styles.pwInputWrap}>
                <input
                  id="new-password"
                  type={showNewPw ? "text" : "password"}
                  className="input"
                  style={{ paddingRight: 60 }}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.pwToggleBtn}
                  onClick={() => setShowNewPw((v) => !v)}
                >
                  {showNewPw ? "Hide" : "Show"}
                </button>
              </div>
              {newPassword && (
                <div className={styles.strengthWrap}>
                  <div className={styles.strengthTrack}>
                    <div
                      className={
                        strength.score === 3
                          ? styles.strengthFillStrong
                          : strength.score === 2
                            ? styles.strengthFillFair
                            : styles.strengthFillWeak
                      }
                    />
                  </div>
                  <span className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                    {strength.label.toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="confirm-password">
                {t("profileConfirmPwLabel")}
              </label>
              <div className={styles.pwInputWrap}>
                <input
                  id="confirm-password"
                  type={showConfirmPw ? "text" : "password"}
                  className="input"
                  style={{ paddingRight: 60 }}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.pwToggleBtn}
                  onClick={() => setShowConfirmPw((v) => !v)}
                >
                  {showConfirmPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-accent" disabled={savingPw}>
              {savingPw ? t("profileChangingPwBtn") : t("profileChangePwBtn")}
            </button>
          </form>

          {/* Appearance & Quick Actions */}
          <div className={`paper-card ${styles.sectionCard}`}>
            <h2 style={{ fontSize: "1.1rem", color: "var(--primary)" }}>
              {t("profilePreferencesHeading")}
            </h2>

            <div className={styles.prefRow}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>Theme</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${theme === "light" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setTheme("light")}
                >
                  Light
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${theme === "dark" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setTheme("dark")}
                >
                  Dark
                </button>
              </div>
            </div>

            <div className={styles.prefRow}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>Language</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${lang === "en" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setLang("en")}
                >
                  English
                </button>
                <button
                  type="button"
                  className={`btn btn-sm bn-text ${lang === "bn" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setLang("bn")}
                >
                  বাংলা
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <Link href="/study" className="btn btn-secondary btn-sm">
                {t("navStudy")}
              </Link>
              <Link href="/decks" className="btn btn-secondary btn-sm">
                {t("navDecks")}
              </Link>
              <Link href="/orders" className="btn btn-secondary btn-sm">
                {t("navOrders")}
              </Link>
              <button type="button" className="btn btn-danger btn-sm" onClick={logout}>
                {t("navSignOut")}
              </button>
            </div>
          </div>

          {/* Recent Decks & Orders */}
          {(recentDecks.length > 0 || recentOrders.length > 0) && (
            <div className={`paper-card ${styles.sectionCard}`}>
              <h2 style={{ fontSize: "1.1rem", color: "var(--primary)" }}>
                {t("profileRecentActivity")}
              </h2>
              {recentDecks.map((d) => (
                <Link key={d.id} href="/decks" className={styles.activityRow}>
                  <span style={{ fontWeight: 600 }}>{d.title}</span>
                  <span className="badge badge-green mono">{d.cardCount} cards</span>
                </Link>
              ))}
              {recentOrders.map((o) => (
                <Link key={o.id} href="/orders" className={styles.activityRow}>
                  <span className="mono">{o.orderCode}</span>
                  <span className="badge badge-amber">
                    ৳{o.totalBdt} · {o.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
