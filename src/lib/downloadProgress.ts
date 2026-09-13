/**
 * Pure dual-download progress helpers.
 *
 * Wired into `state.ts` (task 3.1): dual progress bars plus the `isKnown`
 * id-guard on the worker protocol. Keep this module free of worker/DOM
 * imports so it stays unit-testable under Vitest.
 */

/** Per-model download percentages keyed by worker request id. */
export interface DownloadProgressState {
  /** Request id of the forward download, or `null` when idle. */
  pairId: number | null;
  /** Request id of the reverse download, or `null` when idle. */
  reverseId: number | null;
  /** Latest percent per known request id. */
  percents: Record<number, number>;
}

/**
 * Creates an empty dual-download progress state.
 *
 * @param pairId - Request id of the forward download.
 * @param reverseId - Request id of the reverse download.
 */
export function createDownloadProgress(
  pairId: number | null,
  reverseId: number | null,
): DownloadProgressState {
  return { pairId, reverseId, percents: {} };
}

/**
 * Records `percent` for request `id`, ignoring unknown (stale) ids.
 *
 * Returns the same state reference when nothing changes so callers can
 * skip re-renders with a cheap identity check.
 *
 * @param state - Current dual-download state.
 * @param id - Worker request id the progress event belongs to.
 * @param percent - Download percent (0-100).
 */
export function updateDownloadProgress(
  state: DownloadProgressState,
  id: number,
  percent: number,
): DownloadProgressState {
  if (id !== state.pairId && id !== state.reverseId) return state;
  if (state.percents[id] === percent) return state;
  return { ...state, percents: { ...state.percents, [id]: percent } };
}

/**
 * Reports whether `id` is one of the known request ids.
 *
 * Stale worker messages (status/progress/error/result) whose id is not
 * known MUST be ignored by the UI.
 *
 * @param id - Worker message id.
 * @param knownIds - Currently live request ids (`null` entries skipped).
 */
export function isKnownId(id: number, knownIds: ReadonlyArray<number | null>): boolean {
  return knownIds.includes(id);
}
