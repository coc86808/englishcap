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
                <span>Free A4 Bangla-Safe PDFs · 64-District Printed Cardstock Delivery</span>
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
