export default {
  testEnvironment: 'node',
  // The source is native ES modules, which Node runs without a transform.
  transform: {},
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',
  globalTeardown: '<rootDir>/tests/setup/globalTeardown.js',
  setupFiles: ['<rootDir>/tests/setup/env.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup/database.js'],
  restoreMocks: true,
  testTimeout: 15_000,
  cacheDirectory: '<rootDir>/node_modules/.cache/jest',
  coverageProvider: 'v8',
  coverageDirectory: 'coverage',
  // server.js stays in the report although it runs in a child process that
  // coverage cannot see, so its figure reads lower than what is tested.
  collectCoverageFrom: ['src/**/*.js'],
  coverageThreshold: { global: { statements: 90, branches: 90, functions: 90, lines: 90 } },
};
