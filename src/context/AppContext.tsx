"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lang, TRANSLATIONS, TranslationKey } from "@/lib/i18n";
import { ClientFlashcard, ClientUser } from "@/lib/types";
import { PublicStoreSettings } from "@/lib/pricing";
import { PrintLayout } from "@/lib/pdfLayout";

const LANG_STORAGE_KEY = "englishcap_lang";
const THEME_STORAGE_KEY = "englishcap_theme";
const GUEST_DECK_STORAGE_KEY = "englishcap_guest_deck";
const SETTINGS_CACHE_KEY = "englishcap_settings_cache";
const AUTH_HINT_KEY = "englishcap_auth_hint";

export type Theme = "light" | "dark";

export interface PendingAuthAction {
  type: "pdf" | "order";
  layout?: PrintLayout;
}

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  user: ClientUser | null;
  authLoading: boolean;
  hasAuthHint: boolean;
  refreshUser: () => Promise<ClientUser | null>;
  logout: () => Promise<void>;
  settings: PublicStoreSettings | null;
  refreshSettings: () => Promise<void>;
  studioDeckTitle: string;
  setStudioDeckTitle: (title: string) => void;
  studioCards: ClientFlashcard[];
  setStudioCards: React.Dispatch<React.SetStateAction<ClientFlashcard[]>>;
  addCardsToStudio: (cards: Omit<ClientFlashcard, "id">[]) => void;
  loadPackIntoStudio: (title: string, cards: Omit<ClientFlashcard, "id">[]) => ClientFlashcard[];
  authModalOpen: boolean;
  authModalMode: "login" | "register";
  openAuthModal: (pending?: PendingAuthAction | null, initialMode?: "login" | "register") => void;
  closeAuthModal: () => void;
  handleAuthSuccess: (loggedInUser: ClientUser) => Promise<void>;
  triggerPdfDownload: (layout: PrintLayout, cardsOverride?: ClientFlashcard[], titleOverride?: string) => Promise<void>;
  pdfDownloading: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setThemeState] = useState<Theme>("light");
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [hasAuthHint, setHasAuthHint] = useState(false);
  const [settings, setSettings] = useState<PublicStoreSettings | null>(null);

  const [studioDeckTitle, setStudioDeckTitle] = useState("HSC Vocabulary Deck");
  const [studioCards, setStudioCards] = useState<ClientFlashcard[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");
  const [pendingAction, setPendingAction] = useState<PendingAuthAction | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === "bn" || savedLang === "en") {
        setLangState(savedLang);
      }
      const attrTheme = document.documentElement.getAttribute("data-theme");
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const prefersDark =
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      const resolvedTheme: Theme =
        attrTheme === "dark" || attrTheme === "light"
          ? attrTheme
          : savedTheme === "dark" || savedTheme === "light"
          ? savedTheme
          : prefersDark
          ? "dark"
          : "light";
      setThemeState(resolvedTheme);
      document.documentElement.setAttribute("data-theme", resolvedTheme);

      const savedDeck = localStorage.getItem(GUEST_DECK_STORAGE_KEY);
      if (savedDeck) {
        const parsed = JSON.parse(savedDeck);
        if (typeof parsed?.title === "string") setStudioDeckTitle(parsed.title);
        if (Array.isArray(parsed?.cards)) setStudioCards(parsed.cards);
      }

      if (localStorage.getItem(AUTH_HINT_KEY) === "1") {
        setHasAuthHint(true);
      }

      const cachedSettings = sessionStorage.getItem(SETTINGS_CACHE_KEY);
      if (cachedSettings) {
        const parsedSettings = JSON.parse(cachedSettings);
        if (parsedSettings && typeof parsedSettings === "object") {
          setSettings(parsedSettings);
        }
      }
    } catch {
      // ignore localStorage/sessionStorage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        GUEST_DECK_STORAGE_KEY,
        JSON.stringify({ title: studioDeckTitle, cards: studioCards })
      );
    } catch {
      // ignore
    }
  }, [studioDeckTitle, studioCards, hydrated]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      let str: string = TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return str;
    },
    [lang]
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      const nextUser = data.user || null;
      setUser(nextUser);
      setHasAuthHint(Boolean(nextUser));
      try {
        if (nextUser) {
          localStorage.setItem(AUTH_HINT_KEY, "1");
        } else {
          localStorage.removeItem(AUTH_HINT_KEY);
        }
      } catch {
        // ignore storage errors
      }
      return nextUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        const nextSettings = data.settings || null;
        setSettings(nextSettings);
        try {
          if (nextSettings) {
            sessionStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(nextSettings));
          }
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshSettings();
  }, [refreshUser, refreshSettings]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setHasAuthHint(false);
    try {
      localStorage.removeItem(AUTH_HINT_KEY);
    } catch {
      // ignore storage errors
    }
    router.refresh();
  }, [router]);

  const addCardsToStudio = useCallback((newCards: Omit<ClientFlashcard, "id">[]) => {
    setStudioCards((prev) => {
      const existingWords = new Set(prev.map((c) => c.word.toLowerCase()));
      const additions: ClientFlashcard[] = [];
      for (const c of newCards) {
        const norm = c.word.trim().toLowerCase();
        if (!norm || existingWords.has(norm)) continue;
        existingWords.add(norm);
        additions.push({
          ...c,
          id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        });
      }
      return [...prev, ...additions];
    });
  }, []);

  const loadPackIntoStudio = useCallback(
    (title: string, cards: Omit<ClientFlashcard, "id">[]) => {
      const now = Date.now();
      const hydratedCards: ClientFlashcard[] = cards.map((c, idx) => ({
        ...c,
        id: `pack_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      }));
      setStudioDeckTitle(title);
      setStudioCards(hydratedCards);
      return hydratedCards;
    },
    []
  );

  const openAuthModal = useCallback(
    (pending: PendingAuthAction | null = null, initialMode: "login" | "register" = "login") => {
      setAuthModalMode(initialMode);
      setPendingAction(pending);
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setPendingAction(null);
  }, []);

  const triggerPdfDownload = useCallback(
    async (
      layout: PrintLayout,
      cardsOverride?: ClientFlashcard[],
      titleOverride?: string
    ) => {
      const targetCards = cardsOverride ?? studioCards;
      const targetTitle = titleOverride ?? studioDeckTitle;
      if (targetCards.length === 0) return;

      setPdfDownloading(true);
      try {
        const res = await fetch("/api/pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            layout,
            deckTitle: targetTitle,
            cards: targetCards,
          }),
        });

        if (res.status === 401) {
          openAuthModal({ type: "pdf", layout });
          return;
        }

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          alert(err.error || "Could not generate PDF.");
          return;
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(targetTitle || "englishcap")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}-${layout.toLowerCase()}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } finally {
        setPdfDownloading(false);
      }
    },
    [studioCards, studioDeckTitle, openAuthModal]
  );

  const handleAuthSuccess = useCallback(
    async (loggedInUser: ClientUser) => {
      setUser(loggedInUser);
      setHasAuthHint(true);
      try {
        localStorage.setItem(AUTH_HINT_KEY, "1");
      } catch {
        // ignore storage errors
      }
      setAuthModalOpen(false);

      // Auto-sync guest deck to DB if cards exist
      if (studioCards.length > 0) {
        try {
          await fetch("/api/decks/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: studioDeckTitle || "My Study Desk Deck",
              cards: studioCards,
            }),
          });
        } catch {
          // non-blocking
        }
      }

      const action = pendingAction;
      setPendingAction(null);

      if (action?.type === "pdf") {
        await triggerPdfDownload(action.layout || "FOLD");
      } else if (action?.type === "order") {
        router.push("/order");
      }
    },
    [studioCards, studioDeckTitle, pendingAction, triggerPdfDownload, router]
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        theme,
        setTheme,
        toggleTheme,
        t,
        user,
        authLoading,
        hasAuthHint,
        refreshUser,
        logout,
        settings,
        refreshSettings,
        studioDeckTitle,
        setStudioDeckTitle,
        studioCards,
        setStudioCards,
        addCardsToStudio,
        loadPackIntoStudio,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        handleAuthSuccess,
        triggerPdfDownload,
        pdfDownloading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
