import { firstLine } from "./lines.js";
import { escapeRegExp } from "./pattern.js";

const CANDIDATES = [";", "\t", ",", "|"] as const;
const DEFAULT_DELIMITER = ",";

function occurrences(text: string, delimiter: string): number {
  return text.split(delimiter).length - 1;
}

/**
 * The candidate that appears most often in the first line, outside quoted
 * fields, which may hold line breaks of their own. A tie goes to `;`: `1;10,50` is a semicolon file with a decimal comma.
 */
export function detectDelimiter(text: string, quote: string): string {
  const q = escapeRegExp(quote);
  const line = firstLine(text.replace(new RegExp(`${q}[^${q}]*${q}`, "g"), ""));

  return CANDIDATES.reduce<{ delimiter: string; count: number }>(
    (best, delimiter) => {
      const count = occurrences(line, delimiter);
      return count > best.count ? { delimiter, count } : best;
    },
    { delimiter: DEFAULT_DELIMITER, count: 0 },
  ).delimiter;
}
