import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const EXAMPLES = join(ROOT, "examples");
const PLAYGROUND = join(EXAMPLES, "playground");
const TYPESCRIPT_ENTRY = "index.ts";
const PLAYGROUND_ENTRY = "index.js";
const STRIP_TYPES = ["--experimental-strip-types", "--no-warnings=ExperimentalWarning"];

/** Runs one example and tells whether it exited cleanly; its own assertions decide. */
function run(name, cwd, args) {
  console.log(`\n▶ example ${name}\n`);
  const { status } = spawnSync(process.execPath, args, { cwd, stdio: "inherit" });
  const passed = status === 0;
  console.log(passed ? `\n✓ example ${name} passed` : `\n✗ example ${name} failed with exit code ${status}`);
  return passed;
}

/**
 * The playground depends on `confere` from npm, for StackBlitz. Here it gets
 * a link to this checkout instead, so it runs against the code being tested.
 */
function runPlayground() {
  const modules = join(PLAYGROUND, "node_modules");
  rmSync(modules, { recursive: true, force: true });
  mkdirSync(modules);
  symlinkSync(ROOT, join(modules, "confere"), "dir");

  try {
    return run("playground", PLAYGROUND, [PLAYGROUND_ENTRY]);
  } finally {
    rmSync(modules, { recursive: true, force: true });
  }
}

const recipes = readdirSync(EXAMPLES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(EXAMPLES, entry.name, TYPESCRIPT_ENTRY)))
  .map((entry) => entry.name)
  .sort();

const results = recipes.map((name) => run(name, join(EXAMPLES, name), [...STRIP_TYPES, TYPESCRIPT_ENTRY]));
results.push(runPlayground());

const failed = results.filter((passed) => !passed).length;
console.log(`\n${results.length - failed} of ${results.length} examples passed`);
process.exitCode = failed === 0 ? 0 : 1;
