/** @type {import('jest').Config} */
export default {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  extensionsToTreatAsEsm: [".ts"],
  collectCoverage: true,
  collectCoverageFrom: ["src/**/*.ts", "!src/**/*.test.ts"],
  coverageReporters: ["text", "lcov"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "^#(calendars|dates|dedupe|errors|explain|model|money|output|reconciler|records|rules|validation)$":
      "<rootDir>/src/$1/index.ts",
    "^confere$": "<rootDir>/src/index.ts",
    "^confere/br$": "<rootDir>/src/br/index.ts",
    "^confere/csv$": "<rootDir>/src/csv/index.ts",
    "^confere/ofx$": "<rootDir>/src/ofx/index.ts",
  },
  transform: {
    "^.+\\.ts$": ["ts-jest", { useESM: true }],
  },
};
