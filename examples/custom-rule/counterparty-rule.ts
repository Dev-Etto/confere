import { BreakType, Rule, RuleOutcome, type RuleResult, type Txn } from "confere";

const ACCENTS = /\p{Diacritic}/gu;
const PUNCTUATION = /[^\p{L}\p{N}\s]/gu;
const SPACES = /\s+/g;

interface Group<TLeft, TRight> {
  readonly name: string;
  readonly left: Txn<TLeft>[];
  readonly right: Txn<TRight>[];
}

/**
 * Turns "Energia Luz S.A." and "ENERGIA  LUZ SA" into the same name: no
 * accents, no punctuation, single spaces, upper case.
 */
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(ACCENTS, "").replace(PUNCTUATION, "").replace(SPACES, " ").trim().toUpperCase();
}

const counterpartyKey = (txn: Txn<unknown>, name: string): string => `${txn.currency}:${name}`;

function nameOf(txn: Txn<unknown>): string | undefined {
  if (txn.counterparty === undefined) {
    return undefined;
  }

  return normalizeName(txn.counterparty);
}

function firstByCounterparty(txns: readonly Txn<unknown>[]): Map<string, Txn<unknown>> {
  const index = new Map<string, Txn<unknown>>();
  for (const txn of [...txns].reverse()) {
    const name = nameOf(txn);
    if (name !== undefined) {
      index.set(counterpartyKey(txn, name), txn);
    }
  }

  return index;
}

/**
 * Matches transactions with the same counterparty, amount and currency, for
 * statements that carry no shared id: rent, utility bills, suppliers.
 *
 * - one transaction on each side → match;
 * - more than one on either side → `ambiguous` break (it never guesses);
 * - on one side only → passed on to the next rule, with a rejection naming the
 *   closest candidate: same counterparty, another amount.
 *
 * Transactions without a counterparty are passed on untouched. Dates are not
 * compared, so run it on one period at a time (e.g. one month).
 */
export class CounterpartyRule extends Rule {
  readonly name = "counterparty";

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const groups = new Map<string, Group<TLeft, TRight>>();
    for (const txn of left) {
      this.#groupOf(groups, txn)?.left.push(txn);
    }
    for (const txn of right) {
      this.#groupOf(groups, txn)?.right.push(txn);
    }

    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    for (const group of groups.values()) {
      this.#resolve(group, outcome);
    }

    this.#reject(left, right, outcome);
    this.#reject(right, left, outcome);
    return outcome.result(left, right);
  }

  #groupOf<TLeft, TRight>(groups: Map<string, Group<TLeft, TRight>>, txn: Txn<unknown>): Group<TLeft, TRight> | undefined {
    const name = nameOf(txn);
    if (name === undefined) {
      return undefined;
    }

    const key = `${counterpartyKey(txn, name)}:${txn.amount}`;
    const group = groups.get(key) ?? { name, left: [], right: [] };
    groups.set(key, group);
    return group;
  }

  #resolve<TLeft, TRight>(group: Group<TLeft, TRight>, outcome: RuleOutcome<TLeft, TRight>): void {
    if (group.left.length === 0 || group.right.length === 0) {
      return;
    }

    if (group.left.length > 1 || group.right.length > 1) {
      const reason = `${group.left.length} vs ${group.right.length} transaction(s) with counterparty "${group.name}" and the same amount`;
      outcome.diverge(BreakType.Ambiguous, group.left, group.right, reason);
      return;
    }

    outcome.match(group.left, group.right, `same counterparty "${group.name}", amount and currency`);
  }

  /** Records why each transaction this rule did not place was passed on, naming the closest candidate. */
  #reject(txns: readonly Txn<unknown>[], others: readonly Txn<unknown>[], outcome: RuleOutcome<unknown, unknown>): void {
    const candidates = firstByCounterparty(others);
    const unplaced = txns.filter((txn) => !outcome.isPlaced(txn));

    for (const txn of unplaced) {
      const name = nameOf(txn);
      if (name === undefined) {
        continue;
      }

      const candidate = candidates.get(counterpartyKey(txn, name));
      if (candidate === undefined) {
        outcome.reject(txn, `no transaction with counterparty "${name}" on the other side`);
        continue;
      }

      outcome.reject(txn, `same counterparty "${name}", but the amounts differ: ${txn.amount} vs ${candidate.amount} ${txn.currency} (minor units)`, candidate);
    }
  }
}
