import { readFileSync } from "node:fs";
import { inspect } from "node:util";

import { ConfereError, ErrorCode, errorDocsUrl } from "confere";

const floatAmount = () =>
  new ConfereError(ErrorCode.FloatAmount, {
    message: 'amount 10.5 (txn "pay_123") is not an integer.',
    hint: "confere works in minor units: R$ 10,50 must be 1050.",
  });

describe("ErrorCode", () => {
  it("prefixes every code with CONFERE_", () => {
    for (const code of Object.values(ErrorCode)) {
      expect(code).toMatch(/^CONFERE_[A-Z_]+$/);
    }
  });
});

describe("ConfereError", () => {
  it("is an instance of Error and of ConfereError", () => {
    const error = floatAmount();

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ConfereError);
  });

  it("exposes the code, the hint and the docs URL", () => {
    const error = floatAmount();

    expect(error.name).toBe("ConfereError");
    expect(error.code).toBe("CONFERE_FLOAT_AMOUNT");
    expect(error.detail).toBe('amount 10.5 (txn "pay_123") is not an integer.');
    expect(error.hint).toBe("confere works in minor units: R$ 10,50 must be 1050.");
    expect(error.docsUrl).toBe(
      "https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount",
    );
  });

  it("builds the message as what happened + how to fix + docs link", () => {
    expect(floatAmount().message).toBe(
      [
        'amount 10.5 (txn "pay_123") is not an integer.',
        "confere works in minor units: R$ 10,50 must be 1050.",
        "Docs: https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount",
      ].join("\n"),
    );
  });

  it("shows the code in the stack and in toString()", () => {
    const error = floatAmount();

    expect(error.stack).toMatch(/^ConfereError \[CONFERE_FLOAT_AMOUNT\]: amount 10\.5/);
    expect(String(error)).toMatch(/^ConfereError \[CONFERE_FLOAT_AMOUNT\]: amount 10\.5/);
    expect(inspect(error)).toContain("ConfereError [CONFERE_FLOAT_AMOUNT]: amount 10.5");
  });

  it("keeps the cause when given", () => {
    const cause = new Error("original");
    const error = new ConfereError(ErrorCode.InvalidDate, {
      message: 'date "03/12/2026" is not in YYYY-MM-DD format.',
      hint: "use 2026-12-03.",
      cause,
    });

    expect(error.cause).toBe(cause);
  });

  it("has no cause when none is given", () => {
    expect("cause" in floatAmount()).toBe(false);
  });
});

describe("docs/errors.md", () => {
  const docs = readFileSync(new URL("../../docs/errors.md", import.meta.url), "utf8");

  it.each(Object.values(ErrorCode))("has a section for %s", (code) => {
    expect(docs).toContain(`\n## ${code}\n`);
    expect(errorDocsUrl(code)).toMatch(new RegExp(`#${code.toLowerCase()}$`));
  });
});
