import { describe, expect, it } from "vitest";
import {
  CHUNK_LIMIT_NOTICE,
  MAX_CHUNKS,
  splitSentences,
  splitTextWithCap,
  translateChunkedText,
} from "../src/lib/chunking";
import {
  createDownloadProgress,
  isKnownId,
  updateDownloadProgress,
} from "../src/lib/downloadProgress";

describe("splitSentences", () => {
  it("returns no chunks for empty input", () => {
    expect(splitSentences("")).toEqual([]);
    expect(splitSentences("   \n  ")).toEqual([]);
  });

  it("keeps a single short sentence in one chunk", () => {
    expect(splitSentences("Hello world.")).toEqual(["Hello world."]);
  });

  it("packs short sentences within budget preserving order", () => {
    const chunks = splitSentences("First. Second! Third?");
    expect(chunks).toEqual(["First. Second! Third?"]);
  });

  it("splits into bounded chunks for long input", () => {
    const text = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
    const chunks = splitSentences(text, 100);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(100);
    }
    expect(chunks.join(" ")).toBe(text);
  });

  it("hard-splits a single over-long sentence", () => {
    const chunks = splitSentences("a".repeat(500), 400);
    expect(chunks).toEqual(["a".repeat(400), "a".repeat(100)]);
  });

  it("flushes packed words before slicing an over-long word", () => {
    const chunks = splitSentences(`Short words here ${"b".repeat(500)} tail end.`, 400);
    expect(chunks[0]).toBe("Short words here");
    expect(chunks).toContain("b".repeat(400));
    expect(chunks[chunks.length - 1]).toContain("tail end.");
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(400);
    }
  });

  it("overflows packed words into a fresh chunk", () => {
    const sentence = `${"a".repeat(150)} ${"b".repeat(150)} ${"c".repeat(150)}.`;
    expect(splitSentences(sentence, 400)).toEqual([
      `${"a".repeat(150)} ${"b".repeat(150)}`,
      `${"c".repeat(150)}.`,
    ]);
  });

  it("restarts packing at paragraph breaks", () => {
    expect(splitSentences("Alpha.\nBeta.")).toEqual(["Alpha.", "Beta."]);
  });
});

describe("splitTextWithCap", () => {
  it("passes small input through without truncation", () => {
    const result = splitTextWithCap("Hello world.");
    expect(result).toEqual({ chunks: ["Hello world."], truncated: false, notice: null });
  });

  it("caps chunks at MAX_CHUNKS with a visible notice", () => {
    const text = Array.from({ length: 25 }, (_, i) => `Sentence ${i} fits.`).join("\n");
    const result = splitTextWithCap(text, 30, MAX_CHUNKS);
    expect(result.chunks).toHaveLength(MAX_CHUNKS);
    expect(result.truncated).toBe(true);
    expect(result.notice).toBe(CHUNK_LIMIT_NOTICE);
    expect(CHUNK_LIMIT_NOTICE).toContain(String(MAX_CHUNKS));
  });
});

describe("translateChunkedText", () => {
  it("translates chunks sequentially and concatenates in order", async () => {
    const seen: string[] = [];
    const result = await translateChunkedText(
      "First sentence. Second sentence. Third sentence.",
      async (chunk) => {
        seen.push(chunk);
        return `[${chunk}]`;
      },
      {},
      20,
    );
    expect(seen).toEqual(["First sentence.", "Second sentence.", "Third sentence."]);
    expect(result.translation).toBe("[First sentence.] [Second sentence.] [Third sentence.]");
    expect(result.truncated).toBe(false);
    expect(result.notice).toBeNull();
  });

  it("emits per-chunk progress and onStart info", async () => {
    const progress: Array<[number, number]> = [];
    let startedWith: { total: number; truncated: boolean } | null = null;
    await translateChunkedText("Alpha. Beta.", async (chunk) => chunk, {
      onStart: (info) => {
        startedWith = { total: info.total, truncated: info.truncated };
      },
      onProgress: (done, total) => {
        progress.push([done, total]);
      },
    });
    expect(startedWith).toEqual({ total: 1, truncated: false });
    expect(progress).toEqual([[1, 1]]);
  });

  it("never silently truncates a 5k-char paste within the cap", async () => {
    const sentences = Array.from(
      { length: 100 },
      (_, i) => `Sentence number ${i} carries some translatable content.`,
    );
    const text = sentences.join(" ");
    expect(text.length).toBeGreaterThan(5000);
    const result = await translateChunkedText(text, async (chunk) => chunk);
    expect(result.truncated).toBe(false);
    for (const sentence of sentences) {
      expect(result.translation).toContain(sentence);
    }
  });

  it("caps over-long input with a visible notice and translates the head", async () => {
    const text = Array.from({ length: 25 }, (_, i) => `Sentence ${i} fits.`).join("\n");
    const translated: string[] = [];
    const result = await translateChunkedText(
      text,
      async (chunk) => {
        translated.push(chunk);
        return chunk;
      },
      {},
      30,
      MAX_CHUNKS,
    );
    expect(translated).toHaveLength(MAX_CHUNKS);
    expect(result.truncated).toBe(true);
    expect(result.notice).toBe(CHUNK_LIMIT_NOTICE);
    expect(result.translation).toBe(translated.join(" "));
  });

  it("resolves empty input without calling the translator", async () => {
    let calls = 0;
    const result = await translateChunkedText("   \n  ", async () => {
      calls += 1;
      return "";
    });
    expect(calls).toBe(0);
    expect(result).toEqual({ total: 0, truncated: false, notice: null, translation: "" });
  });
});

describe("dual download progress", () => {
  it("tracks pair and reverse percents independently", () => {
    let state = createDownloadProgress(1, 2);
    state = updateDownloadProgress(state, 1, 40);
    state = updateDownloadProgress(state, 2, 80);
    expect(state.percents).toEqual({ 1: 40, 2: 80 });
    state = updateDownloadProgress(state, 1, 100);
    expect(state.percents).toEqual({ 1: 100, 2: 80 });
  });

  it("ignores progress for unknown ids without cloning", () => {
    const state = createDownloadProgress(1, 2);
    expect(updateDownloadProgress(state, 99, 50)).toBe(state);
  });

  it("skips cloning when the percent is unchanged", () => {
    let state = createDownloadProgress(1, null);
    state = updateDownloadProgress(state, 1, 10);
    expect(updateDownloadProgress(state, 1, 10)).toBe(state);
  });
});

describe("stale-id guard", () => {
  it("recognizes live ids and rejects stale ones", () => {
    expect(isKnownId(3, [3, 4, 5])).toBe(true);
    expect(isKnownId(2, [3, 4, 5])).toBe(false);
    expect(isKnownId(7, [null, 7])).toBe(true);
    expect(isKnownId(7, [null, null])).toBe(false);
  });
});
