import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { AmountDateRule, Reconciler, ReferenceRule } from "confere";
import type { AmountDateRuleOptions, DuplicateOptions, ReferenceRuleOptions, Report, Rule, Txn } from "confere";

type RuleSpec =
  | ({ readonly type: "reference" } & ReferenceRuleOptions)
  | ({ readonly type: "amount-date" } & AmountDateRuleOptions);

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

const toRule = (spec: RuleSpec): Rule =>
  spec.type === "reference" ? new ReferenceRule(spec) : new AmountDateRule(spec);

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
