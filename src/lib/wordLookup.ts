import { prisma } from "@/lib/prisma";

export interface EnrichedWord {
  word: string;
  phonetic: string;
  audioUrl: string;
  partOfSpeech: string;
  englishMeaning: string;
  banglaMeaning: string;
  synonyms: string[];
  antonyms: string[];
  exampleSentence: string;
  source: string;
}

const FETCH_TIMEOUT_MS = 6000;
const CACHE_TTL_DAYS = 30;
const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

type FetchLike = typeof fetch;

async function fetchJsonWithTimeout(
  url: string,
  fetchFn: FetchLike = fetch,
  headers: Record<string, string> = {}
): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Accept: "application/json, text/plain, */*",
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[^a-z]+|[^a-z'-]+$/gi, "");
}

export function dedupeWordList(items: string[], excludeWord: string, limit = 5): string[] {
  const seen = new Set<string>();
  const exclude = excludeWord.trim().toLowerCase();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!cleaned || cleaned === exclude || cleaned.length > 32) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function parseGoogleTranslateBangla(data: unknown): string {
  if (!Array.isArray(data)) return "";
  const meanings: string[] = [];

  // Primary translation in data[0]
  if (Array.isArray(data[0])) {
    const primaryParts = data[0]
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0].trim() : ""))
      .filter(Boolean);
    const joined = primaryParts.join(" ").trim();
    if (joined && /[\u0980-\u09FF]/.test(joined)) {
      meanings.push(joined);
    }
  }

  // Dictionary equivalents in data[1]
  if (Array.isArray(data[1])) {
    for (const group of data[1]) {
      if (Array.isArray(group) && Array.isArray(group[1])) {
        for (const term of group[1]) {
          if (typeof term === "string" && /[\u0980-\u09FF]/.test(term)) {
            const t = term.trim();
            if (t && !meanings.includes(t)) {
              meanings.push(t);
              if (meanings.length >= 3) break;
            }
          }
        }
      }
      if (meanings.length >= 3) break;
    }
  }

  return meanings.slice(0, 3).join(", ");
}

export function parseWiktionarySynAnt(wikitext: string): { synonyms: string[]; antonyms: string[] } {
  const synonyms: string[] = [];
  const antonyms: string[] = [];
  if (!wikitext) return { synonyms, antonyms };

  const synRegex = /\{\{(?:syn|synonyms)\|en\|([^}]+)\}\}/gi;
  let m: RegExpExecArray | null;
  while ((m = synRegex.exec(wikitext)) !== null) {
    for (const part of m[1].split("|")) {
      if (!part.includes("=")) synonyms.push(part.trim());
    }
  }

  const antRegex = /\{\{(?:ant|antonyms)\|en\|([^}]+)\}\}/gi;
  while ((m = antRegex.exec(wikitext)) !== null) {
    for (const part of m[1].split("|")) {
      if (!part.includes("=")) antonyms.push(part.trim());
    }
  }

  return { synonyms, antonyms };
}

export function extractBanglaFromWikitext(wikitext: string): string {
  if (!wikitext) return "";
  const lines = wikitext.split("\n");
  for (const line of lines) {
    if (!line.trim().startsWith("#")) continue;
    const cleaned = line
      .replace(/^#+\s*/, "")
      .replace(/\{\{[^}]*\}\}/g, "")
      .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, "$1")
      .replace(/''+/g, "")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (cleaned && /[\u0980-\u09FF]/.test(cleaned)) {
      return cleaned.slice(0, 80);
    }
  }
  return "";
}

export function selectCleanExample(sentences: string[], word: string): string {
  const lower = word.toLowerCase();
  const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const wordRegex = new RegExp(`\\b${escaped}[a-z]*\\b`, "i");

  for (const raw of sentences) {
    const s = raw.replace(/\s+/g, " ").trim();
    if (s.length >= 30 && s.length <= 120 && wordRegex.test(s)) {
      return s;
    }
  }
  for (const raw of sentences) {
    const s = raw.replace(/\s+/g, " ").trim();
    if (s.length >= 15 && s.length <= 140) {
      return s;
    }
  }
  return "";
}

export async function fetchWordFromFreeSources(
  rawWord: string,
  fetchFn: FetchLike = fetch
): Promise<EnrichedWord> {
  const word = normalizeWord(rawWord);
  if (!word) {
    return {
      word: rawWord.trim(),
      phonetic: "",
      audioUrl: "",
      partOfSpeech: "",
      englishMeaning: "",
      banglaMeaning: "",
      synonyms: [],
      antonyms: [],
      exampleSentence: "",
      source: "empty",
    };
  }

  const encoded = encodeURIComponent(word);

  // Parallel primary fetches
  const [dictData, synData, antData, gtxData] = await Promise.all([
    fetchJsonWithTimeout(`https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`, fetchFn),
    fetchJsonWithTimeout(`https://api.datamuse.com/words?rel_syn=${encoded}&max=8`, fetchFn),
    fetchJsonWithTimeout(`https://api.datamuse.com/words?rel_ant=${encoded}&max=8`, fetchFn),
    fetchJsonWithTimeout(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=bn&dt=t&dt=bd&q=${encoded}`,
      fetchFn
    ),
  ]);

  let phonetic = "";
  let audioUrl = "";
  let partOfSpeech = "";
  let englishMeaning = "";
  let exampleSentence = "";
  const rawSynonyms: string[] = [];
  const rawAntonyms: string[] = [];

  if (Array.isArray(dictData) && dictData.length > 0) {
    const entry = dictData[0] as Record<string, unknown>;
    if (typeof entry.phonetic === "string") phonetic = entry.phonetic;

    if (Array.isArray(entry.phonetics)) {
      for (const p of entry.phonetics as Array<Record<string, unknown>>) {
        if (!phonetic && typeof p.text === "string" && p.text.trim()) {
          phonetic = p.text.trim();
        }
        if (!audioUrl && typeof p.audio === "string" && p.audio.trim()) {
          audioUrl = p.audio.trim();
        }
      }
    }

    if (Array.isArray(entry.meanings)) {
      for (const meaning of entry.meanings as Array<Record<string, unknown>>) {
        if (!partOfSpeech && typeof meaning.partOfSpeech === "string") {
          partOfSpeech = meaning.partOfSpeech;
        }
        if (Array.isArray(meaning.synonyms)) {
          for (const s of meaning.synonyms) if (typeof s === "string") rawSynonyms.push(s);
        }
        if (Array.isArray(meaning.antonyms)) {
          for (const a of meaning.antonyms) if (typeof a === "string") rawAntonyms.push(a);
        }
        if (Array.isArray(meaning.definitions)) {
          for (const def of meaning.definitions as Array<Record<string, unknown>>) {
            if (!englishMeaning && typeof def.definition === "string") {
              englishMeaning = def.definition.trim();
            }
            if (!exampleSentence && typeof def.example === "string" && def.example.trim()) {
              exampleSentence = def.example.trim();
            }
            if (Array.isArray(def.synonyms)) {
              for (const s of def.synonyms) if (typeof s === "string") rawSynonyms.push(s);
            }
            if (Array.isArray(def.antonyms)) {
              for (const a of def.antonyms) if (typeof a === "string") rawAntonyms.push(a);
            }
          }
        }
      }
    }
  }

  if (Array.isArray(synData)) {
    for (const item of synData as Array<Record<string, unknown>>) {
      if (typeof item.word === "string") rawSynonyms.push(item.word);
    }
  }
  if (Array.isArray(antData)) {
    for (const item of antData as Array<Record<string, unknown>>) {
      if (typeof item.word === "string") rawAntonyms.push(item.word);
    }
  }

  // Fallback to en.wiktionary if synonyms or antonyms are thin
  if (rawSynonyms.length < 2 || rawAntonyms.length < 2) {
    const enWiki = (await fetchJsonWithTimeout(
      `https://en.wiktionary.org/w/api.php?action=parse&page=${encoded}&prop=wikitext&format=json`,
      fetchFn
    )) as { parse?: { wikitext?: { "*"?: string } } } | null;
    const wt = enWiki?.parse?.wikitext?.["*"] || "";
    if (wt) {
      const parsed = parseWiktionarySynAnt(wt);
      rawSynonyms.push(...parsed.synonyms);
      rawAntonyms.push(...parsed.antonyms);
    }
  }

  // Bangla 3-tier fallback
  let banglaMeaning = parseGoogleTranslateBangla(gtxData);
  let bnSource = banglaMeaning ? "gtx" : "";

  if (!banglaMeaning) {
    const bnWiki = (await fetchJsonWithTimeout(
      `https://bn.wiktionary.org/w/api.php?action=parse&page=${encoded}&prop=wikitext&format=json`,
      fetchFn
    )) as { parse?: { wikitext?: { "*"?: string } } } | null;
    const wt = bnWiki?.parse?.wikitext?.["*"] || "";
    banglaMeaning = extractBanglaFromWikitext(wt);
    if (banglaMeaning) bnSource = "bn-wiktionary";
  }

  if (!banglaMeaning) {
    const mm = (await fetchJsonWithTimeout(
      `https://api.mymemory.translated.net/get?q=${encoded}&langpair=en|bn`,
      fetchFn
    )) as { responseData?: { translatedText?: string } } | null;
    const translated = mm?.responseData?.translatedText?.trim() || "";
    if (translated && /[\u0980-\u09FF]/.test(translated)) {
      banglaMeaning = translated;
      bnSource = "mymemory";
    }
  }

  // Example sentence fallback via Tatoeba
  if (!exampleSentence) {
    const tatoeba = (await fetchJsonWithTimeout(
      `https://tatoeba.org/en/api_v0/search?from=eng&query=${encoded}&limit=5`,
      fetchFn
    )) as { results?: Array<{ text?: string }> } | null;
    const candidates = (tatoeba?.results || [])
      .map((r) => (typeof r.text === "string" ? r.text : ""))
      .filter(Boolean);
    exampleSentence = selectCleanExample(candidates, word);
  }

  const synonyms = dedupeWordList(rawSynonyms, word, 5);
  const antonyms = dedupeWordList(rawAntonyms, word, 5);

  return {
    word,
    phonetic,
    audioUrl,
    partOfSpeech,
    englishMeaning,
    banglaMeaning,
    synonyms,
    antonyms,
    exampleSentence,
    source: bnSource ? `free-engine:${bnSource}` : "free-engine",
  };
}

export async function lookupWordWithCache(rawWord: string): Promise<EnrichedWord> {
  const word = normalizeWord(rawWord);
  if (!word) {
    return {
      word: rawWord.trim(),
      phonetic: "",
      audioUrl: "",
      partOfSpeech: "",
      englishMeaning: "",
      banglaMeaning: "",
      synonyms: [],
      antonyms: [],
      exampleSentence: "",
      source: "empty",
    };
  }

  const now = new Date();
  const cached = await prisma.wordCache.findUnique({ where: { word } });
  if (cached && (cached.isAdminOverride || cached.expiresAt > now)) {
    return {
      word: cached.word,
      phonetic: cached.phonetic,
      audioUrl: cached.audioUrl,
      partOfSpeech: cached.partOfSpeech,
      englishMeaning: cached.englishMeaning,
      banglaMeaning: cached.banglaMeaning,
      synonyms: safeParseStringArray(cached.synonymsJson),
      antonyms: safeParseStringArray(cached.antonymsJson),
      exampleSentence: cached.exampleSentence,
      source: cached.isAdminOverride ? "admin-override" : "cache",
    };
  }

  const enriched = await fetchWordFromFreeSources(word);
  const expiresAt = new Date(Date.now() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.wordCache.upsert({
    where: { word },
    update: {
      phonetic: enriched.phonetic,
      audioUrl: enriched.audioUrl,
      partOfSpeech: enriched.partOfSpeech,
      englishMeaning: enriched.englishMeaning,
      banglaMeaning: enriched.banglaMeaning,
      synonymsJson: JSON.stringify(enriched.synonyms),
      antonymsJson: JSON.stringify(enriched.antonyms),
      exampleSentence: enriched.exampleSentence,
      source: enriched.source,
      expiresAt,
    },
    create: {
      word,
      phonetic: enriched.phonetic,
      audioUrl: enriched.audioUrl,
      partOfSpeech: enriched.partOfSpeech,
      englishMeaning: enriched.englishMeaning,
      banglaMeaning: enriched.banglaMeaning,
      synonymsJson: JSON.stringify(enriched.synonyms),
      antonymsJson: JSON.stringify(enriched.antonyms),
      exampleSentence: enriched.exampleSentence,
      source: enriched.source,
      expiresAt,
    },
  });

  return enriched;
}

export async function lookupWordsBatch(
  rawWords: string[],
  concurrency = 4
): Promise<EnrichedWord[]> {
  const uniqueWords: string[] = [];
  const seen = new Set<string>();
  for (const w of rawWords) {
    const n = normalizeWord(w);
    if (n && !seen.has(n)) {
      seen.add(n);
      uniqueWords.push(n);
      if (uniqueWords.length >= 60) break;
    }
  }

  const results: EnrichedWord[] = new Array(uniqueWords.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < uniqueWords.length) {
      const idx = nextIdx++;
      results[idx] = await lookupWordWithCache(uniqueWords[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, uniqueWords.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export async function lookupWordsFastBatch(
  rawWords: string[],
  maxWords = 250,
  concurrency = 6
): Promise<EnrichedWord[]> {
  const uniqueWords: string[] = [];
  const seen = new Set<string>();
  for (const w of rawWords) {
    const n = normalizeWord(w);
    if (n && !seen.has(n)) {
      seen.add(n);
      uniqueWords.push(n);
      if (uniqueWords.length >= maxWords) break;
    }
  }

  if (uniqueWords.length === 0) return [];

  const now = new Date();
  const cachedRows = await prisma.wordCache.findMany({
    where: { word: { in: uniqueWords } },
  });

  const resolvedMap = new Map<string, EnrichedWord>();
  for (const cached of cachedRows) {
    if (cached.isAdminOverride || cached.expiresAt > now) {
      resolvedMap.set(cached.word, {
        word: cached.word,
        phonetic: cached.phonetic,
        audioUrl: cached.audioUrl,
        partOfSpeech: cached.partOfSpeech,
        englishMeaning: cached.englishMeaning,
        banglaMeaning: cached.banglaMeaning,
        synonyms: safeParseStringArray(cached.synonymsJson),
        antonyms: safeParseStringArray(cached.antonymsJson),
        exampleSentence: cached.exampleSentence,
        source: cached.isAdminOverride ? "admin-override" : "cache",
      });
    }
  }

  const missing = uniqueWords.filter((w) => !resolvedMap.has(w));
  if (missing.length > 0) {
    let nextIdx = 0;
    const worker = async () => {
      while (nextIdx < missing.length) {
        const word = missing[nextIdx++];
        const enriched = await lookupWordWithCache(word);
        resolvedMap.set(word, enriched);
      }
    };
    const workers = Array.from({ length: Math.min(concurrency, missing.length) }, () => worker());
    await Promise.all(workers);
  }

  return uniqueWords.map((w) => resolvedMap.get(w)!);
}

export function safeParseStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
