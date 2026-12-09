/**
 * Brazil: Pix and boleto presets, `toMinor`/`formatMoney` in BRL, reference normalizers and CNAB 240/400 return files.
 *
 * @module confere/br
 */
export { cnabLayouts, fromCnab, parseCnab } from "./cnab/index.js";
export type {
  CnabDateField,
  CnabEncoding,
  CnabFieldName,
  CnabFields,
  CnabFormat,
  CnabLayout,
  CnabMoneyField,
  CnabOptions,
  CnabPosition,
  CnabRecord,
  CnabSegment,
  CnabTextField,
  FromCnabOptions,
} from "./cnab/index.js";
export { formatMoney, toMinor } from "./money.js";
export { normalizeNossoNumero, normalizePixId } from "./normalize.js";
export { presets } from "./presets.js";
export type { PixPresetOptions, PresetFee, PresetOptions } from "./presets.js";
export { BoletoRule, PixRule } from "./rules.js";
