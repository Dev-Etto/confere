import { ReferenceRule } from "#rules";
import { normalizeNossoNumero, normalizePixId } from "./normalize.js";

/**
 * Matches Pix payments by `txid` or end-to-end ID, normalized with
 * {@link normalizePixId}. A {@link ReferenceRule} named `"pix"`.
 */
export class PixRule extends ReferenceRule {
  /** `"pix"`, recorded in matches, breaks and rejections. */
  override readonly name: string = "pix";

  /** Compares ids with {@link normalizePixId}. */
  constructor() {
    super({ normalize: normalizePixId });
  }
}

/**
 * Matches boletos by "nosso número", normalized with
 * {@link normalizeNossoNumero}. A {@link ReferenceRule} named `"boleto"`.
 */
export class BoletoRule extends ReferenceRule {
  /** `"boleto"`, recorded in matches, breaks and rejections. */
  override readonly name: string = "boleto";

  /** Compares numbers with {@link normalizeNossoNumero}. */
  constructor() {
    super({ normalize: normalizeNossoNumero });
  }
}
