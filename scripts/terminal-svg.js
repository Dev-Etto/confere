import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = join(ROOT, "docs", "assets");
const CLI = join(ROOT, "dist", "esm", "cli", "bin.js");

const FONT_SIZE = 14;
const CHAR_WIDTH = 8.43;
const LINE_HEIGHT = 20;
const PADDING = 24;
const TITLE_BAR = 32;
const TYPING_MS = 1400;
const LINE_DELAY_MS = 90;
const PAUSE_MS = 300;
const MAX_COLUMNS = 110;
const ELLIPSIS = "…";
const COLORS = { background: "#0d1117", text: "#e6edf3", prompt: "#7ee787", dim: "#8b949e", bar: "#161b22" };

const escapeXml = (text) => text.replace(/[<>&"]/g, (char) => `&#${char.charCodeAt(0)};`);

function run(command, args, cwd) {
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    return error.stdout;
  }
}

/** A terminal window where the command is typed, then its output appears line by line. */
function terminalSvg(title, command, output) {
  const lines = output
    .trimEnd()
    .split("\n")
    .map((line) => (line.length > MAX_COLUMNS ? `${line.slice(0, MAX_COLUMNS - 1)}${ELLIPSIS}` : line));
  const longest = Math.max(command.length + 2, ...lines.map((line) => line.length));
  const width = Math.ceil(longest * CHAR_WIDTH + PADDING * 2);
  const height = TITLE_BAR + PADDING * 2 + LINE_HEIGHT * (lines.length + 1);
  const typed = Math.ceil((command.length + 2) * CHAR_WIDTH);
  const outputLines = lines
    .map((line, index) => {
      const delay = TYPING_MS + PAUSE_MS + index * LINE_DELAY_MS;
      const y = TITLE_BAR + PADDING + LINE_HEIGHT * (index + 2);
      return `<text x="${PADDING}" y="${y}" class="out" style="animation-delay:${delay}ms">${escapeXml(line)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
    text { font: ${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${COLORS.text}; white-space: pre; }
    .prompt { fill: ${COLORS.prompt}; }
    .out { opacity: 0; animation: show 0.01s linear forwards; }
    #typing { animation: type ${TYPING_MS}ms steps(${command.length + 2}) forwards; }
    @keyframes show { to { opacity: 1; } }
    @keyframes type { from { width: 0; } to { width: ${typed}px; } }
  </style>
  <defs><clipPath id="clip"><rect id="typing" x="${PADDING}" y="${TITLE_BAR}" width="0" height="${LINE_HEIGHT * 2}"/></clipPath></defs>
  <rect width="${width}" height="${height}" rx="8" fill="${COLORS.background}"/>
  <rect width="${width}" height="${TITLE_BAR}" rx="8" fill="${COLORS.bar}"/>
  <circle cx="20" cy="16" r="6" fill="#ff5f56"/><circle cx="40" cy="16" r="6" fill="#ffbd2e"/><circle cx="60" cy="16" r="6" fill="#27c93f"/>
  <text x="${width / 2}" y="21" text-anchor="middle" style="fill:${COLORS.dim}">${escapeXml(title)}</text>
  <g clip-path="url(#clip)"><text x="${PADDING}" y="${TITLE_BAR + PADDING + LINE_HEIGHT}"><tspan class="prompt">$ </tspan>${escapeXml(command)}</text></g>
  ${outputLines}
</svg>
`;
}

const DEMOS = [
  { file: "cli-pt-br.svg", dir: "demo", args: ["pagamentos.csv", "extrato.csv", "--preset", "pix", "--tolerance", "1", "--as-of", "2026-12-05"] },
  { file: "cli-en.svg", dir: "demo", args: ["payments.csv", "statement.csv", "--currency", "USD", "--locale", "en-US", "--tolerance", "1"] },
];

for (const demo of DEMOS) {
  const cwd = join(ASSETS, demo.dir);
  const output = run(process.execPath, [CLI, ...demo.args], cwd);
  writeFileSync(join(ASSETS, demo.file), terminalSvg("confere", `npx confere ${demo.args.join(" ")}`, output));
  console.log(`wrote docs/assets/${demo.file}`);
}

const EXPLAIN_DEMOS = [
  { file: "explain-en.svg", script: "explain-en.mjs" },
  { file: "explain-pt-br.svg", script: "explain-pt-br.mjs" },
];

for (const demo of EXPLAIN_DEMOS) {
  const cwd = join(ASSETS, "demo");
  const output = run(process.execPath, [demo.script], cwd);
  writeFileSync(join(ASSETS, demo.file), terminalSvg("explain()", `node ${demo.script}`, output));
  console.log(`wrote docs/assets/${demo.file}`);
}
