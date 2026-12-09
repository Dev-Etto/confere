import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Extractor, ExtractorConfig, ExtractorLogLevel } from "@microsoft/api-extractor";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const UPDATE = process.argv.includes("--update");

const ENTRY_POINTS = [
  { report: "confere", types: "index" },
  { report: "confere-br", types: "br/index" },
  { report: "confere-csv", types: "csv/index" },
  { report: "confere-ofx", types: "ofx/index" },
  { report: "confere-cli", types: "cli/index" },
  { report: "confere-testing", types: "testing/index" },
];

const MESSAGES = {
  compilerMessageReporting: { default: { logLevel: ExtractorLogLevel.Warning } },
  extractorMessageReporting: {
    default: { logLevel: ExtractorLogLevel.Warning, addToApiReportFile: false },
    "ae-missing-release-tag": { logLevel: ExtractorLogLevel.None },
    "ae-forgotten-export": { logLevel: ExtractorLogLevel.None },
    "ae-unresolved-link": { logLevel: ExtractorLogLevel.None },
    "ae-undocumented": { logLevel: ExtractorLogLevel.None },
  },
  tsdocMessageReporting: { default: { logLevel: ExtractorLogLevel.None } },
};

function configOf({ report, types }) {
  return ExtractorConfig.prepare({
    configObject: {
      projectFolder: ROOT,
      newlineKind: "lf",
      mainEntryPointFilePath: `<projectFolder>/dist/esm/${types}.d.ts`,
      compiler: {
        overrideTsconfig: {
          compilerOptions: { module: "NodeNext", moduleResolution: "NodeNext", skipLibCheck: true, types: ["node"] },
          files: [`dist/esm/${types}.d.ts`],
        },
      },
      apiReport: {
        enabled: true,
        reportFileName: report,
        reportFolder: "<projectFolder>/api/",
        reportTempFolder: "<projectFolder>/temp/api/",
      },
      docModel: { enabled: false },
      dtsRollup: { enabled: false },
      tsdocMetadata: { enabled: false },
      messages: MESSAGES,
    },
    configObjectFullPath: undefined,
    packageJsonFullPath: `${ROOT}package.json`,
  });
}

mkdirSync(`${ROOT}api`, { recursive: true });

const failed = ENTRY_POINTS.filter((entry) => {
  const result = Extractor.invoke(configOf(entry), { localBuild: UPDATE, showVerboseMessages: false });
  return !result.succeeded || result.warningCount > 0;
});

if (failed.length > 0) {
  console.error(
    `\nThe public API changed in: ${failed.map((entry) => entry.report).join(", ")}.\n` +
      "If the change is intended, run `npm run api:update` and commit the reports in api/.",
  );
  process.exitCode = 1;
}
