/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  maxWorkers: 3, // chaque suite démarre un MongoDB : au-delà, ils n'arrivent plus à démarrer à temps
  testMatch: ['**/__tests__/**/*.test.js'],
  setupFiles: ['./jest.env.js'],
  setupFilesAfterEnv: ['./jest.setup.js'],
  collectCoverageFrom: [
    '**/*.js',
    '!**/node_modules/**',
    '!**/coverage/**',
    '!jest.config.js',
    '!index.js',
    '!scripts/**',
    '!db/**', // connexion et scripts d'outillage (seed, migration)
  ],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      lines: 70,
      branches: 70,
      functions: 70,
      statements: 70,
    },
  },
  coverageReporters: ['text', 'lcov', 'html'],
  verbose: true,
  forceExit: true,
};
