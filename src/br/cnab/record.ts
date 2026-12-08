import type { CnabFormat } from "./layout.js";

/**
 * One boleto of a CNAB return file: a detail line, or the segments T and U
 * together in CNAB 240. Amounts are in centavos and dates are `YYYY-MM-DD`.
 * A field the layout does not read, or that the bank left blank (or zeros,
 * for dates), is left out.
 */
export interface CnabRecord {
  /** Line of the file the record starts on, counted from 1. */
  readonly line: number;

  /** Code of the bank, from the header of the file, e.g. `"341"`. */
  readonly bank: string;

  /** Width of the lines of the file. */
  readonly format: CnabFormat;

  /** Name of the layout that read the record, e.g. `"itau-400"`. */
  readonly layout: string;

  /** Occurrence code ("código de ocorrência" or "de movimento"), e.g. `"06"` for a payment. */
  readonly occurrence: string;

  /** Whether the occurrence is one of the layout's payment codes ("título liquidado"). */
  readonly settled: boolean;

  /** "Nosso número", the bank's id of the boleto, as written in the file (trimmed). Empty when blank. */
  readonly nossoNumero: string;

  /** "Seu número", the document number given by the company. */
  readonly seuNumero?: string;

  /** The company's own id of the boleto ("uso da empresa", "nº de controle do participante"). */
  readonly companyReference?: string;

  /** Name of the payer ("sacado", "pagador"). */
  readonly payerName?: string;

  /** CPF or CNPJ of the payer, as written in the file. */
  readonly payerDocument?: string;

  /** Reasons for the occurrence (e.g. rejection codes), as written in the file. */
  readonly reasons?: string;

  /** Due date ("vencimento"). */
  readonly dueDate?: string;

  /** Date of the occurrence, e.g. the day the boleto was paid. */
  readonly occurrenceDate?: string;

  /** Date the money is credited to the account ("data do crédito"). */
  readonly creditDate?: string;

  /** Face value of the boleto ("valor nominal", "valor do título"). */
  readonly faceAmount?: number;

  /** Amount the payer paid ("valor pago"). */
  readonly paidAmount?: number;

  /** Amount credited to the account ("valor líquido"). */
  readonly netAmount?: number;

  /** Bank fee ("tarifa", "despesas de cobrança"). */
  readonly feeAmount?: number;

  /** Interest and fines paid ("juros", "multa", "mora"). */
  readonly interestAmount?: number;

  /** Discount given ("desconto"). */
  readonly discountAmount?: number;

  /** Rebate given ("abatimento"). */
  readonly rebateAmount?: number;
}
