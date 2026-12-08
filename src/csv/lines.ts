const LINE_BREAK = /\r\n|\r|\n/g;
const FIRST_LINE_BREAK = /\r|\n/;

/** How many line breaks a text has, counting `\r\n` once. */
export function countLineBreaks(text: string): number {
  return text.match(LINE_BREAK)?.length ?? 0;
}

/** The text up to its first line break. */
export function firstLine(text: string): string {
  const end = text.search(FIRST_LINE_BREAK);
  return end === -1 ? text : text.slice(0, end);
}

/** The text after its first `count` lines. */
export function skipLines(text: string, count: number): string {
  const breaks = new RegExp(LINE_BREAK);
  let start = 0;
  for (let skipped = 0; skipped < count; skipped += 1) {
    if (breaks.exec(text) === null) {
      return "";
    }
    start = breaks.lastIndex;
  }

  return text.slice(start);
}
