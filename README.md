# EnglishCap (`ইংলিশক্যাপ`)

Bilingual (English & Bangla) HSC vocabulary flashcard studio, Bangla-safe A4 printable PDF generator, Bangladesh 64-district printed flashcard ordering platform, and interactive HSC textbook / board-question manager.

## Tech Stack
- **Framework:** Next.js 14 (App Router, TypeScript)
- **Styling:** Vanilla CSS (`src/app/globals.css` design tokens + scoped `.module.css`, zero TailwindCSS)
- **Local Fonts:** `@fontsource/plus-jakarta-sans`, `@fontsource/hind-siliguri`, `@fontsource/jetbrains-mono`
- **Database:** SQLite + Prisma ORM (`prisma/schema.prisma`)
- **Auth:** Email or Bangladesh mobile (`01XXXXXXXXX`) + password via `bcryptjs` & `jose` HTTP-only JWT cookie
- **PDF Engine:** `puppeteer-core` + local Chrome/Chromium with embedded WOFF2 `@font-face` data URIs (`FOLD` 4/page & mirrored `DUPLEX` 8/sheet + Admin Packing Slip)

## Quick Start
```bash
cp .env.example .env
# Edit .env with your JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, and CHROME_PATH
npm install
npx prisma generate && npx prisma db push && npx tsx prisma/seed.ts
npm test
npm run build
npm run start
```

## Default Seeded Admin
Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before running `npx tsx prisma/seed.ts` (defaults: `admin@englishcap.com` / `AdminPassword123!`).

## HSC Book Content Note
No textbook document was bundled at build time, so `StoreSettings.bookPublished` defaults to `false` with zero pre-filled textbook content. Use `/admin/book` to import units, lessons, and HSC 2nd Paper board questions and toggle visibility to students.
