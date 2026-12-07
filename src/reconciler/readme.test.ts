import { readFileSync } from "node:fs";
import { confere, explain } from "confere";

const README_FILES = ["README.md", "README.pt-BR.md"];
const FIRST_TS_BLOCK = /```ts\n(?<code>.*?)```/s;
const IMPORT_LINE = /^import .*$/m;
const VALUE_LINE = /^(?<expression>[^/\n]+); \/\/ (?<expected>.+)$/gm;
const TEXT_LINE = /^(?<expression>[^/\n]+);\n(?<comments>(?:\/\/ .*\n)+)/gm;
const COMMENT_PREFIX = /^\/\/ /gm;

interface Example {
  readonly run: (expression: string) => unknown;
  readonly code: string;
}

function exampleOf(file: string): Example {
  const readme = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
  const code = FIRST_TS_BLOCK.exec(readme)?.groups?.code ?? "";
  const body = code.replace(IMPORT_LINE, "");
  const run = (expression: string): unknown =>
    new Function("confere", "explain", `${body}\nreturn (${expression});`)(confere, explain);

  return { run, code };
}

const valueOf = (literal: string): unknown => new Function(`return (${literal});`)();

describe.each(README_FILES)("%s quick example", (file) => {
  const example = exampleOf(file);

  it("has a quick example", () => {
    expect(example.code).toContain("confere(");
  });

  it("gives the values written in its comments", () => {
    const lines = [...example.code.matchAll(VALUE_LINE)];

    expect(lines.length).toBeGreaterThan(0);
    for (const { groups } of lines) {
      expect(example.run(groups?.expression ?? "")).toEqual(valueOf(groups?.expected ?? ""));
    }
  });

  it("prints the explanation written in its comments", () => {
    const [block] = [...example.code.matchAll(TEXT_LINE)];
    const expected = block?.groups?.comments?.replace(COMMENT_PREFIX, "").trimEnd();

    expect(example.run(block?.groups?.expression ?? "")).toBe(expected);
  });
});
