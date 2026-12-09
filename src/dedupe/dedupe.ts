import { BreakType } from "#model";
import type { Break, Txn } from "#model";
import { DuplicateField } from "./duplicate-field.js";
import type { DuplicateOptions } from "./duplicate-field.js";
import { REASONS } from "./reasons.js";

/** A later copy of a transaction already seen in the same source. */
export interface Duplicate<T> {
  readonly txn: Txn<T>;
  readonly original: Txn<T>;
  readonly reason: string;
}

/** The transactions that go on to matching, and the copies that became duplicates. */
export interface DedupeResult<T> {
  readonly unique: Txn<T>[];
  readonly duplicates: Duplicate<T>[];
}

interface Identity {
  readonly key: string;
  /** Built only for a duplicate, since most transactions have none. */
  readonly label: () => string;
}

const KNOWN_FIELDS: readonly DuplicateField[] = Object.values(DuplicateField);

function isDuplicateField(value: unknown): value is DuplicateField {
  return KNOWN_FIELDS.includes(value as DuplicateField);
}

/** Validated fields in a fixed order. Throws a `TypeError` if `fields` is not an array of {@link DuplicateField}. */
export function resolveDuplicateFields(
  options: DuplicateOptions,
): readonly DuplicateField[] {
  const { fields = [] } = options;
  const requested: unknown = fields;

  if (Array.isArray(requested) && requested.every(isDuplicateField)) {
    return KNOWN_FIELDS.filter((field) => requested.includes(field));
  }

  throw new TypeError(REASONS.invalidFields(KNOWN_FIELDS));
}

const FIELD_VALUES: Readonly<Record<DuplicateField, (txn: Txn<unknown>) => string | undefined>> = {
  amount: (txn) => `${txn.currency} ${txn.amount}`,
  date: (txn) => txn.date,
  counterparty: (txn) => txn.counterparty,
};

/**
 * Reference first, with the amount and the date: installments and refunds
 * share a reference without being copies. The field combination only for
 * transactions without one.
 */
function identify(
  txn: Txn<unknown>,
  fields: readonly DuplicateField[],
): Identity | undefined {
  if (txn.reference !== undefined && txn.reference !== "") {
    return {
      key: JSON.stringify([txn.source, txn.currency, txn.amount, txn.date, txn.reference]),
      label: () => REASONS.sameReference(txn.reference as string),
    };
  }

  const values = fields.map((field) => FIELD_VALUES[field](txn));
  if (fields.length === 0 || values.some((value) => value === undefined || value === "")) {
    return undefined;
  }

  return {
    key: JSON.stringify([txn.source, ...fields, ...values]),
    label: () => REASONS.sameFields(fields),
  };
}

/**
 * Finds duplicates within each source, in one pass.
 *
 * The first occurrence goes on to matching; every later copy becomes a
 * duplicate pointing to it. Keeping the original in matching means one copy
 * still reconciles, while each extra copy is reported once.
 *
 * Throws a `TypeError` if `fields` is not an array of {@link DuplicateField}.
 */
export function dedupe<T>(
  txns: readonly Txn<T>[],
  options: DuplicateOptions = {},
): DedupeResult<T> {
  const fields = resolveDuplicateFields(options);
  const originals = new Map<string, Txn<T>>();
  const result: DedupeResult<T> = { unique: [], duplicates: [] };

  for (const txn of txns) {
    const identity = identify(txn, fields);
    const original = identity && originals.get(identity.key);

    if (identity === undefined) {
      result.unique.push(txn);
      continue;
    }

    if (original === undefined) {
      originals.set(identity.key, txn);
      result.unique.push(txn);
      continue;
    }

    result.duplicates.push({
      txn,
      original,
      reason: REASONS.duplicateOf(identity.label(), original),
    });
  }

  return result;
}

/** Turns the duplicates of each side into `duplicate` breaks, one per extra copy. */
export function duplicateBreaks<TLeft, TRight>(
  left: readonly Duplicate<TLeft>[],
  right: readonly Duplicate<TRight>[],
): Break<TLeft, TRight>[] {
  const fromLeft = left.map(({ txn, reason }) => ({
    type: BreakType.Duplicate,
    left: [txn],
    right: [],
    reason,
  }));
  const fromRight = right.map(({ txn, reason }) => ({
    type: BreakType.Duplicate,
    left: [],
    right: [txn],
    reason,
  }));

  return [...fromLeft, ...fromRight];
}
