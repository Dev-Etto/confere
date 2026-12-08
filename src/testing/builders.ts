import type { Txn } from "#model";
import { DEFAULT_AMOUNT, DEFAULT_CURRENCY, DEFAULT_DATE, LEDGER_SOURCE, STATEMENT_SOURCE } from "./defaults.js";

/** A transaction to build: its fields, or just its amount in minor units. */
export type TxnInput<TOriginal = unknown> = number | Partial<Txn<TOriginal>>;

/**
 * Transaction builders that share one id counter per source. Create a set
 * with {@link createBuilders}, or use the default set exported as `txn`,
 * `ledger`, `statement` and `resetIds`.
 */
export interface Builders {
  /**
   * Builds one transaction. Missing fields get the defaults; a missing `id`
   * is `<source>_<n>`, counting per source.
   *
   * @param overrides - Fields to set. `undefined` values are ignored.
   * @returns The transaction.
   */
  txn<TOriginal = unknown>(overrides?: Partial<Txn<TOriginal>>): Txn<TOriginal>;

  /**
   * Builds the internal side: transactions from the `"ledger"` source.
   *
   * @param items - One entry per transaction: its fields, or just its amount.
   * @param defaults - Fields shared by every transaction of the list.
   * @returns The transactions, in the order of `items`.
   */
  ledger<TOriginal = unknown>(
    items: readonly TxnInput<TOriginal>[],
    defaults?: Partial<Txn<TOriginal>>,
  ): Txn<TOriginal>[];

  /**
   * Builds the external side: transactions from the `"bank"` source.
   *
   * @param items - One entry per transaction: its fields, or just its amount.
   * @param defaults - Fields shared by every transaction of the list.
   * @returns The transactions, in the order of `items`.
   */
  statement<TOriginal = unknown>(
    items: readonly TxnInput<TOriginal>[],
    defaults?: Partial<Txn<TOriginal>>,
  ): Txn<TOriginal>[];

  /** Starts the id counters over, so the next `ledger` transaction is `ledger_1` again. */
  resetIds(): void;
}

/** Drops `undefined` fields, so `{ reference: undefined }` builds a transaction without a reference. */
function definedOf<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as Partial<T>;
}

function fieldsOf<TOriginal>(item: TxnInput<TOriginal>): Partial<Txn<TOriginal>> {
  return typeof item === "number" ? { amount: item } : item;
}

/**
 * Creates transaction builders with their own id counters, for tests that
 * must not depend on the order other tests ran in.
 *
 * @param base - Fields every built transaction starts from, e.g. `{ currency: "USD" }`.
 * @returns The builders.
 *
 * @example
 * ```ts
 * const { ledger, statement } = createBuilders({ date: "2026-12-01" });
 *
 * const report = confere(ledger([1000, 2500]), statement([1000]));
 * // ledger_1 matches bank_1; ledger_2 is a missing_external break
 * ```
 */
export function createBuilders(base: Partial<Txn<unknown>> = {}): Builders {
  const counters = new Map<string, number>();

  const nextId = (source: string): string => {
    const count = (counters.get(source) ?? 0) + 1;
    counters.set(source, count);
    return `${source}_${count}`;
  };

  const txn = <TOriginal>(overrides: Partial<Txn<TOriginal>> = {}): Txn<TOriginal> => {
    const { source = LEDGER_SOURCE, ...fields } = { ...definedOf(base), ...definedOf(overrides) } as Partial<
      Txn<TOriginal>
    >;
    const {
      id = nextId(source),
      amount = DEFAULT_AMOUNT,
      currency = DEFAULT_CURRENCY,
      date = DEFAULT_DATE,
      ...extra
    } = fields;

    return { id, source, amount, currency, date, ...extra };
  };

  const listOf =
    (source: string) =>
    <TOriginal>(items: readonly TxnInput<TOriginal>[], defaults: Partial<Txn<TOriginal>> = {}): Txn<TOriginal>[] =>
      items.map((item) => txn<TOriginal>({ source, ...definedOf(defaults), ...definedOf(fieldsOf(item)) }));

  return {
    txn,
    ledger: listOf(LEDGER_SOURCE),
    statement: listOf(STATEMENT_SOURCE),
    resetIds: () => counters.clear(),
  };
}

const builders = createBuilders();

/**
 * Builds one transaction with sensible defaults: source `"ledger"`, amount
 * `1000`, currency `"BRL"`, date `"2026-01-01"` and an id counted per source
 * (`ledger_1`, `ledger_2`, …). The result is not validated, so tests can
 * build invalid transactions too.
 *
 * @param overrides - Fields to set. `undefined` values are ignored.
 * @returns The transaction.
 *
 * @example
 * ```ts
 * txn({ amount: 2500 });
 * // { id: "ledger_1", source: "ledger", amount: 2500, currency: "BRL", date: "2026-01-01" }
 * txn({ source: "bank", reference: "E1" });
 * // { id: "bank_1", source: "bank", amount: 1000, currency: "BRL", date: "2026-01-01", reference: "E1" }
 * ```
 */
export const txn = builders.txn;

/**
 * Builds the internal side of a reconciliation: transactions from the
 * `"ledger"` source, with the same defaults as {@link txn}.
 *
 * @param items - One entry per transaction: its fields, or just its amount.
 * @param defaults - Fields shared by every transaction of the list.
 * @returns The transactions, in the order of `items`.
 *
 * @example
 * ```ts
 * ledger([1000, { amount: 2500, reference: "E2" }], { date: "2026-12-01" });
 * // ledger_1 (1000) and ledger_2 (2500, reference "E2"), both on 2026-12-01
 * ```
 */
export const ledger = builders.ledger;

/**
 * Builds the external side of a reconciliation: transactions from the
 * `"bank"` source, with the same defaults as {@link txn}.
 *
 * @param items - One entry per transaction: its fields, or just its amount.
 * @param defaults - Fields shared by every transaction of the list.
 * @returns The transactions, in the order of `items`.
 *
 * @example
 * ```ts
 * statement([{ id: "stmt_1", amount: 1000 }, 990]);
 * // stmt_1 (1000) and bank_1 (990)
 * ```
 */
export const statement = builders.statement;

/**
 * Starts the id counters of {@link txn}, {@link ledger} and {@link statement}
 * over. Call it in `beforeEach` when tests rely on the generated ids.
 *
 * @example
 * ```ts
 * beforeEach(resetIds);
 * ```
 */
export const resetIds = builders.resetIds;
