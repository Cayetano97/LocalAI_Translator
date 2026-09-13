/**
 * Normalizes raw user input into a stable, model-friendly form.
 *
 * Applies NFC normalization, unifies newlines, strips control/format and
 * zero-width characters (keeping `\n` and `\t`), maps non-breaking spaces
 * to regular spaces, and collapses repeated spaces per line while preserving
 * leading indentation (tabs become spaces).
 *
 * @param input - Raw text from the input textarea or clipboard.
 * @returns The normalized text, or `""` for empty input.
 */
export function normalizeInputText(input: string): string {
  if (!input) return "";
  let text = input.normalize("NFC");
  text = text.replace(/\r\n?/g, "\n").replace(/[\u2028\u2029]/g, "\n");
  text = text.replace(/[\p{Cf}\p{Cc}]/gu, (c) => (c === "\n" || c === "\t" ? c : ""));
  text = text.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");
  text = text.replace(/[\u00A0\u202F]/g, " ");
  text = text
    .split("\n")
    .map((line) => {
      if (!line) return line;
      const m = line.match(/^[ \t]+/);
      const leading = m ? m[0].replace(/\t/g, " ") : "";
      const restStart = m ? m[0].length : 0;
      return leading + line.slice(restStart).replace(/\t/g, " ").replace(/ {2,}/g, " ");
    })
    .join("\n");
  return text;
}
