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
const TRANSACTION_LIST = /<BANKTRANLIST>[\s\S]*?<\/BANKTRANLIST>/i;
const DATE = /^(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})/;
const AMOUNT = /^(?<sign>[+-]?)(?=[.,]?\d)(?<integer>\d*)(?:[.,](?<fraction>\d+))?$/;
const AMOUNT_LOCALE = { locale: "en-US" } as const;
const LINE_BREAK = "\n";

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
    const leaves = leavesOf(aggregate.body.replace(TRANSACTION_LIST, ""));
    const currency = this.#required(leaves, aggregate, "CURDEF");
    const account = accountOf(leaves, aggregate.tag);
    const transactions = transactionsOf(aggregate.body, aggregate.offset).map((transaction) =>
      this.#transactionOf(transaction, currency, account.accountId),
    );
    const [ledger] = aggregatesOf(aggregate.body, "LEDGERBAL", aggregate.offset);

    return {
      currency,
      account,
      transactions,
      ...(ledger === undefined ? {} : { balance: this.#balanceOf(ledger, currency) }),
    };
  }

  #transactionOf(aggregate: Aggregate, statementCurrency: string, accountId: string | undefined): OfxTransaction {
    const leaves = leavesOf(aggregate.body);
    const [ownCurrency] = aggregatesOf(aggregate.body, "CURRENCY", aggregate.offset);
    const currency = ownCurrency === undefined ? statementCurrency : this.#required(leavesOf(ownCurrency.body), ownCurrency, "CURSYM");

    return {
      fitId: this.#required(leaves, aggregate, "FITID"),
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

  #balanceOf(aggregate: Aggregate, currency: string): OfxBalance {
    const leaves = leavesOf(aggregate.body);
    return {
      amount: this.#amountOf(leaves, aggregate, "BALAMT", currency),
      date: this.#dateOf(leaves, aggregate, "DTASOF"),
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
    const { year, month, day } = DATE.exec(value)?.groups ?? {};
    const date = `${year}-${month}-${day}`;
    if (!isValidDate(date)) {
      throw ofxError(HINTS.invalidDate(this.#lineOf(aggregate), field, value), HINTS.invalidDateHint);
    }

    return date;
  }

  #amountOf(leaves: Leaves, aggregate: Aggregate, field: string, currency: string): number {
    const value = this.#required(leaves, aggregate, field);
    const groups = AMOUNT.exec(value)?.groups;
    if (groups === undefined) {
      throw ofxError(HINTS.invalidAmount(this.#lineOf(aggregate), field, value), HINTS.invalidAmountHint);
    }

    const { sign, integer, fraction } = groups;
    const decimal = `${sign === "-" ? "-" : ""}${integer || "0"}${fraction === undefined ? "" : `.${fraction}`}`;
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

function accountOf(leaves: Leaves, statement: string): OfxAccount {
  const type = leaves.get("ACCTTYPE") ?? (statement === CREDIT_CARD_STATEMENT ? CREDIT_CARD : undefined);
  return {
    ...present("bankId", leaves.get("BANKID")),
    ...present("branchId", leaves.get("BRANCHID")),
    ...present("accountId", leaves.get("ACCTID")),
    ...present("type", type),
  };
}
