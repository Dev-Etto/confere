import { readFileSync, writeFileSync } from "node:fs";

const PACKAGE = new URL("../package.json", import.meta.url);
const INDEX = new URL("../src/index.ts", import.meta.url);
const VERSION_LINE = /export const VERSION: string = "[^"]*";/;

const { version } = JSON.parse(readFileSync(PACKAGE, "utf8"));
const index = readFileSync(INDEX, "utf8");

if (!VERSION_LINE.test(index)) {
  throw new Error("src/index.ts has no VERSION line to update.");
}

writeFileSync(INDEX, index.replace(VERSION_LINE, `export const VERSION: string = "${version}";`));
console.log(`VERSION is now ${version}.`);
