import { ConfereError, ErrorCode } from "#errors";
import { toMinor } from "#money";
import { isValidDate } from "#validation";
import { aggregatesOf, leavesOf, transactionsOf } from "./elements.js";
import type { Aggregate } from "./elements.js";
import { HINTS } from "./hints.js";
import type { OfxAccount, OfxBalance, OfxStatement, OfxTransaction } from "./statement.js";

const STATEMENTS = "STMTRS|CCSTMTRS";
const CREDIT_CARD_STATEMENT = "CCSTMTRS";
const CREDIT_CARD = "CREDITCARD";
const DATE = /^(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})/;
const AMOUNT = /^(?<sign>[+-]?)(?=[.,]?\d)(?<integer>\d*)(?:[.,](?<fraction>\d+))?$/;
/** Thousands written by some banks (`6000.000,00`, `1 025,58`): the separators differ, and the decimal one comes last. */
const AMOUNT_WITH_THOUSANDS = /^(?<sign>[+-]?)(?<integer>\d+(?<thousands>[., ])\d{3}(?:\k<thousands>\d{3})*)(?<decimal>[.,])(?<fraction>\d+)$/;
/** What Caixa writes as the amount of a balance line: `"            .  "`. */
const BLANK_AMOUNT = /^[.,]$/;
const AMOUNT_LOCALE = { locale: "en-US" } as const;
const LINE_BREAK = /\r\n|\r|\n/;
/** Codes some Brazilian banks write in `CURDEF` instead of the ISO 4217 one. */
const CURRENCY_ALIASES: Readonly<Record<string, string>> = { BRC: "BRL" };

type Leaves = ReadonlyMap<string, string>;

function ofxError(message: string, hint: string, cause?: unknown): ConfereError {
  return new ConfereError(ErrorCode.InvalidOfx, { message, hint, cause });
}

function present<Key extends string>(key: Key, value: string | undefined): Partial<Record<Key, string>> {
  return value === undefined ? {} : ({ [key]: value } as Record<Key, string>);
}

/** Reads the statements of an OFX file; every error names the line of the file. */
export class OfxDocument {
  readonly #text: string;

  /** Reads the decoded text of an OFX file. */
  constructor(text: string) {
    this.#text = text;
  }

  /** The bank and credit card statements, in the order of the file. */
  statements(): OfxStatement[] {
    const statements = aggregatesOf(this.#text, STATEMENTS, 0).map((aggregate) => this.#statementOf(aggregate));
    if (statements.length === 0) {
      throw ofxError(HINTS.noStatement, HINTS.noStatementHint);
    }

    return statements;
  }

  #statementOf(aggregate: Aggregate): OfxStatement {
    const leaves = leavesOf(withoutTransactions(aggregate.body));
    const currency = currencyOf(this.#required(leaves, aggregate, "CURDEF"));
    const account = accountOf(leaves, aggregate.tag);
    const transactions = transactionsOf(aggregate.body, aggregate.offset)
      .filter((transaction) => !isBalanceLine(leavesOf(transaction.body)))
      .map((transaction) => this.#transactionOf(transaction, currency, account.accountId));
    const [ledger] = aggregatesOf(aggregate.body, "LEDGERBAL", aggregate.offset);
    const balance = ledger === undefined ? undefined : balanceOf(leavesOf(ledger.body), currency);

    return { currency, account, transactions, ...(balance === undefined ? {} : { balance }) };
  }

  #transactionOf(aggregate: Aggregate, statementCurrency: string, accountId: string | undefined): OfxTransaction {
    const leaves = leavesOf(aggregate.body);
    const [ownCurrency] = aggregatesOf(aggregate.body, "CURRENCY", aggregate.offset);
    const currency =
      ownCurrency === undefined ? statementCurrency : currencyOf(this.#required(leavesOf(ownCurrency.body), ownCurrency, "CURSYM"));

    return {
      ...present("fitId", leaves.get("FITID")),
      type: this.#required(leaves, aggregate, "TRNTYPE"),
      date: this.#dateOf(leaves, aggregate, "DTPOSTED"),
      amount: this.#amountOf(leaves, aggregate, "TRNAMT", currency),
      currency,
      ...present("name", leaves.get("NAME")),
      ...present("memo", leaves.get("MEMO")),
      ...present("checkNumber", leaves.get("CHECKNUM")),
      ...present("referenceNumber", leaves.get("REFNUM")),
      ...present("accountId", accountId),
    };
  }

  #required(leaves: Leaves, aggregate: Aggregate, field: string): string {
    const value = leaves.get(field);
    if (value === undefined) {
      throw ofxError(HINTS.missingField(this.#lineOf(aggregate), aggregate.tag, field), HINTS.missingFieldHint);
    }

    return value;
  }

  #dateOf(leaves: Leaves, aggregate: Aggregate, field: string): string {
    const value = this.#required(leaves, aggregate, field);
    const date = dateOf(value);
    if (date === undefined) {
      throw ofxError(HINTS.invalidDate(this.#lineOf(aggregate), field, value), HINTS.invalidDateHint);
    }

    return date;
  }

  #amountOf(leaves: Leaves, aggregate: Aggregate, field: string, currency: string): number {
    const value = this.#required(leaves, aggregate, field);
    const decimal = decimalOf(value);
    if (decimal === undefined) {
      throw ofxError(HINTS.invalidAmount(this.#lineOf(aggregate), field, value), HINTS.invalidAmountHint);
    }

    try {
      return toMinor(decimal, currency, AMOUNT_LOCALE);
    } catch (error) {
      throw this.#atLine(error as ConfereError, aggregate);
    }
  }

  /** `toMinor` only throws `ConfereError`s. */
  #atLine(error: ConfereError, aggregate: Aggregate): ConfereError {
    const message = HINTS.atLine(this.#lineOf(aggregate), error.detail);
    return new ConfereError(error.code, { message, hint: error.hint, cause: error });
  }

  #lineOf(aggregate: Aggregate): number {
    return this.#text.slice(0, aggregate.offset).split(LINE_BREAK).length;
  }
}

/** The statement without its transaction list, whose leaves are the transactions'. */
function withoutTransactions(body: string): string {
  const [list] = aggregatesOf(body, "BANKTRANLIST", 0);
  return list === undefined ? body : body.slice(0, list.offset) + body.slice(list.offset + list.body.length);
}

function dateOf(value: string): string | undefined {
  const { year, month, day } = DATE.exec(value)?.groups ?? {};
  const date = `${year}-${month}-${day}`;
  return isValidDate(date) ? date : undefined;
}

/** The amount as a plain decimal with a point, e.g. `"-1234.56"`. */
function decimalOf(value: string): string | undefined {
  const parts = amountParts(value);
  if (parts === undefined) {
    return undefined;
  }

  const { sign, integer, fraction } = parts;
  return `${sign === "-" ? "-" : ""}${integer || "0"}${fraction === undefined ? "" : `.${fraction}`}`;
}

/**
 * The ledger balance, or nothing when the bank fills it badly: Bradesco, for
 * one, writes `DTASOF 00000000`. The balance is optional, so it never stops
 * the transactions from being read.
 */
function balanceOf(leaves: Leaves, currency: string): OfxBalance | undefined {
  const date = dateOf(leaves.get("DTASOF") ?? "");
  const decimal = decimalOf(leaves.get("BALAMT") ?? "");
  if (date === undefined || decimal === undefined) {
    return undefined;
  }

  try {
    return { amount: toMinor(decimal, currency, AMOUNT_LOCALE), date };
  } catch {
    return undefined;
  }
}

function amountParts(value: string): { sign: string; integer: string; fraction: string | undefined } | undefined {
  const plain = AMOUNT.exec(value)?.groups;
  if (plain !== undefined) {
    return { sign: plain.sign as string, integer: plain.integer as string, fraction: plain.fraction };
  }

  const grouped = AMOUNT_WITH_THOUSANDS.exec(value)?.groups;
  if (grouped === undefined || grouped.thousands === grouped.decimal) {
    return undefined;
  }

  const integer = (grouped.integer as string).replaceAll(grouped.thousands as string, "");
  return { sign: grouped.sign as string, integer, fraction: grouped.fraction };
}

/**
 * A line that only states a balance, such as "SALDO DIA" or "Saldo Anterior":
 * a separator for an amount (`TRNAMT .`), or a zero amount with no `FITID`.
 * No money moved, so it is not a transaction.
 */
function isBalanceLine(leaves: Leaves): boolean {
  const amount = leaves.get("TRNAMT");
  if (amount === undefined) {
    return false;
  }

  return BLANK_AMOUNT.test(amount) || (!leaves.has("FITID") && Number(amount.replace(",", ".")) === 0);
}

function currencyOf(code: string): string {
  return CURRENCY_ALIASES[code.toUpperCase()] ?? code;
}

function accountOf(leaves: Leaves, statement: string): OfxAccount {
  const type = leaves.get("ACCTTYPE") ?? (statement === CREDIT_CARD_STATEMENT ? CREDIT_CARD : undefined);
  return {
    ...present("bankId", leaves.get("BANKID")),
    ...present("branchId", leaves.get("BRANCHID")),
    ...present("accountId", leaves.get("ACCTID")),
    ...present("type", type),
  };
}
