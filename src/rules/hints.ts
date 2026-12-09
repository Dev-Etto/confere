import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const EN = {
  contract:
    "Every transaction a rule receives must end up in exactly one of matches, breaks, left or right. " +
    "Build the result with RuleOutcome, which passes on what was not placed, on its own side.",
  malformedResult: (rule: string) =>
    `rule ${JSON.stringify(rule)} did not return { matches, breaks, left, right }, each a list, with left and right lists in every match and break.`,
  contractBroken: (rule: string, side: string) =>
    `rule ${JSON.stringify(rule)} did not place every ${side} transaction it received exactly once, on the ${side} side.`,
  invalidTolerance: (rule: string, toleranceDays: unknown) =>
    `${rule}: "toleranceDays" must be a non-negative integer, got ${String(toleranceDays)}.`,
  invalidNormalize: (rule: string, normalize: unknown) =>
    `${rule}: "normalize" must be a boolean or a function, got ${typeof normalize}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("rules.hints", { en: EN, "pt-BR": PT_BR, es: ES });
