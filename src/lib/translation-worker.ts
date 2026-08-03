import { pipeline, env } from "@huggingface/transformers";
import { getModelName, normalizeCachedModel } from "./languages";

env.allowLocalModels = false;

const pipelineCache = new Map<string, unknown>();

const MODEL_PIPELINE = "translation";

interface ProgressUpdate {
  status: string;
  progress?: number;
  file?: string;
}

function makeProgressCallback(id: number) {
  return (progress: ProgressUpdate) => {
    if (progress.status === "progress") {
      self.postMessage({
        type: "progress",
        progress: progress.progress,
        file: progress.file,
        id,
      });
    }
  };
}

async function loadPipeline(
  pipelineName: string,
  modelName: string,
  id: number,
): Promise<unknown> {
  const progress_callback = makeProgressCallback(id);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pipelineFn = pipeline as (...args: any[]) => Promise<unknown>;

  try {
    return await pipelineFn(pipelineName, modelName, {
      device: "webgpu",
      progress_callback,
    });
  } catch (webgpuError) {
    console.warn("[Worker] WebGPU failed, falling back to WASM:", webgpuError);
    try {
      return await pipelineFn(pipelineName, modelName, {
        device: "wasm",
        progress_callback,
      });
    } catch (wasmError) {
      console.warn("[Worker] WASM failed, trying defaults:", wasmError);
      return await pipelineFn(pipelineName, modelName, {
        progress_callback,
      });
    }
  }
}

self.onmessage = async (event: MessageEvent) => {
  const { type, from, to, text, id, model } = event.data;

  if (type === "abort") {
    self.postMessage({ type: "status", status: "idle", id });
    return;
  }

  if (type === "check_cached") {
    try {
      const cache = await caches.open("transformers-cache");
      const keys = await cache.keys();
      const models = new Set<string>();
      for (const req of keys) {
        const match = req.url.match(/Xenova\/opus-mt-([a-z]{2})-([a-z]{2,3})/);
        if (match) {
          models.add(normalizeCachedModel(`${match[1]}-${match[2]}`));
        }
      }
      self.postMessage({
        type: "cached_models",
        models: Array.from(models),
        id,
      });
    } catch {
      self.postMessage({ type: "cached_models", models: [], id });
    }
    return;
  }

  if (type === "delete_model" && model) {
    try {
      const cache = await caches.open("transformers-cache");
      const keys = await cache.keys();

      for (const req of keys) {
        if (req.url.includes(`Xenova/opus-mt-${model}`)) {
          await cache.delete(req);
        }
      }

      pipelineCache.delete(model);

      const updatedKeys = await cache.keys();
      const models = new Set<string>();
      for (const req of updatedKeys) {
        const match = req.url.match(/Xenova\/opus-mt-([a-z]{2})-([a-z]{2,3})/);
        if (match) {
          models.add(normalizeCachedModel(`${match[1]}-${match[2]}`));
        }
      }
      self.postMessage({
        type: "cached_models",
        models: Array.from(models),
        id,
      });
    } catch (error: unknown) {
      const err = error as Error;
      self.postMessage({
        type: "error",
        error: err.message || "Delete failed",
        id,
      });
    }
    return;
  }

  if (type === "download_model") {
    const cacheKey = `${from}-${to}`;
    const modelName = getModelName(from, to);

    try {
      if (!pipelineCache.has(cacheKey)) {
        self.postMessage({ type: "status", status: "loading", id });
        const translator = await loadPipeline(
          MODEL_PIPELINE,
          modelName,
          id,
        );
        pipelineCache.set(cacheKey, translator);
      }
      self.postMessage({ type: "status", status: "ready", id });
    } catch (error: unknown) {
      const err = error as Error;
      self.postMessage({
        type: "error",
        error: err.message || "Download failed",
        id,
      });
    }
    return;
  }

  if (type === "translate") {
    const cacheKey = `${from}-${to}`;

    try {
      let translator = pipelineCache.get(cacheKey);

      if (!translator) {
        self.postMessage({ type: "status", status: "loading", id });
        const modelName = getModelName(from, to);
        translator = await loadPipeline(
          MODEL_PIPELINE,
          modelName,
          id,
        );
        pipelineCache.set(cacheKey, translator);
      }

      self.postMessage({ type: "status", status: "translating", id });

      const translatorFn = translator as (
        input: string,
        options?: Record<string, unknown>,
      ) => Promise<unknown>;

      const result = await translatorFn(text, { max_length: 512 });

      const translatedText =
        typeof result === "object" && "translation_text" in result
          ? (result as { translation_text: string }).translation_text
          : Array.isArray(result)
            ? (result as Array<{ translation_text: string }>)
                .map((r) => r.translation_text)
                .join(" ")
            : "";

      self.postMessage({
        type: "result",
        translation: translatedText,
        id,
      });
    } catch (error: unknown) {
      const err = error as Error;
      console.error("Worker translation error:", err);
      self.postMessage({
        type: "error",
        error: err.message || "Translation failed",
        id,
      });
    }
  }
};
