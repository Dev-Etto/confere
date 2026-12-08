import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";

const EN = {
  contract:
    "Every transaction a rule receives must end up in exactly one of matches, breaks, left or right. " +
    "Track consumed transactions in a Set and filter the input with it.",
  contractBroken: (rule: string, received: number, placed: number, distinct: number) =>
    `rule ${JSON.stringify(rule)} received ${received} transactions but returned ${placed} (${distinct} distinct).`,
  invalidTolerance: (rule: string, toleranceDays: unknown) =>
    `${rule}: "toleranceDays" must be a non-negative integer, got ${String(toleranceDays)}.`,
  invalidNormalize: (rule: string, normalize: unknown) =>
    `${rule}: "normalize" must be a boolean or a function, got ${typeof normalize}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("rules.hints", { en: EN, "pt-BR": PT_BR });
