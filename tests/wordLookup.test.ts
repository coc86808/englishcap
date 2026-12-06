import { describe, expect, it } from "vitest";
import {
  dedupeWordList,
  extractBanglaFromWikitext,
  fetchWordFromFreeSources,
  parseGoogleTranslateBangla,
  parseWiktionarySynAnt,
  selectCleanExample,
} from "@/lib/wordLookup";

describe("Free Word Enrichment Engine", () => {
  it("deduplicates synonyms/antonyms and excludes the target word", () => {
    const out = dedupeWordList(
      ["Resilient", "tough", "TOUGH", "strong", "hardy", "adaptable", "buoyant", "flexible"],
      "resilient",
      5
    );
    expect(out).toEqual(["tough", "strong", "hardy", "adaptable", "buoyant"]);
  });

  it("parses Google Translate gtx Bangla primary + dictionary equivalents", () => {
    const mockGtx = [
      [["স্থিতিস্থাপক", "resilient"]],
      [["adjective", ["নমনীয়", "দৃঢ়", "স্থিতিস্থাপক"]]],
    ];
    expect(parseGoogleTranslateBangla(mockGtx)).toBe("স্থিতিস্থাপক, নমনীয়, দৃঢ়");
  });

  it("parses en.wiktionary synonyms/antonyms and bn.wiktionary Bangla meanings", () => {
    const wt = "==English==\n{{syn|en|strong|tough|q=informal}}\n{{ant|en|fragile|weak}}";
    const parsed = parseWiktionarySynAnt(wt);
    expect(parsed.synonyms).toEqual(["strong", "tough"]);
    expect(parsed.antonyms).toEqual(["fragile", "weak"]);

    const bnWt = "==ইংরেজি==\n# [[দৃঢ়]] এবং স্থিতিস্থাপক";
    expect(extractBanglaFromWikitext(bnWt)).toBe("দৃঢ় এবং স্থিতিস্থাপক");
  });

  it("selects a clean Tatoeba example sentence (30-120 chars) containing the word", () => {
    const ex = selectCleanExample(
      [
        "Too short.",
        "She remained remarkably resilient throughout the difficult examination season.",
      ],
      "resilient"
    );
    expect(ex).toBe("She remained remarkably resilient throughout the difficult examination season.");
  });

  it("aggregates multi-source free APIs and falls back to MyMemory when GTX and bn.wiktionary fail", async () => {
    const mockFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("dictionaryapi.dev")) {
        return new Response(
          JSON.stringify([
            {
              phonetic: "/rɪˈzɪl.jənt/",
              phonetics: [{ audio: "https://example.com/resilient.mp3" }],
              meanings: [
                {
                  partOfSpeech: "adjective",
                  definitions: [{ definition: "Able to recover quickly from difficulties." }],
                  synonyms: ["tough", "strong"],
                  antonyms: ["fragile"],
                },
              ],
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("rel_syn")) {
        return new Response(JSON.stringify([{ word: "hardy" }, { word: "tough" }]), { status: 200 });
      }
      if (url.includes("rel_ant")) {
        return new Response(JSON.stringify([{ word: "weak" }]), { status: 200 });
      }
      if (url.includes("translate.googleapis.com")) {
        return new Response(null, { status: 500 });
      }
      if (url.includes("bn.wiktionary.org")) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (url.includes("mymemory.translated.net")) {
        return new Response(
          JSON.stringify({ responseData: { translatedText: "স্থিতিস্থাপক" } }),
          { status: 200 }
        );
      }
      if (url.includes("tatoeba.org")) {
        return new Response(
          JSON.stringify({
            results: [{ text: "Bangladeshi students are remarkably resilient under exam pressure." }],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const result = await fetchWordFromFreeSources("Resilient", mockFetch);
    expect(result.word).toBe("resilient");
    expect(result.phonetic).toBe("/rɪˈzɪl.jənt/");
    expect(result.audioUrl).toBe("https://example.com/resilient.mp3");
    expect(result.banglaMeaning).toBe("স্থিতিস্থাপক");
    expect(result.synonyms).toContain("tough");
    expect(result.synonyms).toContain("hardy");
    expect(result.antonyms).toContain("fragile");
    expect(result.antonyms).toContain("weak");
    expect(result.exampleSentence).toContain("resilient");
  });
});
