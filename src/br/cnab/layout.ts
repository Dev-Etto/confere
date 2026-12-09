/** Width of the lines of a CNAB file: 240 or 400 characters. */
export type CnabFormat = 240 | 400;

/**
 * Where a field is in a line: the first and last position, both included and
 * counted from 1, as in the banks' manuals. `[38, 57]` is the 20 characters
 * from position 38 to position 57.
 */
export type CnabPosition = readonly [start: number, end: number];

/** Fields read as text, trimmed. */
export type CnabTextField =
  | "occurrence"
  | "nossoNumero"
  | "seuNumero"
  | "companyReference"
  | "payerName"
  | "payerDocument"
  | "reasons";

/** Fields read as dates: `DDMMYYYY` (8 positions) or `DDMMYY` (6 positions, year 20YY). */
export type CnabDateField = "dueDate" | "occurrenceDate" | "creditDate";

/** Fields read as amounts in centavos: digits with two implied decimals, `000000000012345` is R$ 123,45. */
export type CnabMoneyField =
  | "faceAmount"
  | "paidAmount"
  | "netAmount"
  | "feeAmount"
  | "interestAmount"
  | "discountAmount"
  | "rebateAmount";

/** Every field a layout can read. The name decides how it is converted. */
export type CnabFieldName = CnabTextField | CnabDateField | CnabMoneyField;

/** The position of each field a segment has. A field the bank does not send is left out. */
export type CnabFields = Partial<Record<CnabFieldName, CnabPosition>>;

/**
 * One kind of detail line of a layout, e.g. the segment T of CNAB 240.
 *
 * @example
 * ```ts
 * const segmentU: CnabSegment = {
 *   match: { 8: "3", 14: "U" },
 *   fields: { paidAmount: [78, 92], creditDate: [146, 153] },
 * };
 * ```
 */
export interface CnabSegment {
  /** Text the line has at each position (counted from 1), e.g. `{ 8: "3", 14: "T" }`. */
  readonly match: Readonly<Record<number, string>>;

  /** Where each field of the segment is. */
  readonly fields: CnabFields;
}

/**
 * How to read the detail lines of one bank's return file. Positions are data,
 * so adding a bank is writing one object, with no code.
 *
 * The first segment starts a new record; the next ones (e.g. the segment U
 * after the segment T of CNAB 240) add their fields to it. Lines that match no
 * segment (headers, trailers, other segments) are skipped. The segments
 * together must have `occurrence` and `nossoNumero`.
 *
 * @example
 * ```ts
 * const sicredi: CnabLayout = { ...cnabLayouts.febraban240, name: "sicredi-240", banks: ["748"] };
 * ```
 */
export interface CnabLayout {
  /** Name of the layout, kept in each record, e.g. `"itau-400"`. */
  readonly name: string;

  /** Width of the lines. */
  readonly format: CnabFormat;

  /** Codes of the banks that use it, three digits each, as in the header (e.g. `"341"`). */
  readonly banks: readonly string[];

  /** The detail segments, the one that starts a record first. */
  readonly segments: readonly [CnabSegment, ...CnabSegment[]];

  /** Occurrence codes that mean the boleto was paid ("liquidado"), e.g. `["06", "17"]`. */
  readonly settled: readonly string[];
}

export const TEXT_FIELDS: ReadonlySet<string> = new Set<CnabTextField>([
  "occurrence",
  "nossoNumero",
  "seuNumero",
  "companyReference",
  "payerName",
  "payerDocument",
  "reasons",
]);

export const DATE_FIELDS: ReadonlySet<string> = new Set<CnabDateField>(["dueDate", "occurrenceDate", "creditDate"]);

export const MONEY_FIELDS: ReadonlySet<string> = new Set<CnabMoneyField>([
  "faceAmount",
  "paidAmount",
  "netAmount",
  "feeAmount",
  "interestAmount",
  "discountAmount",
  "rebateAmount",
]);

export const REQUIRED_FIELDS: readonly CnabTextField[] = ["occurrence", "nossoNumero"];
