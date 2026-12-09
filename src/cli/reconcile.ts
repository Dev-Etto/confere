import { presets } from "#br";
import type { Report, Txn } from "#model";
import { defaultRules, Reconciler } from "#reconciler";
import type { ReconcilerOptions } from "#reconciler";
import type { CliPreset } from "./config.js";
import type { CliSettings } from "./settings.js";

const ISO_DATE_LENGTH = "YYYY-MM-DD".length;

const PRESETS: Readonly<Record<CliPreset, (settings: CliSettings) => ReconcilerOptions>> = {
  pix: ({ toleranceDays }) => presets.pix({ toleranceDays }),
  boleto: () => presets.boleto(),
};

function optionsOf(settings: CliSettings): ReconcilerOptions {
  if (settings.rules !== undefined) {
    return { rules: settings.rules };
  }

  if (settings.preset !== undefined) {
    return PRESETS[settings.preset](settings);
  }

  return { rules: defaultRules({ toleranceDays: settings.toleranceDays }) };
}

/** The latest date of the external file, else of the internal one, else today. */
function latestDate(left: readonly Txn<unknown>[], right: readonly Txn<unknown>[]): string {
  const latest = (txns: readonly Txn<unknown>[]) => txns.map((txn) => txn.date).sort().at(-1);
  return latest(right) ?? latest(left) ?? new Date().toISOString().slice(0, ISO_DATE_LENGTH);
}

/** Runs the rules of the settings; with a settlement term, `asOf` defaults to the latest date of the files. */
export function reconcile(left: Txn<unknown>[], right: Txn<unknown>[], settings: CliSettings): Report {
  const options = optionsOf(settings);
  const asOf = options.settlement === undefined ? settings.asOf : (settings.asOf ?? latestDate(left, right));

  return new Reconciler(options).run(left, right, asOf === undefined ? {} : { asOf });
}
