export const HINTS = {
  noCurrency:
    'fromRecords: no currency. Map a "currency" column, or pass { currency } in the options when every record has the same one.',
  noSource: 'fromRecords: "source" must be a non-empty string, e.g. { source: "bank" }.',
} as const;
