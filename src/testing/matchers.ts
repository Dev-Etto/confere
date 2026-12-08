import type { BreakType, Report } from "#model";
import { toTable } from "#output";
import { describeTxn, involves, isReport, kindOf, labelOf } from "./report-lookup.js";
import type { TxnLookup } from "./report-lookup.js";
import { TEXTS } from "./texts.js";

/** What a matcher returns to `expect`: whether it passed, and the message shown when the assertion fails. */
export interface ConfereMatcherResult {
  /** Whether the report satisfies the matcher (Jest inverts it for `.not`). */
  readonly pass: boolean;

  /** Explains the failure, for both the plain and the `.not` assertion. */
  readonly message: () => string;
}

/**
 * The confere matchers, for the type declarations of your test runner.
 * `R` is the runner's return type, e.g. `void` or a `Promise`.
 *
 * @example
 * ```ts
 * // jest.d.ts, with @types/jest
 * import type { ConfereMatchers } from "confere/testing";
 *
 * declare global {
 *   namespace jest {
 *     interface Matchers<R> extends ConfereMatchers<R> {}
 *   }
 * }
 * ```
 */
export interface ConfereMatchers<R = unknown> {
  /**
   * Passes when the report has no breaks; otherwise shows them as a table.
   *
   * @returns The test runner's assertion result.
   */
  toHaveNoBreaks(): R;

  /**
   * Passes when the report has a break of `type`, involving `txn` when given.
   *
   * @param type - The break type, e.g. `BreakType.MissingExternal`.
   * @param txn - The id of a transaction in the break, or `{ source, id }`.
   * @returns The test runner's assertion result.
   */
  toHaveBreak(type: BreakType, txn?: TxnLookup): R;

  /**
   * Passes when the transaction is in a match, with `counterpart` when given.
   *
   * @param txn - The id of the transaction, or `{ source, id }`.
   * @param counterpart - The id of a transaction in the same match, or `{ source, id }`.
   * @returns The test runner's assertion result.
   */
  toHaveMatched(txn: TxnLookup, counterpart?: TxnLookup): R;
}

function reportOf(matcher: string, received: unknown): Report<unknown, unknown> {
  if (!isReport(received)) {
    throw new TypeError(TEXTS.notAReport(matcher, kindOf(received)));
  }

  return received;
}

function toHaveNoBreaks(received: unknown): ConfereMatcherResult {
  const report = reportOf("toHaveNoBreaks", received);
  const count = report.breaks.length;
  const pass = count === 0;

  return {
    pass,
    message: () => (pass ? TEXTS.someBreaks(toTable(report)) : TEXTS.noBreaks(count, toTable(report))),
  };
}

function toHaveBreakOfType(report: Report<unknown, unknown>, type: BreakType): ConfereMatcherResult {
  const pass = report.breaks.some((brk) => brk.type === type);

  return {
    pass,
    message: () => (pass ? TEXTS.noBreakOfType(type, toTable(report)) : TEXTS.breakOfType(type, toTable(report))),
  };
}

function toHaveBreak(received: unknown, type: BreakType, txn?: TxnLookup): ConfereMatcherResult {
  const report = reportOf("toHaveBreak", received);
  if (txn === undefined) {
    return toHaveBreakOfType(report, type);
  }

  const pass = report.breaks.some((brk) => brk.type === type && involves(brk, txn));
  const message = pass ? TEXTS.noBreakOfTxn : TEXTS.breakOfTxn;

  return { pass, message: () => message(type, labelOf(txn), describeTxn(report, txn)) };
}

function toHaveMatched(received: unknown, txn: TxnLookup, counterpart?: TxnLookup): ConfereMatcherResult {
  const report = reportOf("toHaveMatched", received);
  const pass = report.matches.some(
    (match) => involves(match, txn) && (counterpart === undefined || involves(match, counterpart)),
  );
  const message = pass ? TEXTS.notMatched : TEXTS.matched;
  const other = counterpart === undefined ? undefined : labelOf(counterpart);

  return { pass, message: () => message(labelOf(txn), other, describeTxn(report, txn)) };
}

/**
 * Jest matchers for reports. They need nothing from Jest at runtime, so they
 * also work with Vitest and any runner with the same `expect.extend` API.
 * Every failure message shows what `explain()` says about the transaction, or
 * the breaks as a table. `.not` is supported.
 *
 * - `toHaveNoBreaks()`: every transaction matched.
 * - `toHaveBreak(type, txn?)`: a break of that type, involving `txn` when given.
 * - `toHaveMatched(txn, counterpart?)`: `txn` matched, with `counterpart` when given.
 *
 * A transaction is its id, or `{ source, id }` to tell apart the same id in
 * two sources. A value that is not a report throws a `TypeError`.
 *
 * @example
 * ```ts
 * import { BreakType, confere } from "confere";
 * import { confereMatchers, ledger, statement } from "confere/testing";
 *
 * expect.extend(confereMatchers);
 *
 * const report = confere(ledger([1000, 2500]), statement([1000]));
 *
 * expect(report).toHaveMatched("ledger_1", "bank_1");
 * expect(report).toHaveBreak(BreakType.MissingExternal, "ledger_2");
 * expect(report).not.toHaveNoBreaks();
 * ```
 */
export const confereMatchers = {
  /** Passes when the report has no breaks. */
  toHaveNoBreaks,
  /** Passes when the report has a break of the type, with the transaction when one is given. */
  toHaveBreak,
  /** Passes when the transaction matched, with the counterpart when one is given. */
  toHaveMatched,
} as const;
