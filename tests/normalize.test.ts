import { describe, expect, it } from "vitest";
import { normalizeInputText } from "../src/lib/normalize";

/** Code-point helper so fixtures stay ASCII-readable. */
const chr = (n: number): string => String.fromCharCode(n);

describe("normalizeInputText", () => {
  it("returns empty string for empty input", () => {
    expect(normalizeInputText("")).toBe("");
  });

  it("normalizes NFD sequences to NFC", () => {
    expect(normalizeInputText("e" + chr(0x301))).toBe(chr(0xe9));
  });

  it("unifies CRLF, CR, and Unicode line separators to LF", () => {
    expect(normalizeInputText("a\r\nb\rc" + chr(0x2028) + "d" + chr(0x2029) + "e")).toBe(
      "a\nb\nc\nd\ne",
    );
  });

  it("strips control characters, keeps LF, maps TAB to space", () => {
    expect(normalizeInputText("a" + chr(0) + "b" + chr(7) + "c\nd\te")).toBe("abc\nd e");
  });

  it("removes zero-width and invisible format characters", () => {
    const input = "a" + chr(0x200b) + "b" + chr(0x200d) + "c" + chr(0xfeff) + "d";
    expect(normalizeInputText(input)).toBe("abcd");
  });

  it("maps non-breaking spaces to regular spaces", () => {
    expect(normalizeInputText("a" + chr(0xa0) + "b" + chr(0x202f) + "c")).toBe("a b c");
  });

  it("collapses tabs and repeated spaces per line", () => {
    expect(normalizeInputText("a\t\tb   c")).toBe("a b c");
  });

  it("preserves leading indentation as spaces", () => {
    expect(normalizeInputText("  \thello")).toBe("   hello");
  });

  it("keeps multiline structure", () => {
    expect(normalizeInputText("  hello  \n\nworld\t!")).toBe("  hello \n\nworld !");
  });
});
