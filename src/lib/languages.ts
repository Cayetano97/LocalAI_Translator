export interface LanguageInfo {
  code: string;
  label: string;
}

// Languages available for translation. Only pairs supported by a real
// on-device Xenova/opus-mt model are listed (see SUPPORTED_DIRECTIONS).
export const TRANSLATION_LANGUAGES: LanguageInfo[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "nl", label: "Nederlands" },
  { code: "ru", label: "Русский" },
  { code: "zh", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "ar", label: "العربية" },
  { code: "pl", label: "Polski" },
  { code: "hi", label: "हिन्दी" },
];

export const UI_LANGUAGES: LanguageInfo[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "zh", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "ru", label: "Русский" },
  { code: "pl", label: "Polski" },
  { code: "hi", label: "हिन्दी" },
];

// Directional support matrix derived from the models Xenova exposes on
// Hugging Face (Xenova/opus-mt-{from}-{to}). If a direction is missing here
// there is no on-device model for it, so the pair is never offered in the UI.
export const SUPPORTED_DIRECTIONS: Record<string, string[]> = {
  en: ["es", "fr", "de", "it", "nl", "ru", "zh", "ja", "ko", "ar", "hi"],
  es: ["en", "de", "fr", "it", "ru"],
  fr: ["en", "es", "de", "it", "nl", "ru"],
  de: ["en", "es", "fr"],
  it: ["en", "es", "fr"],
  nl: ["en", "fr"],
  ru: ["en", "es", "fr"],
  zh: ["en"],
  ja: ["en"],
  ko: ["en"],
  ar: ["en"],
  pl: ["en"],
  hi: ["en"],
};

export function canTranslate(from: string, to: string): boolean {
  return from !== to && (SUPPORTED_DIRECTIONS[from] ?? []).includes(to);
}

/**
 * Resolves a (possibly unsupported) language pair to the nearest supported one.
 *
 * Keeps a valid pair untouched, otherwise preserves the source language when
 * it supports any direction, and finally falls back to `"es"` → `"en"`.
 * Pure helper so the fallback rule is unit-testable; adopted by `ui.ts`
 * `ensureValidPair` (task 3.4).
 *
 * @param sourceLang - Requested source language code.
 * @param targetLang - Requested target language code.
 * @returns The `[source, target]` pair the UI should use.
 */
export function resolveValidPair(sourceLang: string, targetLang: string): [string, string] {
  if (canTranslate(sourceLang, targetLang)) return [sourceLang, targetLang];
  const targets = SUPPORTED_DIRECTIONS[sourceLang] ?? [];
  if (targets.length > 0) return [sourceLang, targets[0]];
  return ["es", "en"];
}

// Some OPUS model ids use a 3-letter language token; map the app pair to the
// real model id. English↔Japanese is the only special case.
export function getModelName(from: string, to: string): string {
  if (from === "en" && to === "ja") return "Xenova/opus-mt-en-jap";
  return `Xenova/opus-mt-${from}-${to}`;
}

// Reverse of getModelName: from a model id found in the cache back to the
// canonical two-letter app pair.
const MODEL_ALIASES: Record<string, string> = {
  "en-jap": "en-ja",
  "jap-en": "ja-en",
};

export function normalizeCachedModel(model: string): string {
  return MODEL_ALIASES[model] ?? model;
}
