/** Strings are quoted so that `"1050"` and `1050` read differently in messages. */
export function quote(value: unknown): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
