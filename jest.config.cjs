module.exports = {
  testEnvironment: "node",
  // Resolve react-dom/server to its Node build in jsdom tests too.
  testEnvironmentOptions: { customExportConditions: ["node", "node-addons"] },
  testMatch: ["**/*.test.{ts,tsx}"],
  testPathIgnorePatterns: ["/node_modules/", "/tests/types/"],
  // Sources use the ".js" specifiers that native ES modules require.
  moduleNameMapper: { "^(\\.{1,2}/.*)\\.js$": "$1" },
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  collectCoverageFrom: ["src/**/*.ts", "!src/**/*.test.ts", "!src/{index,types}.ts"],
  coverageThreshold: {
    global: { statements: 95, branches: 95, functions: 95, lines: 95 },
  },
};
