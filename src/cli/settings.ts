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
const BRAZIL = { currency: "BRL", locale: "pt-BR" } as const;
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
  };
}

/** Flags win over the config file; a Brazilian preset defaults to `BRL` and `pt-BR`. */
export function settingsOf(args: CliArgs, config: ConfereConfig): CliSettings {
  const merged: ConfereConfig = { ...config, ...flagsOf(args) };
  const regional = merged.preset === undefined ? {} : BRAZIL;

  return {
    ...regional,
    ...merged,
    format: formatOf(merged.format ?? DEFAULT_FORMAT),
    internal: merged.internal ?? {},
    external: merged.external ?? {},
  };
}
