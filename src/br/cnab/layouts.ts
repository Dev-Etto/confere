import type { CnabLayout } from "./layout.js";

/**
 * FEBRABAN CNAB 240 "cobrança" return file, segments T and U. The position of
 * every field is the FEBRABAN standard; `nossoNumero` is the whole
 * "identificação do título no banco" field, which some banks fill with the
 * carteira or a check digit too.
 */
const febraban240: CnabLayout = {
  name: "febraban-240",
  format: 240,
  banks: ["001", "033", "104", "237", "341", "748", "756"],
  segments: [
    {
      match: { 8: "3", 14: "T" },
      fields: {
        occurrence: [16, 17],
        nossoNumero: [38, 57],
        seuNumero: [59, 73],
        dueDate: [74, 81],
        faceAmount: [82, 96],
        companyReference: [106, 130],
        payerDocument: [134, 148],
        payerName: [149, 188],
        feeAmount: [199, 213],
        reasons: [214, 223],
      },
    },
    {
      match: { 8: "3", 14: "U" },
      fields: {
        interestAmount: [18, 32],
        discountAmount: [33, 47],
        rebateAmount: [48, 62],
        paidAmount: [78, 92],
        netAmount: [93, 107],
        occurrenceDate: [138, 145],
        creditDate: [146, 153],
      },
    },
  ],
  settled: ["06", "17"],
};

/** Itaú CNAB 400 "cobrança" return file. Itaú sends no net amount. */
const itau400: CnabLayout = {
  name: "itau-400",
  format: 400,
  banks: ["341"],
  segments: [
    {
      match: { 1: "1" },
      fields: {
        companyReference: [38, 62],
        nossoNumero: [63, 70],
        occurrence: [109, 110],
        occurrenceDate: [111, 116],
        seuNumero: [117, 126],
        dueDate: [147, 152],
        faceAmount: [153, 165],
        feeAmount: [176, 188],
        rebateAmount: [228, 240],
        discountAmount: [241, 253],
        paidAmount: [254, 266],
        interestAmount: [267, 279],
        creditDate: [296, 301],
        payerName: [325, 354],
        reasons: [378, 385],
      },
    },
  ],
  settled: ["06", "07", "08"],
};

/** Bradesco CNAB 400 "cobrança" return file. `nossoNumero` has 11 digits, without its check digit. */
const bradesco400: CnabLayout = {
  name: "bradesco-400",
  format: 400,
  banks: ["237"],
  segments: [
    {
      match: { 1: "1" },
      fields: {
        companyReference: [38, 62],
        nossoNumero: [71, 81],
        occurrence: [109, 110],
        occurrenceDate: [111, 116],
        seuNumero: [117, 126],
        dueDate: [147, 152],
        faceAmount: [153, 165],
        feeAmount: [176, 188],
        rebateAmount: [228, 240],
        discountAmount: [241, 253],
        paidAmount: [254, 266],
        interestAmount: [267, 279],
        creditDate: [296, 301],
        reasons: [319, 328],
      },
    },
  ],
  settled: ["06", "15", "17"],
};

/**
 * Santander CNAB 400 "cobrança" return file. `nossoNumero` has 8 digits: 7 of
 * the number and its check digit.
 */
const santander400: CnabLayout = {
  name: "santander-400",
  format: 400,
  banks: ["033"],
  segments: [
    {
      match: { 1: "1" },
      fields: {
        companyReference: [38, 62],
        nossoNumero: [63, 70],
        occurrence: [109, 110],
        occurrenceDate: [111, 116],
        seuNumero: [117, 126],
        reasons: [137, 145],
        dueDate: [147, 152],
        faceAmount: [153, 165],
        feeAmount: [176, 188],
        rebateAmount: [228, 240],
        discountAmount: [241, 253],
        paidAmount: [254, 266],
        interestAmount: [267, 279],
        creditDate: [296, 301],
        payerName: [302, 337],
      },
    },
  ],
  settled: ["06", "07", "08", "15", "17"],
};

/**
 * The layouts confere ships, tried after the ones given in the options.
 * Spread one to read another bank with the same positions.
 *
 * @example
 * ```ts
 * parseCnab(file, { layouts: [{ ...cnabLayouts.febraban240, name: "inter-240", banks: ["077"] }] });
 * ```
 */
export const cnabLayouts = Object.freeze({ febraban240, itau400, bradesco400, santander400 });

export const BUILT_IN_LAYOUTS: readonly CnabLayout[] = Object.values(cnabLayouts);
