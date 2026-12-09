/**
 * One transaction (`STMTTRN`) of an OFX statement, with the amount already in
 * minor units of the statement's currency.
 */
export interface OfxTransaction {
  /**
   * Id given by the bank (`FITID`), when given. It should be unique, but some
   * banks repeat it for different transactions or leave it out.
   */
  readonly fitId?: string;

  /** Transaction type (`TRNTYPE`), e.g. `"CREDIT"`, `"DEBIT"` or `"PAYMENT"`. */
  readonly type: string;

  /** Posting date (`DTPOSTED`) as `YYYY-MM-DD`, in the bank's own calendar day. */
  readonly date: string;

  /** Amount (`TRNAMT`) in minor units: credits are positive, debits negative. */
  readonly amount: number;

  /** ISO 4217 code: the statement's `CURDEF`, or the transaction's own `CURRENCY` when it has one. */
  readonly currency: string;

  /** Name of the other party (`NAME`, or `PAYEE` › `NAME`), when given. */
  readonly name?: string;

  /** Free text (`MEMO`), when given. */
  readonly memo?: string;

  /** Check number (`CHECKNUM`), when given. */
  readonly checkNumber?: string;

  /** Reference number (`REFNUM`), when given. */
  readonly referenceNumber?: string;

  /** Account number (`ACCTID`) of the statement the transaction belongs to, when given. */
  readonly accountId?: string;
}

/**
 * The account an OFX statement belongs to (`BANKACCTFROM` or `CCACCTFROM`).
 * Every field is optional because banks fill them in differently.
 */
export interface OfxAccount {
  /** Bank code (`BANKID`). */
  readonly bankId?: string;

  /** Branch (`BRANCHID`). */
  readonly branchId?: string;

  /** Account number (`ACCTID`). */
  readonly accountId?: string;

  /** Account type (`ACCTTYPE`), e.g. `"CHECKING"`; `"CREDITCARD"` for a card statement. */
  readonly type?: string;
}

/** Ledger balance (`LEDGERBAL`) at the end of an OFX statement. */
export interface OfxBalance {
  /** Balance in minor units. */
  readonly amount: number;

  /** Date of the balance (`DTASOF`) as `YYYY-MM-DD`. */
  readonly date: string;
}

/**
 * One statement of an OFX file: a bank account (`STMTRS`) or a credit card
 * (`CCSTMTRS`). A file may have several.
 */
export interface OfxStatement {
  /** Default currency of the statement (`CURDEF`). */
  readonly currency: string;

  /** The account the statement belongs to. */
  readonly account: OfxAccount;

  /** The transactions, in the order of the file. */
  readonly transactions: readonly OfxTransaction[];

  /** The ledger balance, when given. */
  readonly balance?: OfxBalance;
}
