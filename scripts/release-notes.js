import { readFileSync } from "node:fs";

const CHANGELOG = new URL("../CHANGELOG.md", import.meta.url);
const VERSION_HEADING = /^## /m;

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const sections = readFileSync(CHANGELOG, "utf8").split(VERSION_HEADING);
const section = sections.find((text) => text.startsWith(`${version}\n`));

if (section === undefined) {
  throw new Error(`CHANGELOG.md has no section for ${version}. Run npm run release:version first.`);
}

process.stdout.write(section.slice(version.length).trim() + "\n");
