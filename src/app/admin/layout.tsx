"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import styles from "./admin.module.css";

const ADMIN_LINKS = [
  { href: "/admin", label: "Orders Dashboard" },
  { href: "/admin/settings", label: "Pricing & Payments" },
  { href: "/admin/book", label: "HSC Book Manager" },
  { href: "/admin/users", label: "Students & Word Cache" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, authLoading, openAuthModal } = useApp();

  if (authLoading) {
    return (
      <div className="container page-shell">
        <div className="paper-card" style={{ padding: 24 }}>Checking admin session...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page-shell" style={{ maxWidth: 520, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 32 }}>
          <h1 style={{ fontSize: "1.35rem", marginBottom: 10 }}>Admin Sign In Required</h1>
          <p style={{ color: "var(--ink-muted)", marginBottom: 18 }}>
            Sign in with your administrator account to manage orders, pricing, and HSC content.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => openAuthModal(null)}>
            Sign In
          </button>
        </div>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="container page-shell" style={{ maxWidth: 520, textAlign: "center" }}>
        <div className="paper-card" style={{ padding: 32 }}>
          <span className="badge badge-danger" style={{ marginBottom: 10 }}>403 Forbidden</span>
          <h1 style={{ fontSize: "1.35rem", marginBottom: 8 }}>Administrator Access Only</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Your student account does not have permission to access the EnglishCap Admin Panel.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <div className={styles.adminWrap}>
        <aside className={`paper-card ${styles.sidebar}`}>
          <div className={styles.sideTitle}>EnglishCap Admin</div>
          {ADMIN_LINKS.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.sideLink} ${active ? styles.sideLinkActive : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </aside>
        <div>{children}</div>
      </div>
    </div>
  );
}
