import { confere, explain, getLocale, Locale, PayoutRule, Reconciler, ReferenceRule, setLocale, toTable } from "confere";
import type { PayoutRuleOptions, Txn } from "confere";
import "confere/br";
import "confere/cli";
import { fromCsv, parseCsv } from "confere/csv";
import "confere/ofx";
import "confere/testing";
import { formattingLocaleOf, messageLocaleOf, registeredCatalogs, withLocale } from "#i18n";

const ANY_LOCALE = Object.values(Locale);

/**
 * Stands for any argument: a string, a number, a list or an object, so every
 * message function can run. It reads as `primitive` in comparisons and text.
 */
const anythingAs = (primitive: number | null): unknown => {
  const anything: unknown = new Proxy(() => anything, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => primitive : anything),
    apply: () => anything,
  });
  return anything;
};

const SAMPLE_PRIMITIVES = [0, 1, 11];

const shapeOf = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shapeOf(inner)]));
  }

  return typeof value === "function" ? `function/${value.length}` : typeof value;
};

const render = (message: unknown, primitive: number): string =>
  typeof message === "function"
    ? String((message as (...args: unknown[]) => unknown)(...Array(message.length).fill(anythingAs(primitive))))
    : String(message);

const txn = (source: string, id: string, amount: number, reference?: string): Txn => ({
  id,
  source,
  amount,
  currency: "BRL",
  date: "2026-12-01",
  ...(reference === undefined ? {} : { reference }),
});

describe("translations", () => {
  const catalogs = registeredCatalogs();

  it("covers every message module", () => {
    expect(catalogs.map((catalog) => catalog.name)).toEqual(
      expect.arrayContaining(["validation.hints", "rules.payout", "explain.texts", "output.texts", "cli.texts", "br.cnab"]),
    );
  });

  it.each(catalogs.map((catalog) => [catalog.name, catalog] as const))(
    "%s has every message in every locale, with the same parameters",
    (_name, { translations }) => {
      expect(Object.keys(translations)).toEqual(ANY_LOCALE);
      for (const locale of ANY_LOCALE) {
        expect(shapeOf(translations[locale])).toEqual(shapeOf(translations.en));
      }
    },
  );

  it.each(catalogs.map((catalog) => [catalog.name, catalog] as const))(
    "%s builds a non-empty text from every message in every locale",
    (_name, { translations }) => {
      const texts = ANY_LOCALE.flatMap((locale) =>
        SAMPLE_PRIMITIVES.flatMap((primitive) =>
          Object.values(translations[locale]).map((message) => render(message, primitive)),
        ),
      );

      expect(texts.every((text) => text.trim().length > 0)).toBe(true);
    },
  );
});

describe("locale", () => {
  afterEach(() => setLocale(Locale.En));

  it("is English by default and can be set to Brazilian Portuguese or Spanish", () => {
    expect(getLocale()).toBe("en");
    setLocale(Locale.PtBR);
    expect(getLocale()).toBe("pt-BR");
    setLocale(Locale.Es);
    expect(getLocale()).toBe("es");
  });

  it("throws a TypeError for an unsupported locale, in the current language", () => {
    expect(() => setLocale("fr" as Locale)).toThrow('locale must be "en", "pt-BR", or "es", got "fr".');
    setLocale(Locale.PtBR);
    expect(() => setLocale("fr" as Locale)).toThrow('locale deve ser "en", "pt-BR" ou "es", recebeu "fr".');
    setLocale(Locale.Es);
    expect(() => setLocale("fr" as Locale)).toThrow('locale debe ser "en", "pt-BR" o "es", se recibió "fr".');
  });

  it("translates errors", () => {
    setLocale(Locale.PtBR);

    expect(() => confere([txn("ledger", "pay_1", 10.5)], [])).toThrow('o valor 10.5 (txn "pay_1") não é um inteiro.');
  });

  it("restores the previous locale after withLocale, also when the task throws", () => {
    expect(() =>
      withLocale(Locale.PtBR, () => {
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(getLocale()).toBe("en");
    expect(withLocale(undefined, getLocale)).toBe("en");
  });

  it.each([
    ["pt-BR", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["PT", "pt-BR"],
    ["es-MX", "es"],
    ["es", "es"],
    ["en-US", "en"],
    ["de-DE", "en"],
    ["", "en"],
  ])("maps the formatting locale %p to the messages in %p", (formatting, messages) => {
    expect(messageLocaleOf(formatting)).toBe(messages);
  });

  it("formats amounts in the locale of the messages", () => {
    expect(formattingLocaleOf(Locale.PtBR)).toBe("pt-BR");
    expect(formattingLocaleOf(Locale.En)).toBe("en-US");
    expect(formattingLocaleOf(Locale.Es)).toBe("es-419");
  });
});

describe("translated reports", () => {
  afterEach(() => setLocale(Locale.En));

  const left = [txn("ledger", "pay_1", 10000, "E1"), txn("ledger", "pay_2", 5000, "E2")];
  const right = [txn("bank", "stmt_1", 10000, "E1")];

  it("writes the reasons of a run in the reconciler's locale, whatever the global one", () => {
    const report = new Reconciler({ rules: [new ReferenceRule()], locale: Locale.PtBR }).run(left, right);

    expect(report.matches[0]?.reason).toBe('mesma referência "E1" e mesmo valor');
    expect(new Reconciler({ rules: [new ReferenceRule()], locale: Locale.PtBR }).locale).toBe("pt-BR");
    expect(getLocale()).toBe("en");
  });

  it("throws a TypeError for an unsupported reconciler locale", () => {
    expect(() => new Reconciler({ rules: [new ReferenceRule()], locale: "fr" as Locale })).toThrow(TypeError);
  });

  it("explains in Portuguese, with Brazilian amounts", () => {
    const report = confere(left, right, { locale: Locale.PtBR });

    expect(explain(report, "pay_2", { locale: Locale.PtBR })?.text).toBe(
      [
        "✗ pay_2 (ledger · R$ 50,00 · 2026-12-01) não conciliou",
        '  • reference: a referência "E2" não foi encontrada do outro lado',
        "  • amount-date: nenhuma transação com o mesmo valor e moeda do outro lado",
        "  → missing_external: nenhuma regra encontrou esta transação no lado externo (direita)",
      ].join("\n"),
    );
  });

  it("labels the outputs in the global locale when none is given", () => {
    setLocale(Locale.PtBR);

    expect(toTable(confere(left, right))).toMatch(/^1 conciliada · 1 divergência · sem explicação: R\$\s50,00/);
  });

  it("keeps rule names, break types and error codes untranslated", () => {
    const report = confere(left, right, { locale: Locale.PtBR });

    expect(report.matches[0]?.rule).toBe("reference");
    expect(report.breaks[0]?.type).toBe("missing_external");
  });
});

describe("Portuguese messages with plural and optional parts", () => {
  afterEach(() => setLocale(Locale.En));

  it("says field in the singular and plural", () => {
    setLocale(Locale.PtBR);

    expect(() => parseCsv("a,b\n1\n")).toThrow("a linha 2 tem 1 campo, mas o cabeçalho tem 2.");
    expect(() => parseCsv("a\n1,2\n")).toThrow("a linha 2 tem 2 campos, mas o cabeçalho tem 1.");
  });

  it("writes payout sums with and without fees", () => {
    const payoutId = (item: Txn<unknown>) => item.reference;
    const left = [txn("ledger", "s1", 10000, "P1")];
    const right = [txn("bank", "c1", 10000, "P1")];
    const run = (options: PayoutRuleOptions) =>
      new Reconciler({ rules: [new PayoutRule(options)], locale: Locale.PtBR }).run(left, right);

    expect(run({ payoutId }).matches[0]?.reason).toContain("somam 10000 (unidades menores)");
    expect(run({ payoutId, fee: { fixed: 100 } }).breaks[0]?.reason).toContain("10000 menos taxas de 100 = 9900");
  });

  it("leaves out a missing counterpart in the matcher messages", () => {
    const testing = registeredCatalogs().find((catalog) => catalog.name === "testing.texts");
    const matched = testing?.translations["pt-BR"].matched as (txn: string, counterpart: undefined, details: string) => string;

    expect(matched("pay_1", undefined, "…")).toBe("esperava que pay_1 conciliasse, mas não conciliou:\n\n…");
  });

  it("lists the columns of a CSV when the mapping names one it does not have", () => {
    setLocale(Locale.PtBR);

    expect(() =>
      fromCsv("id;valor\n1;10\n", { id: "id", amount: () => 1, date: () => "2026-12-01", reference: "txid" }, { source: "bank", currency: "BRL" }),
    ).toThrow('As colunas dele são: "id", "valor".');
  });

  it("names a null fee", () => {
    setLocale(Locale.PtBR);

    expect(() => new PayoutRule({ payoutId: () => "x", fee: null as unknown as { fixed: number } })).toThrow("recebeu null");
  });
});

describe("Spanish messages with plural and optional parts", () => {
  afterEach(() => setLocale(Locale.En));

  it("says field in the singular and plural", () => {
    setLocale(Locale.Es);

    expect(() => parseCsv("a,b\n1\n")).toThrow("la línea 2 tiene 1 campo, pero el encabezado tiene 2.");
    expect(() => parseCsv("a\n1,2\n")).toThrow("la línea 2 tiene 2 campos, pero el encabezado tiene 1.");
  });

  it("says matched and break in the singular and plural", () => {
    const left = [txn("ledger", "pay_1", 10000, "E1"), txn("ledger", "pay_2", 5000, "E2"), txn("ledger", "pay_3", 700, "E3")];
    const right = [txn("bank", "stmt_1", 10000, "E1")];

    expect(toTable(confere(left.slice(0, 2), right), { locale: "es-MX" })).toMatch(/^1 conciliada · 1 discrepancia ·/);
    expect(toTable(confere(left, [...right, txn("bank", "stmt_3", 700, "E3")]), { language: Locale.Es })).toMatch(
      /^2 conciliadas · 1 discrepancia ·/,
    );
    expect(toTable(confere(left, []), { language: Locale.Es })).toMatch(/^0 conciliadas · 3 discrepancias ·/);
  });

  it("writes payout sums with and without fees", () => {
    const payoutId = (item: Txn<unknown>) => item.reference;
    const left = [txn("ledger", "s1", 10000, "P1")];
    const right = [txn("bank", "c1", 10000, "P1")];
    const run = (options: PayoutRuleOptions) =>
      new Reconciler({ rules: [new PayoutRule(options)], locale: Locale.Es }).run(left, right);

    expect(run({ payoutId }).matches[0]?.reason).toContain("suman 10000 (unidades menores)");
    expect(run({ payoutId, fee: { fixed: 100 } }).breaks[0]?.reason).toContain("10000 menos comisiones de 100 = 9900");
  });

  it("leaves out a missing counterpart in the matcher messages", () => {
    const testing = registeredCatalogs().find((catalog) => catalog.name === "testing.texts");
    const matched = testing?.translations.es.matched as (txn: string, counterpart: string | undefined, details: string) => string;

    expect(matched("pay_1", undefined, "…")).toBe("se esperaba que pay_1 conciliara, pero no concilió:\n\n…");
    expect(matched("pay_1", "stmt_1", "…")).toBe("se esperaba que pay_1 conciliara con stmt_1, pero no concilió:\n\n…");
  });

  it("lists the columns of a CSV, and names a null fee", () => {
    setLocale(Locale.Es);

    expect(() =>
      fromCsv("id;valor\n1;10\n", { id: "id", amount: () => 1, date: () => "2026-12-01", reference: "txid" }, { source: "bank", currency: "BRL" }),
    ).toThrow('Sus columnas son: "id", "valor".');
    expect(() => new PayoutRule({ payoutId: () => "x", fee: null as unknown as { fixed: number } })).toThrow("se recibió null");
  });
});
