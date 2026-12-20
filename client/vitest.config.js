import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// A fixed zone away from UTC, so a mix-up between local and UTC days fails here
// the same way on every computer.
process.env.TZ = 'Asia/Kolkata';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.{js,jsx}'],
      setupFiles: ['tests/setup.js'],
      unstubGlobals: true,
      coverage: {
        include: ['src/**/*.{js,jsx}'],
        exclude: ['src/main.jsx'],
        thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
      },
    },
  }),
);
