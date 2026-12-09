import { parseArgs } from "node:util";
import { TEXTS } from "./texts.js";

/** The command line, parsed. */
export interface CliArgs {
  readonly files: readonly string[];
  readonly preset?: string;
  readonly tolerance?: string;
  readonly format?: string;
  readonly currency?: string;
  readonly locale?: string;
  readonly lang?: string;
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
  lang: { type: "string" },
  "as-of": { type: "string" },
  config: { type: "string" },
  force: { type: "boolean", default: false },
  help: { type: "boolean", short: "h", default: false },
  version: { type: "boolean", short: "v", default: false },
} as const;

const NODE_OPTION = /'(?<option>-[\w-]+)/;

/**
 * `parseArgs` throws in English with Node's wording; the CLI says it in its
 * own words and language. With positionals allowed, an option is either
 * unknown or missing its value.
 */
function argumentsError(error: Error & { readonly code?: string }): TypeError {
  const { code } = error;
  const option = NODE_OPTION.exec(error.message)?.groups?.option as string;
  return new TypeError(code === UNKNOWN_OPTION ? TEXTS.unknownOption(option) : TEXTS.missingValue(option));
}

const UNKNOWN_OPTION = "ERR_PARSE_ARGS_UNKNOWN_OPTION";

function parsed(argv: readonly string[]) {
  try {
    return parseArgs({ args: [...argv], options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw argumentsError(error as Error & { readonly code?: string });
  }
}

/** Throws a `TypeError` for an unknown option or a missing value. */
export function parseCliArgs(argv: readonly string[]): CliArgs {
  const { values, positionals } = parsed(argv);
  const { "as-of": asOf, ...rest } = values;

  return { ...rest, ...(asOf === undefined ? {} : { asOf }), files: positionals };
}
