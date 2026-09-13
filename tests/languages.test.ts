import { describe, expect, it } from "vitest";
import {
  SUPPORTED_DIRECTIONS,
  TRANSLATION_LANGUAGES,
  canTranslate,
  getModelName,
  normalizeCachedModel,
  resolveValidPair,
} from "../src/lib/languages";

const EXPECTED_CODES = [
  "en",
  "es",
  "fr",
  "de",
  "it",
  "nl",
  "ru",
  "zh",
  "ja",
  "ko",
  "ar",
  "pl",
  "hi",
];

describe("TRANSLATION_LANGUAGES matrix", () => {
  it("exposes exactly the 13 supported translation languages", () => {
    expect(TRANSLATION_LANGUAGES.map((l) => l.code).sort()).toEqual([...EXPECTED_CODES].sort());
  });

  it("has unique codes with non-empty labels", () => {
    const codes = TRANSLATION_LANGUAGES.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const lang of TRANSLATION_LANGUAGES) {
      expect(lang.label.length).toBeGreaterThan(0);
    }
  });

  it("gives every translation language a direction entry", () => {
    for (const lang of TRANSLATION_LANGUAGES) {
      expect(SUPPORTED_DIRECTIONS[lang.code]).toBeDefined();
    }
  });
});

describe("canTranslate", () => {
  it.each([
    ["en", "es"],
    ["es", "en"],
    ["en", "ja"],
    ["ja", "en"],
    ["zh", "en"],
    ["en", "zh"],
    ["pl", "en"],
    ["fr", "nl"],
  ])("allows %s -> %s", (from, to) => {
    expect(canTranslate(from, to)).toBe(true);
  });

  it.each([
    ["zh", "ja"],
    ["en", "pl"],
    ["ja", "zh"],
    ["ko", "es"],
    ["en", "en"],
    ["es", "es"],
    ["xx", "en"],
    ["en", "xx"],
  ])("rejects %s -> %s", (from, to) => {
    expect(canTranslate(from, to)).toBe(false);
  });
});

describe("getModelName alias", () => {
  it("maps en-ja to the 3-letter en-jap model id", () => {
    expect(getModelName("en", "ja")).toBe("Xenova/opus-mt-en-jap");
  });

  it("uses plain pair ids for regular directions", () => {
    expect(getModelName("es", "en")).toBe("Xenova/opus-mt-es-en");
    expect(getModelName("ja", "en")).toBe("Xenova/opus-mt-ja-en");
  });
});

describe("normalizeCachedModel alias", () => {
  it("maps 3-letter tokens back to canonical pairs", () => {
    expect(normalizeCachedModel("en-jap")).toBe("en-ja");
    expect(normalizeCachedModel("jap-en")).toBe("ja-en");
  });

  it("leaves canonical pairs untouched", () => {
    expect(normalizeCachedModel("es-en")).toBe("es-en");
  });
});

describe("resolveValidPair fallback", () => {
  it("keeps supported pairs untouched", () => {
    expect(resolveValidPair("es", "en")).toEqual(["es", "en"]);
    expect(resolveValidPair("en", "ja")).toEqual(["en", "ja"]);
  });

  it("preserves the source language when it supports another direction", () => {
    expect(resolveValidPair("es", "ja")).toEqual(["es", "en"]);
    expect(resolveValidPair("pl", "ja")).toEqual(["pl", "en"]);
  });

  it("falls back to es -> en for unknown languages", () => {
    expect(resolveValidPair("xx", "yy")).toEqual(["es", "en"]);
  });
});
