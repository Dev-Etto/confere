const TWO_DIGITS = 2;

/** A month or a day with two digits, as in `YYYY-MM-DD`. */
export const pad = (value: number): string => String(value).padStart(TWO_DIGITS, "0");
