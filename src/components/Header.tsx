"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { BrandLogo } from "./BrandLogo";
import styles from "./Header.module.css";

export function Header() {
  const pathname = usePathname();
  const { lang, setLang, theme, toggleTheme, t, user, logout, settings, openAuthModal } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen && !accountOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, accountOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [accountOpen]);

  const showBook = Boolean(settings?.bookPublished || user?.role === "ADMIN");

  const primaryNavItems = [
    { href: "/", label: user ? t("navWorkspace") : t("navStudio") },
    { href: "/packs", label: t("navPacks") },
    { href: "/study", label: t("navStudy") },
    ...(showBook
      ? [
          { href: "/book", label: t("navBook") },
          { href: "/board-questions", label: t("navBoardQ") },
        ]
      : []),
    { href: "/order", label: t("navOrder") },
  ];

  const accountNavItems = user
    ? [
        { href: "/profile", label: t("navProfile") },
        { href: "/decks", label: t("navDecks") },
        { href: "/orders", label: t("navOrders") },
        ...(user.role === "ADMIN" ? [{ href: "/admin", label: t("navAdmin") }] : []),
      ]
    : [];

  const isAccountRoute =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/decks") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/admin");

  const userInitial = user?.name ? user.name.trim().charAt(0).toUpperCase() : "U";

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.brand}>
          <BrandLogo size={32} className={styles.brandMark} />
          <span className={styles.brandText}>
            <span className={styles.brandEn}>EnglishCap</span>
            <span className={styles.brandBn}>ইংলিশক্যাপ</span>
          </span>
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          {primaryNavItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.actions}>
          <button
            type="button"
            id="theme-toggle-btn"
            className={styles.themeBtn}
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t("themeToLight") : t("themeToDark")}
            title={theme === "dark" ? t("themeToLight") : t("themeToDark")}
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>

          <div className={styles.langToggle} role="group" aria-label="Language toggle">
            <button
              type="button"
              className={`${styles.langBtn} ${lang === "en" ? styles.langBtnActive : ""}`}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={`${styles.langBtn} bn-text ${lang === "bn" ? styles.langBtnActive : ""}`}
              onClick={() => setLang("bn")}
            >
              বাংলা
            </button>
          </div>

          {user ? (
            <div ref={accountRef} className={styles.accountWrap}>
              <button
                type="button"
                id="header-account-btn"
                className={`${styles.userChip} ${isAccountRoute || accountOpen ? styles.userChipActive : ""}`}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => {
                  setAccountOpen((o) => !o);
                  setMobileOpen(false);
                }}
                title={`${user.name} (${user.email})`}
              >
                <span className={styles.userAvatar}>{userInitial}</span>
                <span className={styles.userNameText}>{user.name}</span>
                <svg
                  className={`${styles.chevron} ${accountOpen ? styles.chevronOpen : ""}`}
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {accountOpen && (
                <div className={styles.accountMenu} role="menu" aria-label="Account menu">
                  <div className={styles.accountMenuHeader}>
                    <div className={styles.accountMenuTitleRow}>
                      <span className={styles.accountMenuName}>{user.name}</span>
                      {user.role === "ADMIN" && (
                        <span className={styles.roleBadge}>ADMIN</span>
                      )}
                    </div>
                    <div className={styles.accountMenuEmail}>{user.email}</div>
                  </div>

                  {accountNavItems.map((item) => {
                    const active = pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className={`${styles.accountMenuItem} ${active ? styles.accountMenuItemActive : ""}`}
                        onClick={() => setAccountOpen(false)}
                      >
                        <span>{item.label}</span>
                        <span aria-hidden="true" style={{ fontSize: "0.78rem", opacity: 0.7 }}>
                          →
                        </span>
                      </Link>
                    );
                  })}

                  <div className={styles.accountMenuDivider} />

                  <button
                    type="button"
                    id="header-signout-btn"
                    role="menuitem"
                    className={styles.accountSignOutBtn}
                    onClick={() => {
                      setAccountOpen(false);
                      logout();
                    }}
                  >
                    {t("navSignOut")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openAuthModal(null)}
            >
              {t("navSignIn")}
            </button>
          )}

          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => {
              setMobileOpen((o) => !o);
              setAccountOpen(false);
            }}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      <div className={`${styles.mobileNav} ${mobileOpen ? styles.mobileNavOpen : ""}`}>
        {user && (
          <Link
            href="/profile"
            className={styles.mobileUserCard}
            onClick={() => setMobileOpen(false)}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <span className={styles.userAvatar}>{userInitial}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {user.name}
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--ink-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {user.email}
                </div>
              </div>
            </div>
            <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--primary)", flexShrink: 0 }}>
              {t("navProfile")} →
            </span>
          </Link>
        )}

        {primaryNavItems.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.mobileNavLink} ${active ? styles.navLinkActive : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <span>{item.label}</span>
              <span aria-hidden="true" style={{ color: "var(--ink-subtle)" }}>›</span>
            </Link>
          );
        })}

        {user && (
          <>
            <div className={styles.mobileDivider} />
            {accountNavItems
              .filter((item) => item.href !== "/profile")
              .map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`${styles.mobileNavLink} ${active ? styles.navLinkActive : ""}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    <span>{item.label}</span>
                    <span aria-hidden="true" style={{ color: "var(--ink-subtle)" }}>›</span>
                  </Link>
                );
              })}
            <button
              type="button"
              className={styles.mobileSignOutBtn}
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
            >
              {t("navSignOut")}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
