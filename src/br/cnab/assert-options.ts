import { HINTS } from "./hints.js";
import { DATE_FIELDS, MONEY_FIELDS, REQUIRED_FIELDS, TEXT_FIELDS } from "./layout.js";
import type { CnabFormat, CnabLayout, CnabSegment } from "./layout.js";

const ENCODINGS: ReadonlySet<unknown> = new Set(["latin1", "utf-8"]);
const FORMATS: ReadonlySet<unknown> = new Set<CnabFormat>([240, 400]);
const KNOWN_FIELDS: ReadonlySet<string> = new Set([...TEXT_FIELDS, ...DATE_FIELDS, ...MONEY_FIELDS]);
const DATE_WIDTHS: ReadonlySet<number> = new Set([6, 8]);
const BANK_CODE = /^\d{3}$/;
const FIRST_POSITION = 1;
const POSITION_PARTS = 2;
const NOT_FOUND = -1;
const INCLUDED_END = 1;

type Problem = string | undefined;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTextList(value: unknown, pattern?: RegExp): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && (pattern?.test(item) ?? true));
}

function isWhole(value: unknown): value is number {
  return Number.isInteger(value);
}

function isPosition(value: unknown, format: number): value is readonly [number, number] {
  if (!Array.isArray(value) || value.length !== POSITION_PARTS) {
    return false;
  }

  const [start, end]: unknown[] = value;
  return isWhole(start) && isWhole(end) && FIRST_POSITION <= start && start <= end && end <= format;
}

function headerProblem(layout: Record<string, unknown>): Problem {
  if (typeof layout.name !== "string" || layout.name === "") {
    return HINTS.layoutName;
  }

  if (!FORMATS.has(layout.format)) {
    return HINTS.layoutFormat(layout.format);
  }

  if (!isTextList(layout.banks, BANK_CODE)) {
    return HINTS.layoutBanks;
  }

  return isTextList(layout.settled) ? undefined : HINTS.layoutSettled;
}

function isMatchEntry([position, text]: [string, unknown], format: number): boolean {
  const start = Number(position);
  return typeof text === "string" && text !== "" && isPosition([start, start + text.length - INCLUDED_END], format);
}

function fieldProblem([field, position]: [string, unknown], segment: number, format: number): Problem {
  if (!KNOWN_FIELDS.has(field)) {
    return HINTS.layoutField(segment, field);
  }

  if (!isPosition(position, format)) {
    return HINTS.layoutPosition(segment, field, format);
  }

  const [start, end] = position;
  const isDateWidth = DATE_WIDTHS.has(end - start + INCLUDED_END);
  return DATE_FIELDS.has(field) && !isDateWidth ? HINTS.layoutDate(segment, field) : undefined;
}

function segmentProblem(segment: unknown, index: number, format: number): Problem {
  if (!isObject(segment) || !isObject(segment.match) || !isObject(segment.fields)) {
    return HINTS.layoutSegments;
  }

  const match = Object.entries(segment.match);
  if (match.length === 0 || !match.every((entry) => isMatchEntry(entry, format))) {
    return HINTS.layoutMatch(index);
  }

  return Object.entries(segment.fields)
    .map((entry) => fieldProblem(entry, index, format))
    .find((problem) => problem !== undefined);
}

function segmentsProblem(segments: unknown, format: number): Problem {
  if (!Array.isArray(segments) || segments.length === 0) {
    return HINTS.layoutSegments;
  }

  const problem = segments.map((segment, index) => segmentProblem(segment, index, format)).find((found) => found !== undefined);
  if (problem !== undefined) {
    return problem;
  }

  const fields = new Set((segments as CnabSegment[]).flatMap((segment) => Object.keys(segment.fields)));
  const missing = REQUIRED_FIELDS.find((field) => !fields.has(field));
  return missing === undefined ? undefined : HINTS.layoutRequired(missing);
}

function layoutProblem(layout: unknown): Problem {
  if (!isObject(layout)) {
    return HINTS.layoutName;
  }

  return headerProblem(layout) ?? segmentsProblem(layout.segments, layout.format as number);
}

/** Throws a `TypeError` for an invalid `layouts` or `encoding`; user layouts are checked once, before reading. */
export function assertOptions(layouts: unknown, encoding: unknown): asserts layouts is readonly CnabLayout[] {
  if (!ENCODINGS.has(encoding)) {
    throw new TypeError(HINTS.invalidEncoding(encoding));
  }

  if (!Array.isArray(layouts)) {
    throw new TypeError(HINTS.invalidLayouts);
  }

  const problems = layouts.map(layoutProblem);
  const index = problems.findIndex((problem) => problem !== undefined);
  if (index !== NOT_FOUND) {
    throw new TypeError(HINTS.invalidLayout(index, problems[index] as string));
  }
}
