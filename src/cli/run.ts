import { resolve } from "node:path";
import { Locale, messageLocaleOf, withLocale } from "#i18n";
import type { Report, Txn } from "#model";
import { VERSION } from "../index.js";
import { parseCliArgs } from "./args.js";
import type { CliArgs } from "./args.js";
import { init } from "./init.js";
import { loadConfig } from "./load-config.js";
import { readSource } from "./read-source.js";
import { reconcile } from "./reconcile.js";
import { render } from "./render.js";
import { settingsOf } from "./settings.js";
import type { CliSettings } from "./settings.js";
import type { CliSourceConfig } from "./config.js";
import { TEXTS } from "./texts.js";

/** Where the CLI reads and writes: the process, or a test. */
export interface CliIo {
  /** Directory relative paths start from. */
  readonly cwd: string;
  /** Writes a line to the standard output. */
  readonly stdout: (text: string) => void;
  /** Writes a line to the standard error. */
  readonly stderr: (text: string) => void;
}

/** Exit codes of the CLI. */
export const ExitCode = {
  /** The files reconcile: no breaks. */
  Ok: 0,
  /** The report has divergences other than `pending_settlement`. Lets a CI job fail on them. */
  Breaks: 1,
  /** Wrong arguments, or a file or configuration that cannot be read. */
  Error: 2,
} as const;

/** One of the values of {@link ExitCode}. */
export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];

const INIT = "init";
const FILES = 2;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Errors say which file they come from: "line 2" could be either. */
function readFile(file: string, config: CliSourceConfig, cwd: string): Txn<unknown>[] {
  try {
    return readSource({ ...config, path: resolve(cwd, file) });
  } catch (error) {
    throw new Error(TEXTS.inFile(file, messageOf(error)), { cause: error });
  }
}

/** Transactions still within their settlement term are not divergences yet. */
function hasDivergences(report: Report): boolean {
  return report.summary.breaks > report.summary.breaksByType.pending_settlement;
}

function reconcileFiles([internal, external]: readonly string[], settings: CliSettings, io: CliIo): ExitCode {
  const left = readFile(internal as string, settings.internal, io.cwd);
  const right = readFile(external as string, settings.external, io.cwd);
  const report = reconcile(left, right, settings);

  io.stdout(render(report, settings.format, settings.locale, settings.language));
  return hasDivergences(report) ? ExitCode.Breaks : ExitCode.Ok;
}

/**
 * Runs the `confere` command line with the given arguments, and returns the
 * exit code: `0` with no divergences (transactions still within their
 * settlement term are not divergences yet), `1` with divergences, `2` on an error, whose
 * message goes to `stderr`.
 *
 * @param argv - The arguments, without `node` and the script, e.g. `["ledger.csv", "bank.ofx", "--preset", "pix"]`.
 * @param io - The working directory and where to write.
 * @returns The exit code.
 *
 * @example
 * ```ts
 * process.exitCode = await run(process.argv.slice(2), {
 *   cwd: process.cwd(),
 *   stdout: (text) => console.log(text),
 *   stderr: (text) => console.error(text),
 * });
 * ```
 */
export async function run(argv: readonly string[], io: CliIo): Promise<ExitCode> {
  const early = earlyLanguage(argv);
  try {
    const step = withLocale(early, () => firstStep(argv, io.cwd));
    if ("output" in step) {
      io.stdout(step.output);
      return ExitCode.Ok;
    }

    const config = await loadConfig(step.args.config, io.cwd);
    const settings = withLocale(early, () => settingsOf(step.args, config));
    const messages = settings.language ?? (settings.locale === undefined ? early : messageLocaleOf(settings.locale));
    return withLocale(messages, () => reconcileFiles(step.args.files, settings, io));
  } catch (error) {
    io.stderr(TEXTS.error(messageOf(error)));
    return ExitCode.Error;
  }
}

/** What the CLI does before it reads a configuration: help, version and `init` print and stop. */
type FirstStep = { readonly output: string } | { readonly args: CliArgs };

function firstStep(argv: readonly string[], cwd: string): FirstStep {
  const args = parseCliArgs(argv);
  if (args.help) {
    return { output: TEXTS.usage };
  }

  if (args.version) {
    return { output: VERSION };
  }

  if (args.files[0] === INIT) {
    return { output: init(cwd, args.force) };
  }

  if (args.files.length !== FILES) {
    throw new TypeError(`${TEXTS.wrongArguments}\n${TEXTS.seeHelp}`);
  }

  return { args };
}

const LANGUAGES: readonly string[] = Object.values(Locale);

function optionValue(argv: readonly string[], name: string): string | undefined {
  const inline = argv.find((arg) => arg.startsWith(`${name}=`));
  if (inline !== undefined) {
    return inline.slice(name.length + 1);
  }

  const index = argv.indexOf(name);
  return index === -1 ? undefined : argv[index + 1];
}

/**
 * The language of the messages written before the configuration is read
 * (help, argument errors), from `--lang` or else `--locale`. An invalid
 * `--lang` is left to the argument checks, which report it.
 */
function earlyLanguage(argv: readonly string[]): Locale | undefined {
  const lang = optionValue(argv, "--lang");
  if (lang !== undefined && LANGUAGES.includes(lang)) {
    return lang as Locale;
  }

  const locale = optionValue(argv, "--locale");
  return locale === undefined ? undefined : messageLocaleOf(locale);
}
