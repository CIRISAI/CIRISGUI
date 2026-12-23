const nextJest = require('next/jest');

// next/jest compiles TypeScript with the same SWC setup the app is built with.
const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: ['/node_modules/', '/.next/'],
});
