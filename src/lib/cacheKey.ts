import { normalizeCachedModel } from "./languages";

export { normalizeCachedModel };

const CACHED_MODEL_RE = /Xenova\/opus-mt-([a-z]{2})-([a-z]{2,3})/;

/**
 * Parses a Transformers.js cache URL into a canonical app language pair.
 *
 * Extracted from `translation-worker.ts` so the cache-key regex is defined
 * once and covered by unit tests. Behavior is unchanged.
 *
 * @param url - Full cache request URL.
 * @returns The canonical `"from-to"` pair (aliases resolved, e.g.
 * `"en-jap"` becomes `"en-ja"`), or `null` when the URL holds no model id.
 */
export function parseCachedModel(url: string): string | null {
  const match = url.match(CACHED_MODEL_RE);
  if (!match) return null;
  return normalizeCachedModel(`${match[1]}-${match[2]}`);
}
