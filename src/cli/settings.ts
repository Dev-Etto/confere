import { assertLocale } from "#i18n";
import type { Locale } from "#i18n";
import type { CliArgs } from "./args.js";
import type { CliPreset, CliSourceConfig, ConfereConfig, OutputFormat } from "./config.js";
import { TEXTS } from "./texts.js";

/** Everything a run needs: the config file with the flags on top. */
export interface CliSettings extends ConfereConfig {
  readonly format: OutputFormat;
  readonly internal: CliSourceConfig;
  readonly external: CliSourceConfig;
}

const FORMATS: ReadonlySet<string> = new Set<OutputFormat>(["table", "csv", "md", "json"]);
const PRESETS: ReadonlySet<string> = new Set<CliPreset>(["pix", "boleto"]);
const WHOLE_NUMBER = /^\d+$/;
/** A Brazilian preset reads the bank's file the Brazilian way; your system's export keeps its own format. */
const BRAZILIAN_BANK = { currency: "BRL", locale: "pt-BR" } as const;
const BRAZILIAN_LEDGER = { currency: "BRL" } as const;
const DEFAULT_FORMAT: OutputFormat = "table";

function formatOf(format: string): OutputFormat {
  if (!FORMATS.has(format)) {
    throw new TypeError(TEXTS.invalidFormat(format));
  }

  return format as OutputFormat;
}

function presetOf(preset: string): CliPreset {
  if (!PRESETS.has(preset)) {
    throw new TypeError(TEXTS.invalidPreset(preset));
  }

  return preset as CliPreset;
}

function toleranceOf(tolerance: string): number {
  if (!WHOLE_NUMBER.test(tolerance)) {
    throw new TypeError(TEXTS.invalidTolerance(tolerance));
  }

  return Number(tolerance);
}

function defined<Key extends string, Value>(key: Key, value: Value | undefined): Partial<Record<Key, Value>> {
  return value === undefined ? {} : ({ [key]: value } as Record<Key, Value>);
}

/** The flags that were given, validated, as config fields. */
function flagsOf(args: CliArgs): ConfereConfig {
  return {
    ...defined("preset", args.preset === undefined ? undefined : presetOf(args.preset)),
    ...defined("toleranceDays", args.tolerance === undefined ? undefined : toleranceOf(args.tolerance)),
    ...defined("format", args.format === undefined ? undefined : formatOf(args.format)),
    ...defined("currency", args.currency),
    ...defined("locale", args.locale),
    ...defined("asOf", args.asOf),
    ...defined("language", args.lang === undefined ? undefined : languageOf(args.lang)),
  };
}

function languageOf(language: string): Locale {
  assertLocale(language);
  return language;
}

/**
 * Flags win over the config file, and each file's own settings win over the
 * shared `currency` and `locale`. A Brazilian preset reads the external file
 * in `pt-BR` and both in `BRL`.
 */
export function settingsOf(args: CliArgs, config: ConfereConfig): CliSettings {
  const merged: ConfereConfig = { ...config, ...flagsOf(args) };
  const isBrazilian = merged.preset !== undefined;
  const shared = { ...defined("currency", merged.currency), ...defined("locale", merged.locale) };

  return {
    ...merged,
    format: formatOf(merged.format ?? DEFAULT_FORMAT),
    internal: { ...(isBrazilian ? BRAZILIAN_LEDGER : {}), ...shared, ...merged.internal },
    external: { ...(isBrazilian ? BRAZILIAN_BANK : {}), ...shared, ...merged.external },
  };
}
