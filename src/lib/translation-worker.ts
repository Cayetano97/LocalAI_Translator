import { pipeline, env } from "@huggingface/transformers";
import { getModelName } from "./languages";
import { parseCachedModel } from "./cacheKey";
import { translateChunkedText } from "./chunking";
import { getPipeline, setPipeline } from "./pipelineCache";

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

/**
 * Extracts the translated string from a pipeline result, which is either a
 * single `{ translation_text }` object or an array of them.
 */
function extractTranslationText(result: unknown): string {
  if (typeof result === "object" && result !== null && "translation_text" in result) {
    return (result as { translation_text: string }).translation_text;
  }
  if (Array.isArray(result)) {
    return (result as Array<{ translation_text: string }>).map((r) => r.translation_text).join(" ");
  }
  return "";
}

/**
 * Loads a translation pipeline for the given model, reporting download
 * progress against `id` and falling back from WebGPU to WASM to defaults.
 *
 * @param pipelineName - Pipeline task name (always `"translation"`).
 * @param modelName - Full Hugging Face model id (e.g. `"Xenova/opus-mt-es-en"`).
 * @param id - Request id used to tag progress callbacks.
 */
async function loadPipeline(pipelineName: string, modelName: string, id: number): Promise<unknown> {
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
        const pair = parseCachedModel(req.url);
        if (pair) {
          models.add(pair);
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

      // Compare normalized pairs so 3-letter aliases (e.g. en-jap) delete
      // the same files the model list reports as installed.
      for (const req of keys) {
        if (parseCachedModel(req.url) === model) {
          await cache.delete(req);
        }
      }

      pipelineCache.delete(model);

      const updatedKeys = await cache.keys();
      const models = new Set<string>();
      for (const req of updatedKeys) {
        const pair = parseCachedModel(req.url);
        if (pair) {
          models.add(pair);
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
      if (!getPipeline(pipelineCache, cacheKey)) {
        self.postMessage({ type: "status", status: "loading", id });
        const translator = await loadPipeline(MODEL_PIPELINE, modelName, id);
        setPipeline(pipelineCache, cacheKey, translator);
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
      let translator = getPipeline(pipelineCache, cacheKey);

      if (!translator) {
        self.postMessage({ type: "status", status: "loading", id });
        const modelName = getModelName(from, to);
        translator = await loadPipeline(MODEL_PIPELINE, modelName, id);
        setPipeline(pipelineCache, cacheKey, translator);
      }

      self.postMessage({ type: "status", status: "translating", id });

      const translatorFn = translator as (input: string) => Promise<unknown>;

      const { translation: translatedText } = await translateChunkedText(
        text,
        async (chunk) => extractTranslationText(await translatorFn(chunk)),
        {
          onStart: (info) => {
            if (info.truncated && info.notice) {
              self.postMessage({
                type: "status",
                status: "translating",
                notice: info.notice,
                id,
              });
            }
          },
          onProgress: (done, total) => {
            self.postMessage({
              type: "progress",
              progress: Math.round((done / total) * 100),
              chunk: done,
              chunks: total,
              id,
            });
          },
        },
      );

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
