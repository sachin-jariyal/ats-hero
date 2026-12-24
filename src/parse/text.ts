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

const KEEP_SHORT = new Set(["r", "c", "go", "js", "ts", "ui", "ux", "qa", "ai", "ml"]);

export function stemToken(token: string): string {
  const word = token.toLowerCase();
  if (word.length <= 3 || KEEP_SHORT.has(word)) return word;
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith("sses") || word.endsWith("shes") || word.endsWith("ches")) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us") && !word.endsWith("is")) {
    return word.slice(0, -1);
  }
  return word;
}

export function foldText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\+\+/g, " plusplus ")
    .replace(/#/g, " sharp ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function foldedTokens(input: string): string[] {
  const folded = foldText(input);
  return folded ? folded.split(" ").map(stemToken) : [];
}

function phraseVariants(phrase: string): string[][] {
  const tokens = foldedTokens(phrase);
  if (!tokens.length) return [];
  const variants = [tokens];
  const compact = tokens.join("");
  if (tokens.length > 1 && compact.length >= 4) variants.push([compact]);
  if (tokens.length === 1 && tokens[0].endsWith("js") && tokens[0].length > 4) {
    variants.push([tokens[0].slice(0, -2)]);
  }
  if (tokens.length === 1 && !tokens[0].endsWith("js") && tokens[0].length >= 3) {
    variants.push([`${tokens[0]}js`]);
  }
  return variants;
}

function countTokenSequence(haystack: string[], needle: string[]): number {
  if (!needle.length || needle.length > haystack.length) return 0;
  let count = 0;
  for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    let matched = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      count += 1;
      i += needle.length - 1;
    }
  }
  return count;
}

export function countPhrase(haystack: string, phrase: string): number {
  const hay = foldedTokens(haystack);
  let best = 0;
  for (const variant of phraseVariants(phrase)) {
    best = Math.max(best, countTokenSequence(hay, variant));
  }
  return best;
}

export function countSkill(haystack: string, name: string, aliases: string[]): number {
  const terms = [name, ...aliases];
  let best = 0;
  const seen = new Set<string>();
  for (const term of terms) {
    const key = foldText(term);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    best = Math.max(best, countPhrase(haystack, term));
  }
  // Also count compacted and spaced forms that aliases may not list.
  const compactName = foldText(name).replace(/\s+/g, "");
  if (compactName.length >= 4) best = Math.max(best, countPhrase(haystack, compactName));
  return best;
}

export function linesOf(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
