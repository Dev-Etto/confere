import { assertOptions } from "./assert-options.js";
import { cnabError, matches, readSegment, sliceAt } from "./fields.js";
import type { CnabValue } from "./fields.js";
import { HINTS } from "./hints.js";
import type { CnabFormat, CnabLayout, CnabPosition, CnabSegment } from "./layout.js";
import { BUILT_IN_LAYOUTS } from "./layouts.js";
import { linesOf } from "./lines.js";
import type { CnabLine } from "./lines.js";
import type { CnabOptions } from "./options.js";
import type { CnabRecord } from "./record.js";

interface FormatSpec {
  readonly bank: CnabPosition;
  readonly header: Readonly<Record<number, string>>;
}

interface Draft {
  readonly line: number;
  readonly values: Record<string, CnabValue>;
  /** Index of the last segment read into the draft: a record takes each segment once, in order. */
  lastSegment: number;
}

/** Where the bank code is, and what the header of a return file ("retorno") has, in each format. */
const FORMATS: ReadonlyMap<number, FormatSpec> = new Map<CnabFormat, FormatSpec>([
  [240, { bank: [1, 3], header: { 8: "0", 143: "2" } }],
  [400, { bank: [77, 79], header: { 1: "0", 2: "2" } }],
]);

const NOT_FOUND = -1;
const LAST = -1;
const FIRST_SEGMENT = 0;
const NO_TEXT = "";

function formatOf(header: CnabLine): CnabFormat {
  const width = header.text.length;
  if (!FORMATS.has(width)) {
    throw cnabError(HINTS.lineWidth(header.number, width), HINTS.lineWidthHint);
  }

  return width as CnabFormat;
}

function assertWidths(lines: readonly CnabLine[], format: CnabFormat): void {
  const other = lines.find((line) => line.text.length !== format);
  if (other !== undefined) {
    throw cnabError(HINTS.otherWidth(other.number, other.text.length, format), HINTS.otherWidthHint);
  }
}

function bankOf(header: CnabLine, format: CnabFormat): string {
  const spec = FORMATS.get(format) as FormatSpec;
  if (!matches(spec.header, header.text)) {
    throw cnabError(HINTS.notReturnHeader(format), HINTS.notReturnHeaderHint);
  }

  return sliceAt(header.text, spec.bank);
}

function layoutOf(format: CnabFormat, bank: string, layouts: readonly CnabLayout[]): CnabLayout {
  const candidates = [...layouts, ...BUILT_IN_LAYOUTS].filter((layout) => layout.format === format);
  const layout = candidates.find((candidate) => candidate.banks.includes(bank));
  if (layout === undefined) {
    const names = candidates.map((candidate) => candidate.name);
    throw cnabError(HINTS.unknownBank(bank, format, names), HINTS.unknownBankHint);
  }

  return layout;
}

function addSegment(drafts: Draft[], layout: CnabLayout, line: CnabLine): void {
  const index = layout.segments.findIndex((segment) => matches(segment.match, line.text));
  if (index === NOT_FOUND) {
    return;
  }

  const values = readSegment(layout.segments[index] as CnabSegment, line);
  if (index === FIRST_SEGMENT) {
    drafts.push({ line: line.number, values, lastSegment: index });
    return;
  }

  const current = drafts.at(LAST);
  if (current === undefined || current.lastSegment >= index) {
    throw cnabError(HINTS.orphanSegment(line.number, layout.name), HINTS.orphanSegmentHint);
  }

  Object.assign(current.values, values);
  current.lastSegment = index;
}

function readRecords(lines: readonly CnabLine[], layout: CnabLayout, bank: string): CnabRecord[] {
  const drafts: Draft[] = [];
  for (const line of lines) {
    addSegment(drafts, layout, line);
  }

  const settled: ReadonlySet<string> = new Set(layout.settled);
  return drafts.map(({ line, values }) => {
    const occurrence = (values.occurrence as string | undefined) ?? NO_TEXT;
    return {
      ...values,
      line,
      bank,
      format: layout.format,
      layout: layout.name,
      occurrence,
      settled: settled.has(occurrence),
      nossoNumero: (values.nossoNumero as string | undefined) ?? NO_TEXT,
    };
  });
}

/**
 * Reads the boletos of a CNAB 240 or CNAB 400 return file ("arquivo de
 * retorno" of "cobrança"), with no dependencies. The width of the lines tells
 * the format, and the bank code in the header picks the layout: the ones given
 * in `layouts` first, then {@link cnabLayouts}.
 *
 * Amounts come in centavos and dates as `YYYY-MM-DD`. Every boleto is
 * returned, paid or not: `settled` says whether its occurrence is a payment.
 * Line endings may be CRLF or LF, and blank lines are skipped.
 *
 * @param input - The file as text, or as bytes (`Uint8Array` or `Buffer`) in the given `encoding`.
 * @param options - More layouts and the encoding. See {@link CnabOptions}.
 * @returns One record per boleto, in the order of the file.
 * @throws TypeError if a layout or the encoding is invalid.
 * @throws `ConfereError` `CONFERE_INVALID_CNAB` if the file is empty, a line has the wrong width, the header is not a return file's, no layout reads the bank, or a date or amount is invalid.
 *
 * @example
 * ```ts
 * import { readFileSync } from "node:fs";
 * import { parseCnab } from "confere/br";
 *
 * const records = parseCnab(readFileSync("retorno.ret"));
 * records[0];
 * // { line: 3, bank: "341", format: 400, layout: "itau-400", occurrence: "06", settled: true,
 * //   nossoNumero: "12345678", paidAmount: 15000, creditDate: "2026-12-02", ... }
 * ```
 */
export function parseCnab(input: string | Uint8Array, options: CnabOptions = {}): CnabRecord[] {
  const { layouts = [], encoding = "latin1" } = options;
  assertOptions(layouts, encoding);

  const lines = linesOf(input, encoding);
  const [header, ...details] = lines;
  if (header === undefined) {
    throw cnabError(HINTS.empty, HINTS.emptyHint);
  }

  const format = formatOf(header);
  assertWidths(lines, format);
  const bank = bankOf(header, format);
  return readRecords(details, layoutOf(format, bank, layouts), bank);
}
