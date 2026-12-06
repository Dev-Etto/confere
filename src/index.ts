/**
 * Current version of the library.
 */
export const VERSION = "0.0.0";

export { ConfereError, ErrorCode, errorDocsUrl } from "./errors/index.js";
export type { ConfereErrorDetails } from "./errors/index.js";
export { assertValidTxn, assertValidTxns, isValidDate } from "./validation/index.js";
export { BreakType } from "./model/index.js";
export type {
  AmountsByCurrency,
  Break,
  ExplainedDifference,
  Match,
  Report,
  Summary,
  Txn,
} from "./model/index.js";
