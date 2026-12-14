import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Header } from "@/components/Header";
import { AuthModal } from "@/components/AuthModal";
import { BrandLogo } from "@/components/BrandLogo";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export const metadata: Metadata = {
  title: "EnglishCap (ইংলিশক্যাপ) — HSC Vocabulary Flashcards & A4 Printable PDFs",
  description:
    "Build bilingual English-Bangla HSC flashcards automatically, download crisp A4 printable PDFs, and order printed flashcards delivered anywhere in Bangladesh.",
  authors: [{ name: "Sakibul Hasan Sakin", url: "https://www.facebook.com/SakibulHasansakin2" }],
  creator: "Sakibul Hasan Sakin",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "EnglishCap",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1512" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("englishcap_theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <AppProvider>
          <Header />
          <main>{children}</main>
          <footer className="footer-bar">
            <div className="container">
              <div className="footer-grid">
                <div className="footer-brand">
                  <div className="footer-brand-row">
                    <BrandLogo size={34} />
                    <strong className="footer-brand-en">EnglishCap</strong>
                    <span className="bn-text footer-brand-bn">ইংলিশক্যাপ</span>
                  </div>
                  <p className="footer-desc">
                    Editorial HSC &amp; Admission study desk for Bangladeshi students — free Bangla-safe A4 PDFs and 64-district printed delivery.
                  </p>
                </div>
                <nav className="footer-links" aria-label="Footer navigation">
                  <Link href="/" className="footer-link">Flashcard Studio</Link>
                  <Link href="/packs" className="footer-link">HSC Packs</Link>
                  <Link href="/study" className="footer-link">Study &amp; MCQ</Link>
                  <Link href="/book" className="footer-link">HSC Book</Link>
                  <Link href="/board-questions" className="footer-link">Board &amp; Admission</Link>
                  <Link href="/order" className="footer-link">Order Printed</Link>
                </nav>
              </div>
              <div className="footer-bottom">
                <span>Editorial Study Desk · Built for HSC &amp; University Admission Candidates</span>
                <div className="footer-creator">
                  <span>Created by</span>
                  <a
                    href="https://www.facebook.com/SakibulHasansakin2"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-creator-link"
                    aria-label="Sakibul Hasan Sakin on Facebook"
                  >
                    <svg
                      className="footer-creator-icon"
                      viewBox="0 0 24 24"
                      width="14"
                      height="14"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M22 12.06C22 6.504 17.523 2 12 2S2 6.504 2 12.06c0 5.022 3.657 9.184 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.776-1.63 1.572v1.885h2.773l-.443 2.91h-2.33V22c4.78-.756 8.437-4.918 8.437-9.94z" />
                    </svg>
                    <span>Sakibul Hasan Sakin</span>
                  </a>
                </div>
              </div>
            </div>
          </footer>
          <AuthModal />
          <MobileBottomNav />
        </AppProvider>
      </body>
    </html>
  );
}
