/**
 * The core: transactions, the `Reconciler` and its rules, `explain()`, money helpers, calendars, report outputs and errors.
 *
 * @module confere
 */
/**
 * Current version of the library, the same as in its `package.json`.
 */
export const VERSION: string = "1.0.0-next.0";

export { calendars, CustomCalendar, Weekday } from "./calendars/index.js";
export type {
  BrazilCalendarOptions,
  BusinessCalendar,
  CustomCalendarOptions,
  Holiday,
  MovableHoliday,
  RecurringHoliday,
  SettlementOptions,
} from "./calendars/index.js";
export type { TextEncoding } from "./encoding/index.js";
export { ConfereError, ErrorCode, errorDocsUrl } from "./errors/index.js";
export { getLocale, Locale, setLocale } from "./i18n/index.js";
export type { ConfereErrorDetails } from "./errors/index.js";
export {
  assertValidTxn,
  assertValidTxns,
  isValidDate,
} from "./validation/index.js";
export {
  AmountDateRule,
  FeeRule,
  PayoutRule,
  ReferenceRule,
  Rounding,
  Rule,
  RuleOutcome,
} from "./rules/index.js";
export type {
  AmountDateRuleOptions,
  FeeRuleOptions,
  NormalizeOption,
  PayoutFeeOptions,
  PayoutIdReader,
  PayoutIdReaders,
  PayoutRuleOptions,
  ReferenceNormalizer,
  ReferenceRuleOptions,
  RuleResult,
} from "./rules/index.js";
export {
  confere,
  defaultRules,
  Reconciler,
  ReconcilerEvent,
  ReconcilerStage,
} from "./reconciler/index.js";
export type {
  ConfereOptions,
  ReconcilerEvents,
  ReconcilerOptions,
  ReconcilerProgress,
  RunOptions,
} from "./reconciler/index.js";
export { explain, ExplanationStatus, Side } from "./explain/index.js";
export type {
  ExplainOptions,
  BreakExplanation,
  Explanation,
  MatchedExplanation,
} from "./explain/index.js";
export { fromRecords } from "./records/index.js";
export type {
  ColumnOf,
  FieldSource,
  FromRecordsOptions,
  RecordMapping,
} from "./records/index.js";
export { toCSV, toMarkdown, toTable } from "./output/index.js";
export type { CsvInclude, CsvOutputOptions, OutputOptions } from "./output/index.js";
export { DuplicateField } from "./dedupe/index.js";
export type { DuplicateOptions } from "./dedupe/index.js";
export { currencyDecimals, formatMoney, toMinor } from "./money/index.js";
export type { ToMinorOptions } from "./money/index.js";
export { BreakType } from "./model/index.js";
export type {
  AmountsByCurrency,
  Break,
  ExplainedDifference,
  Match,
  Rejection,
  Report,
  Summary,
  Txn,
  TxnRef,
} from "./model/index.js";
