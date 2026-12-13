"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { BrandLogo } from "./BrandLogo";
import styles from "./Header.module.css";

export function Header() {
  const pathname = usePathname();
  const { lang, setLang, theme, toggleTheme, t, user, logout, settings, openAuthModal } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const showBook = Boolean(settings?.bookPublished || user?.role === "ADMIN");

  const navItems = [
    { href: "/", label: t("navStudio") },
    { href: "/packs", label: t("navPacks") },
    { href: "/study", label: t("navStudy") },
    ...(user ? [{ href: "/decks", label: t("navDecks") }] : []),
    { href: "/order", label: t("navOrder") },
    ...(user ? [{ href: "/orders", label: t("navOrders") }] : []),
    ...(showBook
      ? [
          { href: "/book", label: t("navBook") },
          { href: "/board-questions", label: t("navBoardQ") },
        ]
      : []),
    ...(user?.role === "ADMIN" ? [{ href: "/admin", label: t("navAdmin") }] : []),
  ];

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
          {navItems.map((item) => {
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
            <>
              <Link
                href="/profile"
                className={`${styles.userChip} ${pathname.startsWith("/profile") ? styles.userChipActive : ""}`}
                title={`${user.name} (${user.email}) — ${t("navProfile")}`}
              >
                <span className={styles.userAvatar}>
                  {user.name ? user.name.trim().charAt(0).toUpperCase() : "U"}
                </span>
                <span className={styles.userNameText}>{user.name}</span>
              </Link>
              <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
                {t("navSignOut")}
              </button>
            </>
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
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      <div className={`${styles.mobileNav} ${mobileOpen ? styles.mobileNavOpen : ""}`}>
        {[
          ...navItems,
          ...(user ? [{ href: "/profile", label: t("navProfile") }] : []),
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`${styles.navLink} ${pathname === item.href ? styles.navLinkActive : ""}`}
            onClick={() => setMobileOpen(false)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
