import type { Metadata } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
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

export const metadata: Metadata = {
  title: "EnglishCap (ইংলিশক্যাপ) — HSC Vocabulary Flashcards & A4 Printable PDFs",
  description:
    "Build bilingual English-Bangla HSC flashcards automatically, download crisp A4 printable PDFs, and order printed flashcards delivered anywhere in Bangladesh.",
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
            <div className="container" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
              <span>
                <strong>EnglishCap</strong> <span className="bn-text">ইংলিশক্যাপ</span> · Editorial Study Desk for Bangladeshi HSC Students
              </span>
              <span>Free A4 Bangla-Safe PDFs &amp; 64-District Printed Delivery</span>
            </div>
          </footer>
          <AuthModal />
        </AppProvider>
      </body>
    </html>
  );
}
