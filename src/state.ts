export type TranslationStatus = "idle" | "loading" | "translating" | "ready" | "error";

export interface AppState {
  sourceText: string;
  sourceLang: string;
  targetLang: string;
  translation: string;
  status: TranslationStatus;
  progress: number;
  error: string | null;
  cachedModels: string[];
}

type EventName = "state-changed" | "models-changed";
type Listener = (state: AppState) => void;

const listeners: Map<EventName, Set<Listener>> = new Map();

export function on(event: EventName, fn: Listener): () => void {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event)!.add(fn);
  return () => listeners.get(event)?.delete(fn);
}

function emit(event: EventName): void {
  listeners.get(event)?.forEach((fn) => fn(state));
}

export const state: AppState = {
  sourceText: "",
  sourceLang: "es",
  targetLang: "en",
  translation: "",
  status: "idle",
  progress: 0,
  error: null,
  cachedModels: [],
};

function update(partial: Partial<AppState>): void {
  Object.assign(state, partial);
  emit("state-changed");
}

// ── Worker ──

let worker: Worker | null = null;
let requestId = 0;
let activeTranslationId: number | null = null;
let isMounted = true;

/**
 * Creates the translation Web Worker and wires its message protocol
 * (`status`/`progress`/`result`/`error`/`cached_models`) into app state.
 *
 * Posts an initial `check_cached` so the UI can mark downloaded pairs.
 */
export function initWorker(): void {
  worker = new Worker(new URL("./lib/translation-worker.ts", import.meta.url), { type: "module" });

  worker.onmessage = (e: MessageEvent) => {
    if (!isMounted) return;
    const { type, id } = e.data;

    if (
      id !== undefined &&
      activeTranslationId !== null &&
      id < activeTranslationId &&
      type === "result"
    ) {
      return;
    }

    switch (type) {
      case "status":
        if (e.data.status === "loading") {
          update({ status: "loading", progress: 0 });
        } else if (e.data.status === "translating") {
          update({ status: "translating" });
        } else if (e.data.status === "ready") {
          update({ status: "ready", error: null });
          worker!.postMessage({ type: "check_cached", id: requestId });
        }
        break;
      case "progress":
        update({ progress: Math.round(e.data.progress) });
        break;
      case "result":
        if (id === activeTranslationId) {
          update({ translation: e.data.translation, status: "ready", error: null });
        }
        break;
      case "error":
        if (id === activeTranslationId) {
          update({ error: e.data.error, status: "error" });
        }
        break;
      case "cached_models":
        state.cachedModels = e.data.models;
        if (state.status === "loading") update({ status: "ready" });
        emit("models-changed");
        break;
    }
  };

  worker.postMessage({ type: "check_cached", id: requestId });
}

export function terminateWorker(): void {
  isMounted = false;
  worker?.terminate();
}

// ── Actions ──

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Requests a debounced translation of `text` from `from` to `to`.
 *
 * Empty input clears the current translation instead of hitting the worker.
 * Only the latest request id updates state; stale results are ignored.
 *
 * @param text - Source text to translate.
 * @param from - Source language code.
 * @param to - Target language code.
 */
export function requestTranslation(text: string, from: string, to: string): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  if (!text.trim() || !worker) {
    update({ translation: "", status: "idle" });
    return;
  }
  debounceTimer = setTimeout(() => {
    const id = ++requestId;
    activeTranslationId = id;
    worker!.postMessage({ type: "translate", from, to, text, id });
  }, 400);
}

export function downloadModel(from: string, to: string): void {
  if (!worker) return;
  const id = ++requestId;
  update({ status: "loading", progress: 0, error: null });
  worker.postMessage({ type: "download_model", from, to, id });
  const revId = ++requestId;
  worker.postMessage({ type: "download_model", from: to, to: from, id: revId });
}

export function deleteModel(model: string): void {
  if (!worker) return;
  const id = ++requestId;
  worker.postMessage({ type: "delete_model", model, id });
}

export function checkCachedModels(): void {
  if (!worker) return;
  const id = ++requestId;
  worker.postMessage({ type: "check_cached", id });
}

export function swapLanguages(): void {
  const { sourceLang, targetLang, translation } = state;
  update({
    sourceLang: targetLang,
    targetLang: sourceLang,
    sourceText: translation,
  });
}
