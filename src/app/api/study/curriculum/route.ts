import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { safeParseStringArray } from "@/lib/wordLookup";
import { getOrLoadCached, PUBLIC_CACHE_HEADERS } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, curriculum] = await Promise.all([
      getOrLoadCached("store_settings", 60_000, getStoreSettings),
      getOrLoadCached("study_curriculum", 60_000, async () => {
        const units = await prisma.bookUnit.findMany({
          orderBy: [{ orderIndex: "asc" }, { unitNumber: "asc" }],
          include: {
            lessons: {
              orderBy: [{ orderIndex: "asc" }, { lessonNumber: "asc" }],
              select: {
                id: true,
                lessonNumber: true,
                titleEn: true,
                titleBn: true,
                boardWordsJson: true,
              },
            },
          },
        });

        const allUniqueSet = new Set<string>();

        const formattedUnits = units.map((u) => {
          const unitWordSet = new Set<string>();
          const lessons = u.lessons.map((l) => {
            const bw = safeParseStringArray(l.boardWordsJson)
              .map((w) => w.trim().toLowerCase())
              .filter(Boolean);
            const lessonUnique = Array.from(new Set(bw));
            for (const w of lessonUnique) {
              unitWordSet.add(w);
              allUniqueSet.add(w);
            }
            return {
              id: l.id,
              lessonNumber: l.lessonNumber,
              titleEn: l.titleEn,
              titleBn: l.titleBn,
              wordCount: lessonUnique.length,
            };
          });

          return {
            id: u.id,
            unitNumber: u.unitNumber,
            titleEn: u.titleEn,
            titleBn: u.titleBn,
            wordCount: unitWordSet.size,
            lessons,
          };
        });

        return {
          totalUniqueWords: allUniqueSet.size,
          units: formattedUnits,
        };
      }),
    ]);

    return NextResponse.json(
      {
        bookPublished: settings.bookPublished,
        totalUniqueWords: curriculum.totalUniqueWords,
        units: curriculum.units,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  } catch (err) {
    console.error("Study curriculum fetch error:", err);
    return NextResponse.json({ error: "Failed to load HSC study curriculum." }, { status: 500 });
  }
}
