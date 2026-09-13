/**
 * Sentence-aware chunking helpers for long-text translation.
 *
 * PR1 ships these as pure, tested helpers only. Wiring them into
 * `translation-worker.ts` (sequential chunk loop, per-chunk progress,
 * ordered concat) is PR2 work (task 3.2) and MUST NOT happen here.
 */

/** Soft per-chunk budget in characters. */
export const MAX_CHUNK_CHARS = 400;

/**
 * Hard cap on chunks per request. Longer input is truncated with a visible
 * notice instead of being silently cut by the model's `max_length`.
 */
export const MAX_CHUNKS = 20;

/** User-facing notice shown when input is truncated at {@link MAX_CHUNKS}. */
export const CHUNK_LIMIT_NOTICE = `Input exceeds the ${MAX_CHUNKS}-chunk limit; only the first ${MAX_CHUNKS} chunks will be translated.`;

/** Matches one sentence: text up to sentence-final punctuation (or EOL). */
const SENTENCE_RE = /[^.!?…。！？]+[.!?…。！？]+["'’”)\]]*|[^.!?…。！？]+$/g;

function hardSplit(sentence: string, maxChars: number): string[] {
  const words = sentence.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let current = "";
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        out.push(current);
        current = "";
      }
      for (let i = 0; i < word.length; i += maxChars) {
        out.push(word.slice(i, i + maxChars));
      }
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars) {
      out.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * Splits text into sentence-aware chunks of at most `maxChars` characters.
 *
 * Sentences are greedily packed in order; a single over-long sentence is
 * hard-split on word boundaries. Paragraph breaks start a fresh chunk.
 *
 * @param text - Normalized source text.
 * @param maxChars - Per-chunk character budget.
 * @returns Ordered chunks, each non-empty and within budget.
 */
export function splitSentences(text: string, maxChars: number = MAX_CHUNK_CHARS): string[] {
  const chunks: string[] = [];
  const paragraphs = text
    .split("\n")
    .map((p) => p.trim())
    .filter(Boolean);
  for (const paragraph of paragraphs) {
    const sentences = paragraph
      .match(SENTENCE_RE)
      ?.map((s) => s.trim())
      .filter(Boolean) ?? [paragraph];
    let current = "";
    const flush = (): void => {
      if (current) {
        chunks.push(current);
        current = "";
      }
    };
    for (const sentence of sentences) {
      if (sentence.length > maxChars) {
        flush();
        chunks.push(...hardSplit(sentence, maxChars));
        continue;
      }
      const next = current ? `${current} ${sentence}` : sentence;
      if (next.length > maxChars) {
        flush();
        current = sentence;
      } else {
        current = next;
      }
    }
    flush();
  }
  return chunks;
}

export interface ChunkSplitResult {
  /** Ordered chunks to translate (at most `maxChunks`). */
  chunks: string[];
  /** True when input beyond the cap was dropped. */
  truncated: boolean;
  /** Notice to surface in the UI when `truncated` is true, else `null`. */
  notice: string | null;
}

/**
 * Splits text like {@link splitSentences} and enforces {@link MAX_CHUNKS}.
 *
 * @param text - Normalized source text.
 * @param maxChars - Per-chunk character budget.
 * @param maxChunks - Maximum chunks to keep.
 */
export function splitTextWithCap(
  text: string,
  maxChars: number = MAX_CHUNK_CHARS,
  maxChunks: number = MAX_CHUNKS,
): ChunkSplitResult {
  const all = splitSentences(text, maxChars);
  if (all.length <= maxChunks) {
    return { chunks: all, truncated: false, notice: null };
  }
  return { chunks: all.slice(0, maxChunks), truncated: true, notice: CHUNK_LIMIT_NOTICE };
}
