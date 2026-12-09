import type { BreakType, Txn } from "confere";

/**
 * A month of an online store in Brazil, generated with its answer key: every
 * transaction the store recorded (the ledger), every line of its bank
 * statement, and what a correct reconciliation must conclude about each one.
 *
 * The store sells with Pix (paid on the spot), boleto (credited the next
 * business day, minus a R$ 2,50 tariff) and card (the PSP deposits each day's
 * sales two business days later, in one credit, minus 3.99% of each sale).
 * On top of the routine, the month has the problems reconciliation exists to
 * find: a Pix that never arrived, a credit nobody recorded, a short payment, a
 * duplicated order, two identical Pix the bank printed without ids, a refund,
 * a card payout the PSP skipped and one it short-paid, a boleto never
 * credited, and sales still within their settlement term at the end of the
 * month.
 *
 * The expected results are computed here with plain arithmetic and an
 * independent business-day calendar, never with confere itself.
 */

/** How a sale was paid; also how the store splits its bank statement. */
export type Method = "pix" | "boleto" | "card";

/** What the store keeps of each order. */
export interface Order {
  readonly method: Method;
}

/** One line of the bank statement, with the description the bank prints. */
export interface StatementLine {
  readonly description: string;
}

/** A group of transactions a correct reconciliation pairs. */
export interface ExpectedMatch {
  readonly left: readonly string[];
  readonly right: readonly string[];
}

/** A divergence a correct reconciliation reports. */
export interface ExpectedBreak extends ExpectedMatch {
  readonly type: BreakType;
}

/** The answer key of one payment method. */
export interface Expected {
  readonly matches: ExpectedMatch[];
  readonly breaks: ExpectedBreak[];
}

/** The generated month. */
export interface StoreMonth {
  readonly ledger: Txn<Order>[];
  readonly statement: Txn<StatementLine>[];
  readonly expected: Readonly<Record<Method, Expected>>;
  /** The last day the statement covers. */
  readonly asOf: string;
}

const YEAR = 2026;
const MONTH = 12;
const DAYS_IN_MONTH = 31;
const AS_OF = "2026-12-31";
const HOLIDAYS: ReadonlySet<string> = new Set(["2026-12-25", "2027-01-01"]);
const SATURDAY = 6;
const SUNDAY = 0;

const BOLETO_TARIFF = 250;
const CARD_FEE_BASIS_POINTS = 399;
const BASIS_POINTS = 10_000;
const HALF = 5_000;
const CARD_SETTLEMENT_DAYS = 2;
const BOLETO_SETTLEMENT_DAYS = 1;

const MIN_AMOUNT = 1_000;
const AMOUNT_STEP = 997;
const SHORT_PAYMENT = 1_000;
const CARD_SHORT_PAYMENT = 5_00;

const PIX_SHARE = 0.6;
const BOLETO_SHARE = 0.1;
const PIX_WITHOUT_ID_SHARE = 0.1;

const DESCRIPTION: Readonly<Record<Method, string>> = {
  pix: "PIX RECEBIDO",
  boleto: "LIQUIDACAO COBRANCA",
  card: "REPASSE ADQUIRENTE",
};

/** Mulberry32: a small seeded generator, so the month is the same on every run. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pad = (value: number, length: number) => String(value).padStart(length, "0");
const dateOf = (day: number) => `${YEAR}-${pad(MONTH, 2)}-${pad(day, 2)}`;

function nextDay(date: string): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, "YYYY-MM-DD".length);
}

function isBusinessDay(date: string): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday !== SATURDAY && weekday !== SUNDAY && !HOLIDAYS.has(date);
}

/** D+N on the banks' calendar of this month: weekends, Christmas and New Year's Day. */
export function addBusinessDays(date: string, days: number): string {
  let current = date;
  for (let added = 0; added < days; added += isBusinessDay(current) ? 1 : 0) {
    current = nextDay(current);
  }

  return current;
}

/** 3.99% of a sale, rounded half up to the centavo. */
export function cardFeeOf(amount: number): number {
  return Math.floor((amount * CARD_FEE_BASIS_POINTS + HALF) / BASIS_POINTS);
}

const sorted = (ids: readonly string[]) => [...ids].sort();

/** Builds the month step by step, keeping the answer key next to the data. */
class MonthBuilder {
  readonly ledger: Txn<Order>[] = [];
  readonly statement: Txn<StatementLine>[] = [];
  readonly expected: Record<Method, Expected> = {
    pix: { matches: [], breaks: [] },
    boleto: { matches: [], breaks: [] },
    card: { matches: [], breaks: [] },
  };
  readonly #random: () => number;
  #orders = 0;
  #lines = 0;
  #index = 0;

  constructor(seed: number) {
    this.#random = randomFrom(seed);
  }

  /** A fresh number for Pix ids and boleto numbers. */
  nextIndex(): number {
    this.#index += 1;
    return this.#index;
  }

  random(): number {
    return this.#random();
  }

  /** Amounts never repeat by accident: each order gets its own range. */
  amount(): number {
    return MIN_AMOUNT + this.#orders * AMOUNT_STEP + Math.floor(this.#random() * AMOUNT_STEP);
  }

  order(method: Method, amount: number, date: string, reference?: string): Txn<Order> {
    this.#orders += 1;
    const txn: Txn<Order> = {
      id: `order_${pad(this.#orders, 6)}`,
      source: "ledger",
      amount,
      currency: "BRL",
      date,
      ...(reference === undefined ? {} : { reference }),
      original: { method },
    };
    this.ledger.push(txn);
    return txn;
  }

  line(method: Method, amount: number, date: string, reference?: string): Txn<StatementLine> {
    this.#lines += 1;
    const txn: Txn<StatementLine> = {
      id: `line_${pad(this.#lines, 6)}`,
      source: "bank",
      amount,
      currency: "BRL",
      date,
      ...(reference === undefined ? {} : { reference }),
      counterparty: DESCRIPTION[method],
      original: { description: DESCRIPTION[method] },
    };
    this.statement.push(txn);
    return txn;
  }

  match(method: Method, left: readonly Txn[], right: readonly Txn[]): void {
    this.expected[method].matches.push({ left: sorted(left.map((t) => t.id)), right: sorted(right.map((t) => t.id)) });
  }

  diverge(method: Method, type: BreakType, left: readonly Txn[], right: readonly Txn[]): void {
    this.expected[method].breaks.push({
      type,
      left: sorted(left.map((t) => t.id)),
      right: sorted(right.map((t) => t.id)),
    });
  }
}

const txidOf = (index: number) => `E18236120${YEAR}${pad(MONTH, 2)}${pad(index, 8)}`;
const nossoNumeroOf = (index: number) => pad(index, 11);

/** The bank prints Pix ids in lower case and boleto numbers with a check digit separator. */
const printedTxid = (txid: string) => txid.toLowerCase();
const printedNossoNumero = (nossoNumero: string) => `${nossoNumero.slice(0, -1)}-${nossoNumero.slice(-1)}`;

function routinePix(month: MonthBuilder, date: string, index: number): void {
  const txid = txidOf(index);
  const order = month.order("pix", month.amount(), date, txid);
  const withoutId = month.random() < PIX_WITHOUT_ID_SHARE;
  const line = month.line("pix", order.amount, date, withoutId ? undefined : printedTxid(txid));
  month.match("pix", [order], [line]);
}

function routineBoleto(month: MonthBuilder, date: string, index: number): void {
  const nossoNumero = nossoNumeroOf(index);
  const order = month.order("boleto", month.amount(), date, nossoNumero);
  const credit = addBusinessDays(date, BOLETO_SETTLEMENT_DAYS);
  if (credit > AS_OF) {
    month.diverge("boleto", "pending_settlement", [order], []);
    return;
  }

  const line = month.line("boleto", order.amount - BOLETO_TARIFF, credit, printedNossoNumero(nossoNumero));
  month.match("boleto", [order], [line]);
}

/** The PSP pays all the card sales expected on the same date in one credit. */
function cardPayout(month: MonthBuilder, payoutDate: string, sales: readonly Txn<Order>[]): void {
  const net = sales.reduce((total, sale) => total + sale.amount - cardFeeOf(sale.amount), 0);

  if (payoutDate > AS_OF) {
    sales.forEach((sale) => month.diverge("card", "pending_settlement", [sale], []));
    return;
  }

  if (payoutDate === SKIPPED_PAYOUT) {
    sales.forEach((sale) => month.diverge("card", "missing_external", [sale], []));
    return;
  }

  if (payoutDate === SHORT_PAID_PAYOUT) {
    const credit = month.line("card", net - CARD_SHORT_PAYMENT, payoutDate);
    sales.forEach((sale) => month.diverge("card", "missing_external", [sale], []));
    month.diverge("card", "missing_internal", [], [credit]);
    return;
  }

  month.match("card", sales, [month.line("card", net, payoutDate)]);
}

/** The payout of Wednesday the 9th never arrives, and the one of Wednesday the 16th is short. */
const SKIPPED_PAYOUT = "2026-12-11";
const SHORT_PAID_PAYOUT = "2026-12-18";

/** The problems of the month, one of each, on top of the routine. */
function anomalies(month: MonthBuilder): void {
  const nextIndex = () => month.nextIndex();

  const neverArrived = month.order("pix", month.amount(), dateOf(3), txidOf(nextIndex()));
  month.diverge("pix", "missing_external", [neverArrived], []);

  const unknownCredit = month.line("pix", month.amount(), dateOf(4), printedTxid(txidOf(nextIndex())));
  month.diverge("pix", "missing_internal", [], [unknownCredit]);

  const shortTxid = txidOf(nextIndex());
  const shortOrder = month.order("pix", month.amount(), dateOf(8), shortTxid);
  const shortLine = month.line("pix", shortOrder.amount - SHORT_PAYMENT, dateOf(8), printedTxid(shortTxid));
  month.diverge("pix", "amount_mismatch", [shortOrder], [shortLine]);

  const duplicatedTxid = txidOf(nextIndex());
  const original = month.order("pix", month.amount(), dateOf(10), duplicatedTxid);
  const copy = month.order("pix", original.amount, dateOf(10), duplicatedTxid);
  const duplicatedLine = month.line("pix", original.amount, dateOf(10), printedTxid(duplicatedTxid));
  month.match("pix", [original], [duplicatedLine]);
  month.diverge("pix", "duplicate", [copy], []);

  const twinAmount = month.amount();
  const twins = [1, 2].map(() => month.order("pix", twinAmount, dateOf(14), txidOf(nextIndex())));
  const twinLines = twins.map(() => month.line("pix", twinAmount, dateOf(14)));
  month.diverge("pix", "ambiguous", twins, twinLines);

  const refundTxid = `D${txidOf(nextIndex()).slice(1)}`;
  const refund = month.order("pix", -month.amount(), dateOf(18), refundTxid);
  month.match("pix", [refund], [month.line("pix", refund.amount, dateOf(18), printedTxid(refundTxid))]);

  const notCredited = month.order("boleto", month.amount(), dateOf(21), nossoNumeroOf(nextIndex()));
  month.diverge("boleto", "missing_external", [notCredited], []);
}

function salesOfDay(month: MonthBuilder, day: number, perMethod: Readonly<Record<Method, number>>): Txn<Order>[] {
  const date = dateOf(day);
  Array.from({ length: perMethod.pix }, () => routinePix(month, date, month.nextIndex()));
  Array.from({ length: perMethod.boleto }, () => routineBoleto(month, date, month.nextIndex()));
  return Array.from({ length: perMethod.card }, () => month.order("card", month.amount(), date));
}

function byPayoutDate(sales: readonly Txn<Order>[]): Map<string, Txn<Order>[]> {
  const payouts = new Map<string, Txn<Order>[]>();
  for (const sale of sales) {
    const payoutDate = addBusinessDays(sale.date, CARD_SETTLEMENT_DAYS);
    const group = payouts.get(payoutDate) ?? [];
    group.push(sale);
    payouts.set(payoutDate, group);
  }

  return payouts;
}

/**
 * Generates the month.
 *
 * @param ordersPerDay - Routine orders per day, split between the payment methods.
 * @param seed - Seed of the random generator.
 */
export function storeMonth(ordersPerDay: number, seed = YEAR): StoreMonth {
  const month = new MonthBuilder(seed);
  const pix = Math.round(ordersPerDay * PIX_SHARE);
  const boleto = Math.max(1, Math.round(ordersPerDay * BOLETO_SHARE));
  const perMethod = { pix, boleto, card: Math.max(1, ordersPerDay - pix - boleto) };

  const days = Array.from({ length: DAYS_IN_MONTH }, (_, offset) => offset + 1);
  const cardSales = days.flatMap((day) => salesOfDay(month, day, perMethod));
  byPayoutDate(cardSales).forEach((sales, payoutDate) => cardPayout(month, payoutDate, sales));

  anomalies(month);
  return { ledger: month.ledger, statement: month.statement, expected: month.expected, asOf: AS_OF };
}
