import { parseArgs } from "node:util";

/** The command line, parsed. */
export interface CliArgs {
  readonly files: readonly string[];
  readonly preset?: string;
  readonly tolerance?: string;
  readonly format?: string;
  readonly currency?: string;
  readonly locale?: string;
  readonly asOf?: string;
  readonly config?: string;
  readonly force: boolean;
  readonly help: boolean;
  readonly version: boolean;
}

const OPTIONS = {
  preset: { type: "string" },
  tolerance: { type: "string" },
  format: { type: "string", short: "f" },
  currency: { type: "string" },
  locale: { type: "string" },
  "as-of": { type: "string" },
  config: { type: "string" },
  force: { type: "boolean", default: false },
  help: { type: "boolean", short: "h", default: false },
  version: { type: "boolean", short: "v", default: false },
} as const;

/** Throws a `TypeError` for an unknown option or a missing value. */
export function parseCliArgs(argv: readonly string[]): CliArgs {
  const { values, positionals } = parseArgs({ args: [...argv], options: OPTIONS, allowPositionals: true });
  const { "as-of": asOf, ...rest } = values;

  return { ...rest, ...(asOf === undefined ? {} : { asOf }), files: positionals };
}
