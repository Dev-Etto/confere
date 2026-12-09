import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const ADD_A_BANK = "https://github.com/Dev-Etto/confere/blob/main/docs/cnab.md#how-to-add-a-bank";

const EN = {
  invalidEncoding: (encoding: unknown) =>
    `parseCnab: encoding must be "latin1" or "utf-8", got ${JSON.stringify(encoding)}.`,
  invalidLayouts: "parseCnab: layouts must be a list of CNAB layouts.",
  invalidLayout: (index: number, problem: string) => `parseCnab: layouts[${index}] ${problem}`,
  layoutName: "must have a name.",
  layoutFormat: (format: unknown) => `format must be 240 or 400, got ${JSON.stringify(format)}.`,
  layoutBanks: "banks must be a list of three-digit bank codes, e.g. [\"341\"].",
  layoutSettled: "settled must be a list of occurrence codes, e.g. [\"06\"].",
  layoutSegments: "segments must be a non-empty list of { match, fields }.",
  layoutMatch: (segment: number) => `segments[${segment}].match must map positions to text, e.g. { 8: "3", 14: "T" }.`,
  layoutField: (segment: number, field: string) =>
    `segments[${segment}].fields.${field} is not a field confere reads. See the CnabFieldName type.`,
  layoutPosition: (segment: number, field: string, format: number) =>
    `segments[${segment}].fields.${field} must be [start, end], with 1 <= start <= end <= ${format}.`,
  layoutDate: (segment: number, field: string) =>
    `segments[${segment}].fields.${field} must have 8 positions (DDMMYYYY) or 6 (DDMMYY).`,
  layoutRequired: (field: string) => `has no ${field} field in any segment.`,
  invalidReference: "fromCnab: reference must be a function, e.g. (record) => record.seuNumero.",
  empty: "the CNAB file is empty.",
  emptyHint: "Check that the file was downloaded whole from the bank.",
  lineWidth: (line: number, width: number) => `line ${line} has ${width} characters, but CNAB lines have 240 or 400.`,
  lineWidthHint: "Check that this is a CNAB return file. A UTF-8 file with accents needs { encoding: \"utf-8\" }.",
  otherWidth: (line: number, width: number, format: number) =>
    `line ${line} has ${width} characters, but the file is CNAB ${format}.`,
  otherWidthHint: "Every line of a CNAB file has the same width. The file may be cut or edited by hand.",
  notReturnHeader: (format: number) => `line 1 is not the header of a CNAB ${format} return file ("retorno").`,
  notReturnHeaderHint: "A remessa file (sent to the bank) has no payments: read the return file the bank sends back.",
  unknownBank: (bank: string, format: number, names: readonly string[]) =>
    `no CNAB ${format} layout reads bank ${JSON.stringify(bank)}. Layouts for CNAB ${format}: ${names.join(", ")}.`,
  unknownBankHint: `Pass a layout for the bank in { layouts }. See ${ADD_A_BANK}`,
  orphanSegment: (line: number, layout: string) =>
    `line ${line} continues a record, but no record of layout ${layout} started before it.`,
  orphanSegmentHint: "In CNAB 240 each segment U comes right after its segment T. The file may be cut or out of order.",
  invalidMoney: (line: number, field: string, value: string) =>
    `line ${line}: ${field} ${JSON.stringify(value)} is not an amount.`,
  invalidMoneyHint: "CNAB amounts are digits with two implied decimals, e.g. 000000000012345 for 123,45.",
  invalidDate: (line: number, field: string, value: string) => `line ${line}: ${field} ${JSON.stringify(value)} is not a date.`,
  invalidDateHint: "CNAB dates are DDMMYYYY or DDMMYY, e.g. 01122026 or 011226; zeros mean no date.",
  noPaidAmount: (line: number) => `line ${line}: the boleto is settled, but the record has no paid amount.`,
  noPaidAmountHint: "Check the occurrence code and that the layout reads paidAmount.",
  noDate: (line: number) => `line ${line}: the boleto is settled, but the record has no credit or occurrence date.`,
  noDateHint: "Check that the layout reads creditDate or occurrenceDate.",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("br.cnab", { en: EN, "pt-BR": PT_BR, es: ES });
