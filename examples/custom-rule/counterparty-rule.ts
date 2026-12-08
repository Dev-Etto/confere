import { BreakType, Rule, type Break, type Match, type Rejection, type RuleResult, type Txn, type TxnRef } from "confere";

const ACCENTS = /\p{Diacritic}/gu;
const PUNCTUATION = /[^\p{L}\p{N}\s]/gu;
const SPACES = /\s+/g;

interface Group<TLeft, TRight> {
  readonly name: string;
  readonly left: Txn<TLeft>[];
  readonly right: Txn<TRight>[];
}

interface Outcome<TLeft, TRight> {
  readonly matches: Match<TLeft, TRight>[];
  readonly breaks: Break<TLeft, TRight>[];
  readonly placed: Set<Txn<unknown>>;
}

/**
 * Turns "Energia Luz S.A." and "ENERGIA  LUZ SA" into the same name: no
 * accents, no punctuation, single spaces, upper case.
 */
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(ACCENTS, "").replace(PUNCTUATION, "").replace(SPACES, " ").trim().toUpperCase();
}

const refOf = (txn: Txn<unknown>): TxnRef => ({ source: txn.source, id: txn.id });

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

    const outcome: Outcome<TLeft, TRight> = { matches: [], breaks: [], placed: new Set() };
    for (const group of groups.values()) {
      this.#resolve(group, outcome);
    }

    const restLeft = left.filter((txn) => !outcome.placed.has(txn));
    const restRight = right.filter((txn) => !outcome.placed.has(txn));
    const rejections = [...this.#reject(restLeft, restRight), ...this.#reject(restRight, restLeft)];

    return { matches: outcome.matches, breaks: outcome.breaks, rejections, left: restLeft, right: restRight };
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

  #resolve<TLeft, TRight>(group: Group<TLeft, TRight>, outcome: Outcome<TLeft, TRight>): void {
    if (group.left.length === 0 || group.right.length === 0) {
      return;
    }

    [...group.left, ...group.right].forEach((txn) => outcome.placed.add(txn));

    if (group.left.length > 1 || group.right.length > 1) {
      outcome.breaks.push({
        type: BreakType.Ambiguous,
        left: group.left,
        right: group.right,
        reason: `${group.left.length} vs ${group.right.length} transaction(s) with counterparty "${group.name}" and the same amount`,
      });
      return;
    }

    outcome.matches.push({
      left: group.left,
      right: group.right,
      rule: this.name,
      reason: `same counterparty "${group.name}", amount and currency`,
    });
  }

  #reject(txns: readonly Txn<unknown>[], others: readonly Txn<unknown>[]): Rejection[] {
    const candidates = firstByCounterparty(others);

    return txns.flatMap((txn): Rejection[] => {
      const name = nameOf(txn);
      if (name === undefined) {
        return [];
      }

      const candidate = candidates.get(counterpartyKey(txn, name));
      if (candidate === undefined) {
        return [{ rule: this.name, txn: refOf(txn), reason: `no transaction with counterparty "${name}" on the other side` }];
      }

      const reason = `same counterparty "${name}", but the amounts differ: ${txn.amount} vs ${candidate.amount} ${txn.currency} (minor units)`;
      return [{ rule: this.name, txn: refOf(txn), candidate: refOf(candidate), reason }];
    });
  }
}
