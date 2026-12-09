import type { Break, Match } from "#model";

/**
 * Names of the events a {@link Reconciler} emits during `run`.
 *
 * @example
 * ```ts
 * reconciler.on(ReconcilerEvent.Break, (brk) => logger.warn(brk.reason));
 * ```
 */
export const ReconcilerEvent = {
  /** A rule matched transactions. Payload: the {@link Match}. */
  Match: "match",
  /** A divergence was found. Payload: the {@link Break}. */
  Break: "break",
  /** A stage of the run finished. Payload: {@link ReconcilerProgress}. */
  Progress: "progress",
} as const;

/** One of the values of {@link ReconcilerEvent}. */
export type ReconcilerEvent = (typeof ReconcilerEvent)[keyof typeof ReconcilerEvent];

/**
 * Stages of a run, in order: duplicates, each rule, then the leftovers.
 */
export const ReconcilerStage = {
  /** Duplicates within each source were set aside. */
  Dedupe: "dedupe",
  /** One rule ran; its name is in `rule`. */
  Rule: "rule",
  /** What no rule consumed was classified as missing. */
  Classify: "classify",
} as const;

/** One of the values of {@link ReconcilerStage}. */
export type ReconcilerStage = (typeof ReconcilerStage)[keyof typeof ReconcilerStage];

/**
 * Payload of the `progress` event, emitted once per stage.
 */
export interface ReconcilerProgress {
  /** The stage that just finished. */
  readonly stage: ReconcilerStage;

  /** Name of the rule, when `stage` is `"rule"`. */
  readonly rule?: string;

  /** Stages finished so far, including this one. */
  readonly completed: number;

  /** Stages in this run: one per rule, plus dedupe and classify. */
  readonly total: number;

  /** Matches found so far. */
  readonly matches: number;

  /** Breaks found so far. */
  readonly breaks: number;
}

/**
 * Payload types of each {@link ReconcilerEvent}, for typed listeners.
 */
export interface ReconcilerEvents {
  /** Emitted once per match, right after the rule that produced it. */
  [ReconcilerEvent.Match]: [match: Match<unknown, unknown>];

  /** Emitted once per break, right after the stage that found it. */
  [ReconcilerEvent.Break]: [brk: Break<unknown, unknown>];

  /** Emitted after each stage, once its matches and breaks were emitted. */
  [ReconcilerEvent.Progress]: [progress: ReconcilerProgress];
}
