import { describe, expect, it } from "vitest";
import { normalizeCachedModel, parseCachedModel } from "../src/lib/cacheKey";

const MODEL_URL =
  "https://huggingface.co/Xenova/opus-mt-es-en/resolve/main/onnx/model_quantized.onnx";

describe("parseCachedModel regex", () => {
  it("parses a regular model URL into its pair", () => {
    expect(parseCachedModel(MODEL_URL)).toBe("es-en");
  });

  it("resolves the en-jap alias to en-ja", () => {
    expect(
      parseCachedModel("https://huggingface.co/Xenova/opus-mt-en-jap/resolve/main/config.json"),
    ).toBe("en-ja");
  });

  it("parses three-letter target tokens", () => {
    expect(parseCachedModel("https://cdn.test/Xenova/opus-mt-en-zho/blob/model.onnx")).toBe(
      "en-zho",
    );
  });

  it("rejects URLs without a model id", () => {
    expect(parseCachedModel("https://huggingface.co/Xenova/other-model/resolve/main/x")).toBe(null);
    expect(parseCachedModel("")).toBe(null);
  });
});

describe("normalizeCachedModel re-export", () => {
  it("resolves known aliases", () => {
    expect(normalizeCachedModel("en-jap")).toBe("en-ja");
    expect(normalizeCachedModel("jap-en")).toBe("ja-en");
  });

  it("leaves canonical pairs untouched", () => {
    expect(normalizeCachedModel("es-en")).toBe("es-en");
  });
});
