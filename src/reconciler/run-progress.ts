import type { EventEmitter } from "node:events";
import type { Break, Match } from "#model";
import { ReconcilerEvent, ReconcilerStage } from "./events.js";
import type { ReconcilerEvents, ReconcilerProgress } from "./events.js";

/** Dedupe and classify run once per run, around the rules. */
const FIXED_STAGES = 2;

/**
 * Counts one run and emits its events. The counts are updated before any
 * listener is called, so a listener that throws never sees, or leaves, a
 * half-counted stage.
 */
export class RunProgress {
  readonly #emitter: EventEmitter<ReconcilerEvents>;
  readonly #total: number;
  #completed = 0;
  #matches = 0;
  #breaks = 0;

  /** `ruleCount` sets the total: one stage per rule, plus dedupe and classify. */
  constructor(emitter: EventEmitter<ReconcilerEvents>, ruleCount: number) {
    this.#emitter = emitter;
    this.#total = ruleCount + FIXED_STAGES;
  }

  /** Duplicates were set aside as breaks. */
  deduped(breaks: readonly Break<unknown, unknown>[]): void {
    this.#finish({ stage: ReconcilerStage.Dedupe }, [], breaks);
  }

  /** A rule ran and passed the contract check. */
  ruled(rule: string, matches: readonly Match<unknown, unknown>[], breaks: readonly Break<unknown, unknown>[]): void {
    this.#finish({ stage: ReconcilerStage.Rule, rule }, matches, breaks);
  }

  /** The leftovers became missing breaks. */
  classified(breaks: readonly Break<unknown, unknown>[]): void {
    this.#finish({ stage: ReconcilerStage.Classify }, [], breaks);
  }

  #finish(
    step: Pick<ReconcilerProgress, "stage" | "rule">,
    matches: readonly Match<unknown, unknown>[],
    breaks: readonly Break<unknown, unknown>[],
  ): void {
    this.#completed += 1;
    this.#matches += matches.length;
    this.#breaks += breaks.length;

    const progress: ReconcilerProgress = {
      ...step,
      completed: this.#completed,
      total: this.#total,
      matches: this.#matches,
      breaks: this.#breaks,
    };

    this.#emitMatches(matches);
    this.#emitBreaks(breaks);
    this.#emitter.emit(ReconcilerEvent.Progress, progress);
  }


  /** With no listener, a large run skips one call per match. */
  #emitMatches(matches: readonly Match<unknown, unknown>[]): void {
    if (this.#emitter.listenerCount(ReconcilerEvent.Match) === 0) {
      return;
    }

    for (const match of matches) {
      this.#emitter.emit(ReconcilerEvent.Match, match);
    }
  }

  /** With no listener, a large run skips one call per break. */
  #emitBreaks(breaks: readonly Break<unknown, unknown>[]): void {
    if (this.#emitter.listenerCount(ReconcilerEvent.Break) === 0) {
      return;
    }

    for (const brk of breaks) {
      this.#emitter.emit(ReconcilerEvent.Break, brk);
    }
  }
}
