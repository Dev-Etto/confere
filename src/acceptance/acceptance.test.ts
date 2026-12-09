import { calendars, explain, PayoutRule, Reconciler } from "confere";
import type { Report, Txn } from "confere";
import { formatMoney, presets, toMinor } from "confere/br";
import { fromCsv } from "confere/csv";
import { fromOfx } from "confere/ofx";
import { storeMonth } from "./store-month.js";
import type { Expected, Method, Order, StatementLine, StoreMonth } from "./store-month.js";

const ORDERS_PER_DAY = 40;
const LARGE_ORDERS_PER_DAY = 2_000;
const TIME_BUDGET_MS = 5_000;
const CARD_SETTLEMENT = { calendar: calendars.br(), days: 2 };

const DESCRIPTION_OF: Readonly<Record<string, Method>> = {
  "PIX RECEBIDO": "pix",
  "LIQUIDACAO COBRANCA": "boleto",
  "REPASSE ADQUIRENTE": "card",
};

/** How the store reconciles each payment method: the presets for Pix and boleto, payouts for card. */
const RECONCILERS: Readonly<Record<Method, Reconciler>> = {
  pix: new Reconciler(presets.pix()),
  boleto: new Reconciler(presets.boleto({ fee: { fixed: 250 } })),
  card: new Reconciler({
    rules: [new PayoutRule({ settlement: CARD_SETTLEMENT, fee: { percent: 3.99 } })],
    settlement: CARD_SETTLEMENT,
  }),
};

const METHODS = Object.keys(RECONCILERS) as Method[];

const ofMethod = (month: StoreMonth, method: Method) => ({
  ledger: month.ledger.filter((txn) => txn.original?.method === method),
  statement: month.statement.filter((txn) => DESCRIPTION_OF[txn.original?.description ?? ""] === method),
});

const run = (month: StoreMonth, method: Method, transform = <T>(txns: T[]) => txns) => {
  const { ledger, statement } = ofMethod(month, method);
  return RECONCILERS[method].run(transform(ledger), transform(statement), { asOf: month.asOf });
};

const idsOf = (txns: readonly Txn<unknown>[]) => txns.map((txn) => txn.id).sort();

/** The report in the shape of the answer key, sorted, so the two compare as a whole. */
function outcomeOf(report: Report<unknown, unknown>): Expected {
  const byIds = (a: { left: readonly string[] }, b: { left: readonly string[] }) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b));

  return {
    matches: report.matches.map((match) => ({ left: idsOf(match.left), right: idsOf(match.right) })).sort(byIds),
    breaks: report.breaks
      .map((item) => ({ type: item.type, left: idsOf(item.left), right: idsOf(item.right) }))
      .sort(byIds),
  };
}

function sortedExpected(expected: Expected): Expected {
  const byIds = (a: object, b: object) => JSON.stringify(a).localeCompare(JSON.stringify(b));
  return { matches: [...expected.matches].sort(byIds), breaks: [...expected.breaks].sort(byIds) };
}

/** Fisher–Yates with a fixed sequence, so the shuffle is the same on every run. */
function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = (index * 7_919) % (index + 1);
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }

  return result;
}

const brazilianDate = (date: string) => date.split("-").reverse().join("/");
const isoDate = (date: string) => date.split("/").reverse().join("-");
const ofxDate = (date: string) => date.replaceAll("-", "");

/** The store's export: one line per order, amounts and dates the Brazilian way, as Excel writes them. */
function ledgerCsv(ledger: readonly Txn<Order>[]): Uint8Array {
  const lines = ledger.map(
    (txn) => `${txn.id};${brazilianDate(txn.date)};"${formatMoney(txn.amount)}";${txn.reference ?? ""};${txn.original?.method}`,
  );
  return new TextEncoder().encode(["pedido;data;valor;txid;meio", ...lines].join("\r\n"));
}

/** The bank's OFX 1.x export, with a decimal comma and no closing tags. */
function statementOfx(statement: readonly Txn<StatementLine>[]): string {
  const transactions = statement.map((txn) =>
    [
      "<STMTTRN>",
      `<TRNTYPE>${txn.amount < 0 ? "DEBIT" : "CREDIT"}`,
      `<DTPOSTED>${ofxDate(txn.date)}120000[-3:BRT]`,
      `<TRNAMT>${(txn.amount / 100).toFixed(2).replace(".", ",")}`,
      `<FITID>${txn.id}`,
      ...(txn.reference === undefined ? [] : [`<REFNUM>${txn.reference}`]),
      `<MEMO>${txn.original?.description}`,
      "</STMTTRN>",
    ].join("\n"),
  );
  return ["OFXHEADER:100", "DATA:OFXSGML", "", "<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL", "<BANKTRANLIST>", ...transactions, "</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>"].join("\n");
}

describe("acceptance: a month of an online store", () => {
  const month = storeMonth(ORDERS_PER_DAY);

  it("has every kind of problem reconciliation exists to find", () => {
    const types = new Set(METHODS.flatMap((method) => month.expected[method].breaks.map((item) => item.type)));

    expect([...types].sort()).toEqual([
      "ambiguous",
      "amount_mismatch",
      "duplicate",
      "missing_external",
      "missing_internal",
      "pending_settlement",
    ]);
  });

  describe.each(METHODS)("%s", (method) => {
    const report = run(month, method);

    it("reaches exactly the answer key: no false match, no missed match, every break right", () => {
      expect(outcomeOf(report)).toEqual(sortedExpected(month.expected[method]));
    });

    it("places every transaction exactly once", () => {
      const { ledger, statement } = ofMethod(month, method);
      const placed = [...report.matches, ...report.breaks].flatMap((group) => [...group.left, ...group.right]);

      expect(placed).toHaveLength(ledger.length + statement.length);
      expect(new Set(placed).size).toBe(placed.length);
    });

    it("gives the same report for any order of the input", () => {
      expect(run(month, method, shuffled)).toEqual(report);
    });

    it("explains every transaction", () => {
      const { ledger, statement } = ofMethod(month, method);

      for (const txn of [...ledger, ...statement]) {
        expect(explain(report, txn)?.text).toContain(txn.id);
      }
    });

    it("survives a trip through JSON", () => {
      expect(JSON.parse(JSON.stringify(report))).toEqual(report);
    });
  });

  it("reaches the same answer from the files: the store's CSV and the bank's OFX", () => {
    const { ledger, statement } = ofMethod(month, "pix");
    const fromFiles = RECONCILERS.pix.run(
      fromCsv<"pedido" | "data" | "valor" | "txid" | "meio">(
        ledgerCsv(ledger),
        { id: "pedido", amount: (row) => toMinor(row.valor), date: (row) => isoDate(row.data), reference: "txid" },
        { source: "ledger", currency: "BRL" },
      ),
      fromOfx(statementOfx(statement), { source: "bank", reference: (line) => line.referenceNumber }),
      { asOf: month.asOf },
    );

    expect(outcomeOf(fromFiles)).toEqual(sortedExpected(month.expected.pix));
  });

  it("accounts for the card fees of every payout it matched", () => {
    const report = run(month, "card");
    const fees = report.matches.reduce((total, match) => total + (match.explainedDifference?.amount ?? 0), 0);
    const gross = report.matches.flatMap((match) => match.left).reduce((total, sale) => total + sale.amount, 0);
    const net = report.matches.flatMap((match) => match.right).reduce((total, credit) => total + credit.amount, 0);

    expect(gross - fees).toBe(net);
  });

  it(`reconciles a busy month (${LARGE_ORDERS_PER_DAY} orders a day) right and within ${TIME_BUDGET_MS} ms`, () => {
    const busy = storeMonth(LARGE_ORDERS_PER_DAY);
    const start = performance.now();
    const reports = METHODS.map((method) => [method, run(busy, method)] as const);
    const elapsed = performance.now() - start;

    for (const [method, report] of reports) {
      expect(outcomeOf(report)).toEqual(sortedExpected(busy.expected[method]));
    }
    expect(busy.ledger.length).toBeGreaterThan(60_000);
    expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
  });
});
