import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { AmountDateRule, calendars, PayoutRule, Reconciler, ReferenceRule } from "confere";
import type {
  AmountDateRuleOptions,
  DuplicateOptions,
  PayoutFeeOptions,
  ReferenceRuleOptions,
  Report,
  Rule,
  Txn,
} from "confere";

interface PayoutSpec {
  readonly type: "payout";
  readonly byPayoutId?: boolean;
  readonly settlementDays?: number;
  readonly toleranceDays?: number;
  readonly fee?: PayoutFeeOptions;
  readonly maxGroupSize?: number;
}

type RuleSpec =
  | ({ readonly type: "reference" } & ReferenceRuleOptions)
  | ({ readonly type: "amount-date" } & AmountDateRuleOptions)
  | PayoutSpec;

interface Scenario {
  readonly description: string;
  readonly rules: readonly RuleSpec[];
  readonly duplicates?: DuplicateOptions;
  readonly left: readonly Txn[];
  readonly right: readonly Txn[];
}

const GOLDEN_DIR = new URL("../../test/golden/", import.meta.url);
const SHOULD_UPDATE = process.env.UPDATE_GOLDEN === "1";
const JSON_INDENT = 2;

const scenarioNames = readdirSync(GOLDEN_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const fileOf = (name: string, file: string) => new URL(`${name}/${file}`, GOLDEN_DIR);

const payoutId = {
  left: (txn: Txn) => (txn.original as { payoutId?: string } | undefined)?.payoutId,
  right: (txn: Txn) => txn.reference,
};

const toPayoutRule = ({ byPayoutId, settlementDays, ...options }: PayoutSpec): Rule =>
  new PayoutRule({
    ...options,
    ...(byPayoutId === true ? { payoutId } : {}),
    ...(settlementDays === undefined ? {} : { settlement: { calendar: calendars.br(), days: settlementDays } }),
  });

const RULE_BUILDERS: { readonly [Type in RuleSpec["type"]]: (spec: Extract<RuleSpec, { type: Type }>) => Rule } = {
  reference: (spec) => new ReferenceRule(spec),
  "amount-date": (spec) => new AmountDateRule(spec),
  payout: toPayoutRule,
};

const toRule = (spec: RuleSpec): Rule => (RULE_BUILDERS[spec.type] as (spec: RuleSpec) => Rule)(spec);

const serialize = (report: Report<unknown, unknown>) => `${JSON.stringify(report, null, JSON_INDENT)}\n`;

function run(scenario: Scenario): Report<unknown, unknown> {
  const reconciler = new Reconciler({
    rules: scenario.rules.map(toRule),
    ...(scenario.duplicates === undefined ? {} : { duplicates: scenario.duplicates }),
  });

  return reconciler.run(scenario.left, scenario.right);
}

describe("golden files", () => {
  it("has scenarios to check", () => {
    expect(scenarioNames.length).toBeGreaterThan(0);
  });

  it.each(scenarioNames)("%s matches its saved report", (name) => {
    const scenario = JSON.parse(readFileSync(fileOf(name, "input.json"), "utf8")) as Scenario;
    const actual = serialize(run(scenario));

    if (SHOULD_UPDATE) {
      writeFileSync(fileOf(name, "report.json"), actual);
    }

    expect(actual).toBe(readFileSync(fileOf(name, "report.json"), "utf8"));
  });
});
