const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const customConfig = {
  testEnvironment: 'jest-environment-jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testMatch: ['**/__tests__/**/*.test.{js,jsx,ts,tsx}'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  // Modules critiques (CDC §13) : ajouter ici chaque nouveau module (matching, chat, RGPD…).
  // Les pages catalogue/admin, appelées à être remplacées, ne sont pas mesurées.
  collectCoverageFrom: [
    'context/**/*.{js,jsx,ts,tsx}',
    'lib/**/*.ts',
    'app/dashboard/**/*.tsx',
    'app/voyages/**/*.tsx',
    'app/contacts/**/*.tsx',
    'app/chat/**/*.tsx',
    'app/parametres/**/*.tsx',
    'app/admin/moderation/**/*.tsx',
    'app/onboarding/**/*.tsx',
    'app/mot-de-passe-oublie/**/*.tsx',
    'app/reinitialisation/**/*.tsx',
    'app/verification-email/**/*.tsx',
    'components/**/*.{js,jsx,ts,tsx}',
    'app/api/**/*.ts',
    'app/login/**/*.tsx',
    'app/register/**/*.tsx',
    '!**/*.d.ts',
    '!**/node_modules/**',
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
};

module.exports = createJestConfig(customConfig);
