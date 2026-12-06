export type TranslationStatus = "idle" | "loading" | "translating" | "ready" | "error";

import {
  createDownloadProgress,
  isKnownId,
  updateDownloadProgress,
  type DownloadProgressState,
} from "./lib/downloadProgress";

export interface AppState {
  sourceText: string;
  sourceLang: string;
  targetLang: string;
  translation: string;
  status: TranslationStatus;
  progress: number;
  error: string | null;
  cachedModels: string[];
  /** Dual-download progress for the forward/reverse model pair. */
  downloads: DownloadProgressState;
  /** Visible notice attached to the latest translation (e.g. chunk-limit). */
  notice: string | null;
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
  downloads: createDownloadProgress(null, null),
  notice: null,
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
 * Reports whether `id` belongs to a live request: the active translation or
 * either side of the dual model download.
 *
 * Stale worker messages (`status`/`progress`/`error`/`result`) whose id is
 * not known MUST be ignored by the UI.
 *
 * @param id - Worker message id.
 */
export function isKnown(id: number): boolean {
  return isKnownId(id, [activeTranslationId, state.downloads.pairId, state.downloads.reverseId]);
}

/**
 * Creates the translation Web Worker and wires its message protocol
 * (`status`/`progress`/`result`/`error`/`cached_models`) into app state.
 *
 * Inbound `status`/`progress`/`error`/`result` messages pass through
 * {@link isKnown}; stale ids are dropped. `cached_models` is id-independent
 * and always accepted. Download `progress` updates the matching side of the
 * dual `downloads` state instead of the single translation bar.
 *
 * Posts an initial `check_cached` so the UI can mark downloaded pairs.
 */
export function initWorker(): void {
  worker = new Worker(new URL("./lib/translation-worker.ts", import.meta.url), { type: "module" });

  worker.onmessage = (e: MessageEvent) => {
    if (!isMounted) return;
    const { type, id } = e.data;

    if (
      typeof id === "number" &&
      (type === "status" || type === "progress" || type === "error" || type === "result") &&
      !isKnown(id)
    ) {
      return;
    }

    switch (type) {
      case "status":
        if (e.data.status === "loading") {
          update({ status: "loading", progress: 0 });
        } else if (e.data.status === "translating") {
          update(
            typeof e.data.notice === "string" && e.data.notice
              ? { status: "translating", notice: e.data.notice }
              : { status: "translating" },
          );
        } else if (e.data.status === "ready") {
          let downloads = state.downloads;
          if (typeof id === "number") {
            const next = updateDownloadProgress(downloads, id, 100);
            if (next !== downloads) {
              downloads = next;
              update({ downloads });
            }
          }
          const pending = [downloads.pairId, downloads.reverseId].filter(
            (known): known is number =>
              typeof known === "number" && (downloads.percents[known] ?? 0) < 100,
          );
          if (pending.length === 0) {
            update({ status: "ready", error: null });
            worker!.postMessage({ type: "check_cached", id: requestId });
          }
        }
        break;
      case "progress": {
        const downloads = state.downloads;
        if (typeof id === "number" && (id === downloads.pairId || id === downloads.reverseId)) {
          const next = updateDownloadProgress(downloads, id, Math.round(e.data.progress));
          if (next !== downloads) update({ downloads: next });
        } else {
          update({ progress: Math.round(e.data.progress) });
        }
        break;
      }
      case "result":
        if (id === activeTranslationId) {
          update({ translation: e.data.translation, status: "ready", error: null });
        }
        break;
      case "error":
        update({ error: e.data.error, status: "error" });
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
  // Invalidate any in-flight request: its result must not overwrite the newer
  // text, nor repopulate the output after the input was cleared.
  activeTranslationId = null;
  if (!text.trim() || !worker) {
    update({ translation: "", status: "idle", notice: null });
    return;
  }
  debounceTimer = setTimeout(() => {
    const id = ++requestId;
    activeTranslationId = id;
    update({ notice: null });
    worker!.postMessage({ type: "translate", from, to, text, id });
  }, 400);
}

export function downloadModel(from: string, to: string): void {
  if (!worker) return;
  const id = ++requestId;
  const revId = ++requestId;
  update({
    status: "loading",
    progress: 0,
    error: null,
    downloads: createDownloadProgress(id, revId),
  });
  worker.postMessage({ type: "download_model", from, to, id });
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
