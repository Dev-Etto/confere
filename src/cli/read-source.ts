import { decodeText } from "#encoding";
import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { fromCsv } from "#csv";
import type { Txn } from "#model";
import { fromOfx } from "#ofx";
import { assertValidTxns } from "#validation";
import type { CliSourceConfig } from "./config.js";
import { CsvMapping } from "./csv-mapping.js";
import { TEXTS } from "./texts.js";

/** A file to read and how to read it. */
export interface SourceSettings extends CliSourceConfig {
  readonly path: string;
}

type Reader = (content: Buffer, settings: SourceSettings, source: string) => Txn<unknown>[];

const readCsv: Reader = (content, settings, source) =>
  fromCsv(content, new CsvMapping(settings).toMapping(), { ...settings.csv, source });

const readOfx: Reader = (content, _settings, source) => fromOfx(content, { source });

const readJson: Reader = (content, settings, source) => {
  const items: unknown = JSON.parse(decodeText(content, "utf-8"));
  if (!Array.isArray(items)) {
    throw new Error(TEXTS.notAnArray(settings.path));
  }

  const named = settings.source;
  const txns = items.map((item: object) => (named === undefined ? { source, ...item } : { ...item, source: named }) as Txn<unknown>);
  assertValidTxns(txns);
  return txns;
};

const READERS: Readonly<Record<string, Reader>> = { ".csv": readCsv, ".ofx": readOfx, ".json": readJson };

/** Reads a `.csv`, `.ofx` or `.json` file into transactions, by its extension. */
export function readSource(settings: SourceSettings): Txn<unknown>[] {
  const extension = extname(settings.path);
  const reader = READERS[extension.toLowerCase()];
  if (reader === undefined) {
    throw new Error(TEXTS.unsupportedFile(settings.path));
  }

  const source = settings.source ?? basename(settings.path, extension);
  return reader(readFileSync(settings.path), settings, source);
}
