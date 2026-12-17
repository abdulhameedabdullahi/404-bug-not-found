import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the build works from any host path or a local static server.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000, // Phaser is one big chunk; budget is <5 MB total.
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
