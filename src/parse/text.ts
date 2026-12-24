export function normalizeText(input: string): string {
  return input
    .replace(/\u00a0/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function wordCount(text: string): number {
  const words = text.trim().match(/[A-Za-z0-9][A-Za-z0-9+.#/-]*/g);
  return words ? words.length : 0;
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function countPhrase(haystack: string, phrase: string): number {
  const needle = phrase.trim();
  if (!needle) return 0;
  const escaped = escapeRegExp(needle).replace(/\\ /g, "[\\s-]+");
  const short = needle.replace(/[^a-z0-9]/gi, "").length <= 2;
  const pattern = short
    ? new RegExp(`(?:^|[^A-Za-z0-9])(${escaped})(?:$|[^A-Za-z0-9])`, "gi")
    : new RegExp(`(?:^|[^A-Za-z0-9+#])(${escaped})(?:$|[^A-Za-z0-9+#])`, "gi");
  const matches = haystack.match(pattern);
  return matches ? matches.length : 0;
}

export function countSkill(
  haystack: string,
  name: string,
  aliases: string[],
): number {
  const terms = [name, ...aliases];
  let total = 0;
  const seen = new Set<string>();
  for (const term of terms) {
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    total += countPhrase(haystack, term);
  }
  return total;
}

export function linesOf(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
