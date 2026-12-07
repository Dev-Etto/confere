import { AmountDateRule, CustomCalendar, FeeRule, Reconciler, Rounding } from "confere";
import type { Txn } from "confere";
import {
  BoletoRule,
  formatMoney,
  normalizeNossoNumero,
  normalizePixId,
  PixRule,
  presets,
  toMinor,
} from "confere/br";

const txn = (source: string, id: string, amount: number, reference?: string): Txn => ({
  id,
  source,
  amount,
  currency: "BRL",
  date: "2026-12-01",
  ...(reference === undefined ? {} : { reference }),
});

describe("normalizers", () => {
  it("normalizes a Pix id: no spaces, uppercase", () => {
    expect(normalizePixId(" e1234 5678\tab ")).toBe("E12345678AB");
  });

  it.each([
    ["00123/4567-8", "12345678"],
    ["123.4567.8", "12345678"],
    ["0000", ""],
  ])("normalizes nosso número %p to %p", (input, expected) => {
    expect(normalizeNossoNumero(input)).toBe(expected);
  });
});

describe("PixRule and BoletoRule", () => {
  it("match by the normalized Pix id, named pix", () => {
    const result = new PixRule().match([txn("ledger", "pay_1", 1000, "e2e abc")], [txn("bank", "stmt_1", 1000, "E2EABC")]);

    expect(result.matches[0]?.rule).toBe("pix");
  });

  it("match by the normalized nosso número, named boleto", () => {
    const result = new BoletoRule().match(
      [txn("ledger", "bol_1", 1000, "00123/4567-8")],
      [txn("bank", "stmt_1", 1000, "12345678")],
    );

    expect(result.matches[0]?.rule).toBe("boleto");
  });

  it("treat a nosso número with no digits as no reference", () => {
    const result = new BoletoRule().match([txn("ledger", "bol_1", 1000, "---")], [txn("bank", "stmt_1", 1000, "000")]);

    expect(result.matches).toEqual([]);
    expect(result.rejections).toEqual([]);
  });
});

describe("presets", () => {
  const namesOf = (rules: readonly unknown[]) => rules.map((rule) => (rule as { name: string }).name);

  it("pix: by id, then by amount and date, D+0 on the Brazilian calendar", () => {
    const options = presets.pix();

    expect(namesOf(options.rules)).toEqual(["pix", "amount-date"]);
    expect(options.settlement?.days).toBe(0);
    expect(options.settlement?.calendar.isBusinessDay("2026-11-20")).toBe(false);
  });

  it("pix with a fee: the fee by id first, the fee by amount last", () => {
    const options = presets.pix({ fee: { percent: 0.99, rounding: Rounding.Down }, toleranceDays: 1 });
    const [feeById, , amountDate, feeByAmount] = options.rules;

    expect(namesOf(options.rules)).toEqual(["fee", "pix", "amount-date", "fee"]);
    expect(feeById).toMatchObject({ sameReference: true, percent: 0.99, rounding: Rounding.Down });
    expect((amountDate as AmountDateRule).toleranceDays).toBe(1);
    expect(feeByAmount).toMatchObject({ sameReference: false, toleranceDays: 1 });
  });

  it("boleto: by nosso número, D+1", () => {
    const options = presets.boleto();

    expect(namesOf(options.rules)).toEqual(["boleto"]);
    expect(options.settlement?.days).toBe(1);
  });

  it("boleto with a fixed tariff and its own calendar and term", () => {
    const calendar = new CustomCalendar();
    const options = presets.boleto({ fee: { fixed: 250 }, settlementDays: 2, calendar });

    expect(namesOf(options.rules)).toEqual(["fee", "boleto"]);
    expect((options.rules[0] as FeeRule).fixed).toBe(250);
    expect(options.settlement).toEqual({ calendar, days: 2 });
  });

  it("returns options a Reconciler accepts, and validates them there", () => {
    expect(new Reconciler(presets.pix()).rules).toHaveLength(2);
    expect(() => new Reconciler(presets.boleto({ settlementDays: -1 }))).toThrow(TypeError);
    expect(() => presets.pix({ fee: {} })).toThrow(TypeError);
    expect(Object.isFrozen(presets)).toBe(true);
  });
});

describe("money with Brazilian defaults", () => {
  it("reads BRL in pt-BR", () => {
    expect(toMinor("R$ 1.234,56")).toBe(123_456);
    expect(toMinor("1.234")).toBe(123_400);
    expect(toMinor(19.99)).toBe(1_999);
  });

  it("still takes another currency and locale", () => {
    expect(toMinor("$1,234.56", "USD", { locale: "en-US" })).toBe(123_456);
  });

  it("formats BRL in pt-BR", () => {
    expect(formatMoney(123_456)).toBe("R$ 1.234,56");
    expect(formatMoney(123_456, "USD", "en-US")).toBe("$1,234.56");
  });
});
