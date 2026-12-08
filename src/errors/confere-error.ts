import type { ErrorCode } from "./error-code.js";

const DOCS_URL = "https://github.com/Dev-Etto/confere/blob/main/docs/errors.md";

/**
 * Builds the link to the documentation section of an error code.
 *
 * @param code - The error code.
 * @returns The URL of the code's section in `docs/errors.md`.
 *
 * @example
 * ```ts
 * errorDocsUrl(ErrorCode.FloatAmount);
 * // "https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount"
 * ```
 */
export function errorDocsUrl(code: ErrorCode): string {
  return `${DOCS_URL}#${code.toLowerCase()}`;
}

/**
 * Details used to build a {@link ConfereError}.
 */
export interface ConfereErrorDetails {
  /** What happened, e.g. `amount 10.5 (txn "pay_123") is not an integer.` */
  readonly message: string;

  /** How to fix it, e.g. `confere works in minor units: R$ 10,50 must be 1050.` */
  readonly hint: string;

  /** The underlying error, when this one wraps another. */
  readonly cause?: unknown;
}

/**
 * Error thrown by confere.
 *
 * Every instance has a stable {@link ConfereError.code | code} and a message
 * that says what happened, how to fix it and where to read more:
 *
 * ```
 * ConfereError [CONFERE_FLOAT_AMOUNT]: amount 10.5 (txn "pay_123") is not an integer.
 * confere works in minor units: R$ 10,50 must be 1050.
 * Docs: https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount
 * ```
 *
 * @example
 * ```ts
 * try {
 *   reconciler.run(left, right);
 * } catch (error) {
 *   if (error instanceof ConfereError && error.code === ErrorCode.FloatAmount) {
 *     // handle it
 *   }
 * }
 * ```
 */
export class ConfereError extends Error {
  /** Stable error code. Match on it instead of on the message. */
  readonly code: ErrorCode;

  /** What happened, without the hint and the docs link. */
  readonly detail: string;

  /** How to fix the problem (also part of the message). */
  readonly hint: string;

  /** Link to the code's section in `docs/errors.md` (also part of the message). */
  readonly docsUrl: string;

  /**
   * Creates an error with a code, what happened and how to fix it.
   *
   * @param code - Stable error code.
   * @param details - What happened, how to fix it and an optional cause.
   */
  constructor(code: ErrorCode, details: ConfereErrorDetails) {
    const docsUrl = errorDocsUrl(code);
    const message = `${details.message}\n${details.hint}\nDocs: ${docsUrl}`;
    super(message, details.cause === undefined ? undefined : { cause: details.cause });

    this.code = code;
    this.detail = details.message;
    this.hint = details.hint;
    this.docsUrl = docsUrl;
    this.#captureStackWithCode();
  }

  /** Puts the code in the stack header while `name` stays `"ConfereError"`, like Node.js internal errors. */
  #captureStackWithCode(): void {
    this.name = `ConfereError [${this.code}]`;
    Error.captureStackTrace(this, ConfereError);
    const stack = this.stack;
    this.name = "ConfereError";
    this.stack = stack;
  }

  /**
   * Formats the error as `ConfereError [CODE]: message`.
   *
   * @returns The error as a string.
   */
  override toString(): string {
    return `${this.name} [${this.code}]: ${this.message}`;
  }
}
