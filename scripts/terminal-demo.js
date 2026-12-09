import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = join(ROOT, "docs", "assets");
const DEMO = join(ASSETS, "demo");
const CLI = join(ROOT, "dist", "cli", "bin.js");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const FONT_SIZE = 14;
const CHAR_WIDTH = 8.43;
const LINE_HEIGHT = 20;
const PADDING = 24;
const TITLE_BAR = 32;
const MAX_COLUMNS = 110;
const ELLIPSIS = "…";
const RULER = /^[─\s]+$/;
const SCALE = 1.5;
const TYPING_STEPS = 14;
const TYPING_FRAME_S = 0.06;
const PAUSE_S = 0.4;
const LINE_FRAME_S = 0.12;
const HOLD_S = 5;
const COLORS = { background: "#0d1117", text: "#e6edf3", prompt: "#7ee787", dim: "#8b949e", bar: "#161b22" };

const escapeXml = (text) => text.replace(/[<>&"]/g, (char) => `&#${char.charCodeAt(0)};`);

function run(command, args, cwd) {
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    return error.stdout;
  }
}

/** One still frame of the terminal: the command typed up to `typed` characters and the first `shown` lines of output. */
function frameSvg({ title, command, lines, width, height }, typed, shown) {
  const outputLines = lines
    .slice(0, shown)
    .map((line, index) => `<text x="${PADDING}" y="${TITLE_BAR + PADDING + LINE_HEIGHT * (index + 2)}">${escapeXml(line)}</text>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>text { font: ${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${COLORS.text}; white-space: pre; }</style>
  <rect width="${width}" height="${height}" rx="8" fill="${COLORS.background}"/>
  <rect width="${width}" height="${TITLE_BAR}" rx="8" fill="${COLORS.bar}"/>
  <circle cx="20" cy="16" r="6" fill="#ff5f56"/><circle cx="40" cy="16" r="6" fill="#ffbd2e"/><circle cx="60" cy="16" r="6" fill="#27c93f"/>
  <text x="${width / 2}" y="21" text-anchor="middle" style="fill:${COLORS.dim}">${escapeXml(title)}</text>
  <text x="${PADDING}" y="${TITLE_BAR + PADDING + LINE_HEIGHT}"><tspan style="fill:${COLORS.prompt}">$ </tspan>${escapeXml(command.slice(0, typed))}</text>
  ${outputLines}
</svg>
`;
}

/** Long lines are cut to fit; a ruler line is cut clean, text lines end with an ellipsis. */
function fitted(line) {
  if (line.length <= MAX_COLUMNS) {
    return line;
  }

  return RULER.test(line) ? line.slice(0, MAX_COLUMNS) : `${line.slice(0, MAX_COLUMNS - 1)}${ELLIPSIS}`;
}

function terminalOf(title, command, output) {
  const lines = output.trimEnd().split("\n").map(fitted);
  const longest = Math.max(command.length + 2, ...lines.map((line) => line.length));
  const width = Math.ceil(longest * CHAR_WIDTH + PADDING * 2);
  const height = TITLE_BAR + PADDING * 2 + LINE_HEIGHT * (lines.length + 1);
  return { title, command, lines, width, height };
}

/** The frames and how long each one shows: the command typed in steps, a pause, then the output line by line. */
function framesOf(terminal) {
  const { command, lines } = terminal;
  const typing = Array.from({ length: TYPING_STEPS }, (_, step) => ({
    typed: Math.ceil((command.length * (step + 1)) / TYPING_STEPS),
    shown: 0,
    seconds: TYPING_FRAME_S,
  }));
  const output = lines.map((_, index) => ({
    typed: command.length,
    shown: index + 1,
    seconds: index === lines.length - 1 ? HOLD_S : LINE_FRAME_S,
  }));
  return [{ typed: 0, shown: 0, seconds: PAUSE_S }, ...typing, { typed: command.length, shown: 0, seconds: PAUSE_S }, ...output];
}

function screenshot(svgPath, pngPath, terminal) {
  execFileSync(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    `--force-device-scale-factor=${SCALE}`,
    `--window-size=${terminal.width},${terminal.height}`,
    `--screenshot=${pngPath}`,
    `file://${svgPath}`,
  ], { stdio: "ignore" });
}

/** Renders every frame with Chrome and joins them into a GIF with ffmpeg, which every viewer plays the same way. */
function writeGif(file, terminal) {
  const work = mkdtempSync(join(tmpdir(), "confere-demo-"));
  try {
    const frames = framesOf(terminal);
    const list = frames.map((frame, index) => {
      const svg = join(work, `${index}.svg`);
      const png = join(work, `${index}.png`);
      writeFileSync(svg, frameSvg(terminal, frame.typed, frame.shown));
      screenshot(svg, png, terminal);
      return `file '${png}'\nduration ${frame.seconds}`;
    });
    const last = join(work, `${frames.length - 1}.png`);
    writeFileSync(join(work, "frames.txt"), `${list.join("\n")}\nfile '${last}'\n`);
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(work, "frames.txt"),
      "-filter_complex", "split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none",
      "-loop", "0", join(ASSETS, file),
    ]);
    console.log(`wrote docs/assets/${file}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const CLI_DEMOS = [
  { file: "cli-pt-br.gif", args: ["pagamentos.csv", "extrato.csv", "--preset", "pix", "--locale", "pt-BR", "--tolerance", "1"] },
  { file: "cli-en.gif", args: ["payments.csv", "statement.csv", "--currency", "USD", "--locale", "en-US", "--tolerance", "1"] },
];

const EXPLAIN_DEMOS = [
  { file: "explain-en.gif", script: "explain-en.mjs" },
  { file: "explain-pt-br.gif", script: "explain-pt-br.mjs" },
];

for (const demo of CLI_DEMOS) {
  const output = run(process.execPath, [CLI, ...demo.args], DEMO);
  writeGif(demo.file, terminalOf("confere", `npx confere ${demo.args.join(" ")}`, output));
}

for (const demo of EXPLAIN_DEMOS) {
  const output = run(process.execPath, [demo.script], DEMO);
  writeGif(demo.file, terminalOf("explain()", `node ${demo.script}`, output));
}
