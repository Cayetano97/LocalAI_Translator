/**
 * Bounded LRU cache for translation pipelines.
 *
 * The worker keeps at most {@link MAX_PIPELINES} loaded pipelines (the
 * forward pair plus its reverse). Reads refresh recency (touch-on-get) and
 * inserts evict the least-recently-used entry, so memory stays bounded no
 * matter how many pairs the user downloads.
 *
 * Keep this module free of worker/DOM imports so it stays unit-testable
 * under Vitest.
 */

/** Maximum loaded pipelines: the active pair plus its reverse. */
export const MAX_PIPELINES = 2;

/** Pipeline store. Insertion order tracks recency (newest last). */
export type PipelineCache = Map<string, unknown>;

/**
 * Creates an empty pipeline cache.
 */
export function createPipelineCache(): PipelineCache {
  return new Map();
}

/**
 * Returns the pipeline for `key`, refreshing its recency.
 *
 * @param cache - Cache to read from.
 * @param key - Pair key (e.g. `"es-en"`).
 * @returns The cached pipeline, or `undefined` on a miss.
 */
export function getPipeline(cache: PipelineCache, key: string): unknown | undefined {
  const value = cache.get(key);
  if (value === undefined) return undefined;
  cache.delete(key);
  cache.set(key, value);
  return value;
}

/**
 * Stores `value` under `key`, refreshing recency and evicting the
 * least-recently-used entries while the cache exceeds {@link MAX_PIPELINES}.
 *
 * @param cache - Cache to write to.
 * @param key - Pair key (e.g. `"es-en"`).
 * @param value - Loaded pipeline to store.
 */
export function setPipeline(cache: PipelineCache, key: string, value: unknown): void {
  cache.delete(key);
  cache.set(key, value);
  while (cache.size > MAX_PIPELINES) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }
}
