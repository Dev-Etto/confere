/** @type {import('jest').Config} */
export default {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  extensionsToTreatAsEsm: [".ts"],
  collectCoverage: true,
  collectCoverageFrom: ["src/**/*.ts", "!src/**/*.test.ts", "!src/cli/bin.ts", "!src/jest.setup.ts", "!src/acceptance/**"],
  setupFilesAfterEnv: ["<rootDir>/src/jest.setup.ts"],
  coverageReporters: ["text", "lcov"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
    "^#(br|calendars|csv|dates|dedupe|encoding|errors|explain|i18n|model|money|ofx|output|reconciler|records|rules|validation)$":
      "<rootDir>/src/$1/index.ts",
    "^confere$": "<rootDir>/src/index.ts",
    "^confere/br$": "<rootDir>/src/br/index.ts",
    "^confere/csv$": "<rootDir>/src/csv/index.ts",
    "^confere/ofx$": "<rootDir>/src/ofx/index.ts",
    "^confere/cli$": "<rootDir>/src/cli/index.ts",
    "^confere/testing$": "<rootDir>/src/testing/index.ts",
  },
  transform: {
    "^.+\\.ts$": ["ts-jest", { useESM: true }],
  },
};
