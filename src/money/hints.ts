export const HINTS = {
  finite: 'Pass a finite number, or a money text such as "R$ 1.234,56".',
  tooManyDecimals:
    "Round the value to the currency's decimal places before converting. Float arithmetic adds " +
    "stray digits (0.1 + 0.2 is 0.30000000000000004): convert each value with toMinor and add the minor units instead.",
  safeRange:
    `Values must convert to between ${Number.MIN_SAFE_INTEGER} and ${Number.MAX_SAFE_INTEGER} minor units. ` +
    "A value this large is usually a parsing bug, such as reading a date or an id as an amount.",
  moneyText:
    'Use digits with an optional sign, currency symbol and separators, e.g. "R$ 1.234,56", "-1,234.56" ' +
    'or "1234.56". Pass { locale } for text formatted in a specific locale.',
  ambiguous:
    'A single "." or "," followed by three digits can be a thousands or a decimal separator. ' +
    'Pass { locale } to tell which, e.g. toMinor("1.234", "BRL", { locale: "pt-BR" }).',
} as const;
