import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";

const localeResources: Record<string, () => Promise<unknown>> = {
  es: () => import("./i18n/locales/es.json"),
  en: () => import("./i18n/locales/en.json"),
  fr: () => import("./i18n/locales/fr.json"),
  de: () => import("./i18n/locales/de.json"),
  it: () => import("./i18n/locales/it.json"),
  zh: () => import("./i18n/locales/zh.json"),
  ja: () => import("./i18n/locales/ja.json"),
  ru: () => import("./i18n/locales/ru.json"),
  pl: () => import("./i18n/locales/pl.json"),
  hi: () => import("./i18n/locales/hi.json"),
};

const loadedResources: Record<string, { translation: Record<string, string> }> = {};

async function preloadLanguage(lang: string): Promise<void> {
  const loader = localeResources[lang];
  if (!loader || loadedResources[lang]) return;
  const module = await loader();
  loadedResources[lang] = {
    translation: (module as { default: Record<string, string> }).default ?? module,
  } as { translation: Record<string, string> };
}

function getCachedLanguage(): string | null {
  try {
    return localStorage.getItem("i18nextLng")?.split("-")[0] || null;
  } catch {
    return null;
  }
}

export async function initI18n(): Promise<void> {
  await preloadLanguage("en");
  const navigatorLang = navigator.language.split("-")[0];
  const cachedLang = getCachedLanguage();

  await preloadLanguage(navigatorLang);
  if (cachedLang && cachedLang !== navigatorLang) {
    await preloadLanguage(cachedLang);
  }

  const resources: Record<string, { translation: Record<string, string> }> = {};
  for (const [lang, bundle] of Object.entries(loadedResources)) {
    resources[lang] = { translation: bundle.translation };
  }

  await i18n.use(LanguageDetector).init({
    resources,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
  });

  // Make sure the resolved language (e.g. a previously cached one) actually
  // has its resource bundle loaded, otherwise it would silently fall back.
  const resolved = i18n.language?.split("-")[0] || "en";
  if (resolved && !loadedResources[resolved]) {
    await preloadLanguage(resolved);
    const bundle = loadedResources[resolved];
    if (bundle) {
      i18n.addResourceBundle(resolved, "translation", bundle.translation, true, true);
      i18n.changeLanguage(resolved);
    }
  }
}

export async function preloadLocale(lang: string): Promise<void> {
  await preloadLanguage(lang);
  const bundle = loadedResources[lang];
  if (bundle) {
    i18n.addResourceBundle(lang, "translation", bundle.translation, true, true);
  }
}

export default i18n;
