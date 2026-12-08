/** Source of the transactions built by `ledger()`, and of `txn()` by default. */
export const LEDGER_SOURCE = "ledger";

/** Source of the transactions built by `statement()`. */
export const STATEMENT_SOURCE = "bank";

/** Amount of a built transaction when none is given: R$ 10,00 in minor units. */
export const DEFAULT_AMOUNT = 1000;

/** Currency of a built transaction when none is given. */
export const DEFAULT_CURRENCY = "BRL";

/** Date of a built transaction when none is given. */
export const DEFAULT_DATE = "2026-01-01";
