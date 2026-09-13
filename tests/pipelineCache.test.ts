import { describe, expect, it } from "vitest";
import {
  MAX_PIPELINES,
  createPipelineCache,
  getPipeline,
  setPipeline,
} from "../src/lib/pipelineCache";

describe("pipelineCache LRU", () => {
  it("misses on an empty cache", () => {
    const cache = createPipelineCache();
    expect(getPipeline(cache, "es-en")).toBeUndefined();
  });

  it("hits what was stored", () => {
    const cache = createPipelineCache();
    const pipeline = { id: "es-en" };
    setPipeline(cache, "es-en", pipeline);
    expect(getPipeline(cache, "es-en")).toBe(pipeline);
  });

  it("holds the pair plus its reverse without evicting", () => {
    expect(MAX_PIPELINES).toBe(2);
    const cache = createPipelineCache();
    setPipeline(cache, "es-en", "forward");
    setPipeline(cache, "en-es", "reverse");
    expect(getPipeline(cache, "es-en")).toBe("forward");
    expect(getPipeline(cache, "en-es")).toBe("reverse");
  });

  it("evicts the least-recently-used entry beyond MAX_PIPELINES", () => {
    const cache = createPipelineCache();
    setPipeline(cache, "es-en", "first");
    setPipeline(cache, "en-es", "second");
    setPipeline(cache, "fr-en", "third");
    expect(getPipeline(cache, "es-en")).toBeUndefined();
    expect(getPipeline(cache, "en-es")).toBe("second");
    expect(getPipeline(cache, "fr-en")).toBe("third");
  });

  it("refreshes recency on get (touch-on-get)", () => {
    const cache = createPipelineCache();
    setPipeline(cache, "es-en", "first");
    setPipeline(cache, "en-es", "second");
    expect(getPipeline(cache, "es-en")).toBe("first");
    setPipeline(cache, "fr-en", "third");
    expect(getPipeline(cache, "en-es")).toBeUndefined();
    expect(getPipeline(cache, "es-en")).toBe("first");
    expect(getPipeline(cache, "fr-en")).toBe("third");
  });

  it("refreshes recency on re-set", () => {
    const cache = createPipelineCache();
    setPipeline(cache, "es-en", "first");
    setPipeline(cache, "en-es", "second");
    setPipeline(cache, "es-en", "first-again");
    setPipeline(cache, "fr-en", "third");
    expect(getPipeline(cache, "en-es")).toBeUndefined();
    expect(getPipeline(cache, "es-en")).toBe("first-again");
  });
});
