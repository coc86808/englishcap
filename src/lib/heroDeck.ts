import { ClientFlashcard } from "./types";

export const HERO_FREE_LIMIT = 10;

export interface HeroSampleCardItem {
  card: Omit<ClientFlashcard, "id">;
  examTag: string;
  tagTone: "vocab" | "board" | "spell";
}

export const HERO_SAMPLE_CARDS: HeroSampleCardItem[] = [
  {
    card: {
      word: "decorous",
      phonetic: "/ˈdek.ər.əs/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "শালীন, যথাযথ, মার্জিত",
      englishMeaning: "In keeping with good taste and propriety; polite and restrained.",
      synonyms: ["proper", "appropriate", "seemly", "decent"],
      antonyms: ["unsuitable", "indecorous", "improper"],
      exampleSentence: "Students are expected to maintain decorous conduct during the seminar.",
    },
    examTag: "DU C 01-02 · Syn/Ant",
    tagTone: "vocab",
  },
  {
    card: {
      word: "proper",
      phonetic: "/ˈprɒp.ər/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "যথাযথ, সঠিক, উপযুক্ত",
      englishMeaning: "Truly what something is said or regarded to be; right and suitable.",
      synonyms: ["appropriate", "becoming", "decorous", "correct"],
      antonyms: ["improper", "wrong", "unsuitable"],
      exampleSentence: "The first thing needed was a proper cage for the royal bird.",
    },
    examTag: "HSC Unit 1 · DU C",
    tagTone: "board",
  },
  {
    card: {
      word: "acquaintance",
      phonetic: "/əˈkweɪn.təns/",
      audioUrl: "",
      partOfSpeech: "noun",
      banglaMeaning: "পরিচিতি, আলাপ, জানাশোনা",
      englishMeaning: "Knowledge or experience of something; a person one knows slightly.",
      synonyms: ["familiarity", "contact", "associate"],
      antonyms: ["stranger", "ignorance"],
      exampleSentence: "He made the acquaintance of several scholars at the university.",
    },
    examTag: "Admission · Spelling",
    tagTone: "spell",
  },
  {
    card: {
      word: "resilient",
      phonetic: "/rɪˈzɪl.i.ənt/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "স্থিতিস্থাপক, প্রতিকূলতা সহনশীল",
      englishMeaning: "Able to withstand or recover quickly from difficult conditions.",
      synonyms: ["adaptable", "hardy", "buoyant", "flexible"],
      antonyms: ["fragile", "brittle", "vulnerable"],
      exampleSentence: "Resilient students turn exam setbacks into stronger preparation.",
    },
    examTag: "DU B · Vocab",
    tagTone: "vocab",
  },
  {
    card: {
      word: "lasting",
      phonetic: "/ˈlɑː.stɪŋ/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "স্থায়ী, দীর্ঘস্থায়ী, টেকসই",
      englishMeaning: "Enduring or able to endure over a long period of time.",
      synonyms: ["enduring", "permanent", "durable", "perpetual"],
      antonyms: ["temporary", "brief", "fleeting"],
      exampleSentence: "This ancient proverb explains the lasting effects of education in our lives.",
    },
    examTag: "HSC Unit 1 · DU",
    tagTone: "board",
  },
  {
    card: {
      word: "pragmatic",
      phonetic: "/præɡˈmæt.ɪk/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "বাস্তবধর্মী, ব্যবহারিক",
      englishMeaning: "Dealing with things sensibly and realistically in a practical way.",
      synonyms: ["practical", "realistic", "sensible", "matter-of-fact"],
      antonyms: ["idealistic", "impractical", "unrealistic"],
      exampleSentence: "She adopted a pragmatic study schedule focused on high-yield board topics.",
    },
    examTag: "Admission · Syn/Ant",
    tagTone: "vocab",
  },
  {
    card: {
      word: "benevolent",
      phonetic: "/bəˈnev.əl.ənt/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "দয়ালু, পরোপকারী, হিতৈষী",
      englishMeaning: "Well meaning and kindly; organized for doing good.",
      synonyms: ["kind", "charitable", "generous", "altruistic"],
      antonyms: ["malevolent", "cruel", "unkind"],
      exampleSentence: "A benevolent mentor guided the first-year examinees through every mock test.",
    },
    examTag: "RU / GST · Syn/Ant",
    tagTone: "vocab",
  },
  {
    card: {
      word: "alleviate",
      phonetic: "/əˈliː.vi.eɪt/",
      audioUrl: "",
      partOfSpeech: "verb",
      banglaMeaning: "উপশম করা, লাঘব করা",
      englishMeaning: "To make suffering, deficiency, or a problem less severe.",
      synonyms: ["relieve", "ease", "mitigate", "lessen"],
      antonyms: ["aggravate", "intensify", "worsen"],
      exampleSentence: "Spaced repetition helps alleviate last-minute exam anxiety.",
    },
    examTag: "CU / JU · Vocab",
    tagTone: "vocab",
  },
  {
    card: {
      word: "committee",
      phonetic: "/kəˈmɪt.i/",
      audioUrl: "",
      partOfSpeech: "noun",
      banglaMeaning: "সমিতি, পরিষদ, কমিটি",
      englishMeaning: "A group of people appointed for a specific function by a larger group.",
      synonyms: ["board", "panel", "council", "commission"],
      antonyms: ["individual"],
      exampleSentence: "The scholarship committee reviewed every candidate's academic record.",
    },
    examTag: "DU / GST · Spelling",
    tagTone: "spell",
  },
  {
    card: {
      word: "ubiquitous",
      phonetic: "/juːˈbɪk.wɪ.təs/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "সর্বব্যাপী, সর্বত্র বিরাজমান",
      englishMeaning: "Present, appearing, or found everywhere.",
      synonyms: ["omnipresent", "pervasive", "universal", "everywhere"],
      antonyms: ["rare", "scarce", "uncommon"],
      exampleSentence: "Digital flashcards have become ubiquitous among admission aspirants.",
    },
    examTag: "DU A · Vocab",
    tagTone: "vocab",
  },
  {
    card: {
      word: "eloquent",
      phonetic: "/ˈel.ə.kwənt/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "বাক্পটু, প্রাঞ্জল, সুবক্তা",
      englishMeaning: "Fluent or persuasive in speaking or writing.",
      synonyms: ["articulate", "fluent", "expressive", "persuasive"],
      antonyms: ["inarticulate", "hesitant", "halting"],
      exampleSentence: "Her eloquent essay earned the highest score in the board exam.",
    },
    examTag: "HSC Board · Syn/Ant",
    tagTone: "board",
  },
  {
    card: {
      word: "ephemeral",
      phonetic: "/ɪˈfem.ər.əl/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "ক্ষণস্থায়ী, স্বল্পস্থায়ী",
      englishMeaning: "Lasting for a very short time.",
      synonyms: ["fleeting", "transient", "brief", "short-lived"],
      antonyms: ["lasting", "permanent", "enduring"],
      exampleSentence: "Crammed facts can feel ephemeral unless reviewed at spaced intervals.",
    },
    examTag: "DU B · Syn/Ant",
    tagTone: "vocab",
  },
  {
    card: {
      word: "meticulous",
      phonetic: "/məˈtɪk.jə.ləs/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "অতিসতর্ক, খুঁটিনাটি বিষয়ে যত্নবান",
      englishMeaning: "Showing great attention to detail; very careful and precise.",
      synonyms: ["thorough", "scrupulous", "precise", "diligent"],
      antonyms: ["careless", "negligent", "sloppy"],
      exampleSentence: "He kept meticulous notes on every past board passage.",
    },
    examTag: "Medical / DU · Vocab",
    tagTone: "vocab",
  },
  {
    card: {
      word: "bureaucracy",
      phonetic: "/bjʊəˈrɒk.rə.si/",
      audioUrl: "",
      partOfSpeech: "noun",
      banglaMeaning: "আমলাতন্ত্র, দাপ্তরিক শাসনব্যবস্থা",
      englishMeaning: "A system of government or administration with strict rules and officials.",
      synonyms: ["administration", "officialdom", "directorate"],
      antonyms: ["autonomy", "informality"],
      exampleSentence: "Applicants had to navigate excessive bureaucracy during registration.",
    },
    examTag: "Admission · Spelling",
    tagTone: "spell",
  },
  {
    card: {
      word: "magnanimous",
      phonetic: "/mæɡˈnæn.ɪ.məs/",
      audioUrl: "",
      partOfSpeech: "adjective",
      banglaMeaning: "উদারচেতা, মহৎপ্রাণ, ক্ষমাশীল",
      englishMeaning: "Generous or forgiving, especially toward a rival or less powerful person.",
      synonyms: ["generous", "noble", "benevolent", "chivalrous"],
      antonyms: ["petty", "vindictive", "mean-spirited"],
      exampleSentence: "The captain showed a magnanimous spirit after the final match.",
    },
    examTag: "DU C · Syn/Ant",
    tagTone: "vocab",
  },
];

export function getNextHeroStep(
  currentIdx: number,
  isAuthenticated: boolean,
  totalCards: number = HERO_SAMPLE_CARDS.length
): { nextIdx: number; showAuthGate: boolean } {
  const safeTotal = Math.max(1, totalCards);
  const freeCeiling = Math.min(HERO_FREE_LIMIT, safeTotal);

  if (!isAuthenticated && currentIdx >= freeCeiling - 1) {
    return { nextIdx: freeCeiling - 1, showAuthGate: true };
  }

  return {
    nextIdx: (currentIdx + 1) % safeTotal,
    showAuthGate: false,
  };
}

export function getPrevHeroStep(
  currentIdx: number,
  showAuthGate: boolean
): { nextIdx: number; showAuthGate: boolean } {
  if (showAuthGate) {
    return { nextIdx: currentIdx, showAuthGate: false };
  }
  return {
    nextIdx: Math.max(0, currentIdx - 1),
    showAuthGate: false,
  };
}
