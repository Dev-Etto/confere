import { readFileSync, writeFileSync } from "node:fs";

const ROOT_PACKAGE = new URL("../package.json", import.meta.url);
const CJS_PACKAGE = new URL("../dist/cjs/package.json", import.meta.url);
const ESM_BUILD = "./dist/esm/";

const { imports } = JSON.parse(readFileSync(ROOT_PACKAGE, "utf8"));

/**
 * Marks the CommonJS build as CommonJS. Node resolves `#alias` imports from
 * the nearest package.json, which is this one inside `dist/cjs`, so it maps
 * the same aliases to the CommonJS files.
 */
const cjsImports = Object.fromEntries(
  Object.entries(imports).map(([alias, target]) => [alias, target.replace(ESM_BUILD, "./")]),
);

writeFileSync(CJS_PACKAGE, `${JSON.stringify({ type: "commonjs", imports: cjsImports }, null, 2)}\n`);
